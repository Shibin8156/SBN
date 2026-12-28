export interface SmartMicCallbacks {
  onStatus: (phase: 'loading' | 'listening' | 'processing', message: string) => void;
  onResult: (text: string, detectedLang?: 'en' | 'ml') => void;
  onNoSpeech: () => void;
  onFallback: (reason: string) => void;
}

export interface SmartMicOptions {
  langPref: 'auto' | 'en' | 'ml';
  contextHint?: string;
  maxDurationMs?: number;
  silenceStopMs?: number;
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(blob);
  });
}

export function isSmartMicSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof window.MediaRecorder !== 'undefined' &&
    window.isSecureContext !== false
  );
}

/**
 * Records a short voice turn with gentle silence detection and transcribes it
 * server-side via Gemini (`gemini-3.5-transcribe`) for high-accuracy Malayalam,
 * Manglish, and English code-switching recognition.
 */
export function startSmartMicTurn(options: SmartMicOptions, callbacks: SmartMicCallbacks) {
  let closed = false;
  let stream: MediaStream | undefined;
  let audioCtx: AudioContext | undefined;
  let recorder: MediaRecorder | undefined;
  let vadTimer: number | undefined;
  let abortCtrl: AbortController | null = null;
  let hadVoice = false;
  let finishing = false;

  const maxMs = options.maxDurationMs ?? 20000;
  const silenceMs = options.silenceStopMs ?? 1450;

  function releaseHardware() {
    window.clearInterval(vadTimer);
    vadTimer = undefined;
    if (recorder && recorder.state === 'recording') {
      try {
        recorder.stop();
      } catch {
        /* ignore */
      }
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = undefined;
    }
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = undefined;
    }
  }

  function abort() {
    if (closed) return;
    closed = true;
    abortCtrl?.abort();
    abortCtrl = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
    }
    releaseHardware();
  }

  function finish() {
    if (closed || finishing) return;
    finishing = true;
    if (!recorder || recorder.state !== 'recording') {
      closed = true;
      releaseHardware();
      if (!hadVoice) callbacks.onNoSpeech();
      return;
    }
    releaseHardware();
  }

  async function sendForTranscription(blob: Blob, fallbackMime: string) {
    if (closed) return;
    if (!hadVoice || blob.size < 1200) {
      closed = true;
      callbacks.onNoSpeech();
      return;
    }

    callbacks.onStatus(
      'processing',
      options.langPref === 'ml' ? 'മലയാളം മനസ്സിലാക്കുന്നു…' : 'Understanding your voice…'
    );

    try {
      const base64 = await blobToBase64(blob);
      if (closed) return;
      const mimeType = (blob.type || fallbackMime || 'audio/webm').split(';')[0];
      const ctrl = new AbortController();
      abortCtrl = ctrl;
      const timeout = window.setTimeout(() => ctrl.abort(), 16000);

      const res = await fetch('/api/scooby/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          langPref: options.langPref,
          contextHint: options.contextHint,
        }),
      });
      window.clearTimeout(timeout);
      if (closed) return;
      if (!res.ok) {
        closed = true;
        callbacks.onFallback(res.status === 503 ? 'unavailable' : 'transcribe-http-' + res.status);
        return;
      }
      const data = (await res.json()) as { text?: string; lang?: 'en' | 'ml' };
      closed = true;
      const text = (data.text || '').trim();
      if (!text) {
        callbacks.onNoSpeech();
      } else {
        callbacks.onResult(text, data.lang);
      }
    } catch {
      if (closed) return;
      closed = true;
      callbacks.onFallback('network');
    } finally {
      abortCtrl = null;
    }
  }

  async function start() {
    if (!isSmartMicSupported()) {
      closed = true;
      callbacks.onFallback('unsupported');
      return;
    }

    try {
      // Resume AudioContext during tap gesture so iOS Safari unlocks playback & VAD cleanly.
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtx = new AudioCtor();
        void audioCtx.resume().catch(() => {});
      }

      const input = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (closed) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = input;

      const mimeType = pickAudioMimeType();
      const chunks: BlobPart[] = [];
      recorder = mimeType ? new MediaRecorder(input, { mimeType }) : new MediaRecorder(input);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = () => {
        if (closed) return;
        abort();
        callbacks.onFallback('audio-capture');
      };
      recorder.onstop = () => {
        if (closed) return;
        const firstType = chunks[0] instanceof Blob ? chunks[0].type : '';
        const blob = new Blob(chunks, { type: mimeType || firstType || 'audio/webm' });
        void sendForTranscription(blob, mimeType || firstType || 'audio/webm');
      };

      // Voice activity detection (simple RMS threshold with adaptive room floor).
      let analyser: AnalyserNode | undefined;
      let frame: Float32Array<ArrayBuffer> | undefined;
      if (audioCtx) {
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        audioCtx.createMediaStreamSource(input).connect(analyser);
        frame = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      }

      recorder.start(200);
      callbacks.onStatus(
        'listening',
        options.langPref === 'ml'
          ? 'കേൾക്കുന്നു… മലയാളത്തിൽ സംസാരിക്കൂ'
          : 'Listening in Malayalam & English…'
      );

      const startedAt = performance.now();
      let lastVoiceAt = 0;
      let voicedFrames = 0;
      let ambientFloor = 0.01;
      let calibrationFrames = 0;

      vadTimer = window.setInterval(() => {
        if (closed || finishing) return;
        const now = performance.now();
        if (analyser && frame) {
          analyser.getFloatTimeDomainData(frame);
          let sumSq = 0;
          for (let i = 0; i < frame.length; i++) sumSq += frame[i] * frame[i];
          const rms = Math.sqrt(sumSq / frame.length);

          if (calibrationFrames < 6) {
            ambientFloor = Math.max(0.008, ambientFloor * 0.6 + rms * 0.4);
            calibrationFrames++;
          }
          const threshold = Math.max(0.018, ambientFloor * 2.4);
          if (rms > threshold) {
            lastVoiceAt = now;
            voicedFrames++;
            if (voicedFrames >= 3) hadVoice = true;
          }
        } else {
          // If AudioContext unavailable, treat clip as voiced and rely on Finish or timeout.
          hadVoice = true;
        }

        if (hadVoice && lastVoiceAt > 0 && now - lastVoiceAt > silenceMs) {
          finish();
        } else if (!hadVoice && now - startedAt > 7500) {
          finish();
        } else if (now - startedAt >= maxMs) {
          finish();
        }
      }, 80);
    } catch (err) {
      if (closed) return;
      closed = true;
      releaseHardware();
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        callbacks.onFallback('not-allowed');
      } else {
        callbacks.onFallback('audio-capture');
      }
    }
  }

  void start();
  return { abort, finish };
}
