import type { ScoobyResolvedLang } from './scoobyEngine';
import type { ScoobyVoiceName } from './scoobySpeech';

export function floatToPcm16Base64(input: Float32Array): string {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Shared 24kHz Output AudioContext (with autoplay unlock for iframes / mobile)
// ---------------------------------------------------------------------------
let outCtx: AudioContext | null = null;
let outAnalyser: AnalyserNode | null = null;
let outAnalyserData: Uint8Array<ArrayBuffer> | null = null;
let activeSources: AudioBufferSourceNode[] = [];
let nextStartTime = 0;
let audioUnlocked = false;
const audioStateListeners = new Set<(state: AudioContextState | 'none') => void>();

function notifyAudioState(): void {
  const st = outCtx ? outCtx.state : 'none';
  audioStateListeners.forEach((fn) => fn(st));
}

export function subscribeAudioState(listener: (state: AudioContextState | 'none') => void): () => void {
  audioStateListeners.add(listener);
  listener(outCtx ? outCtx.state : 'none');
  return () => {
    audioStateListeners.delete(listener);
  };
}

export function getScoobyAudioState(): AudioContextState | 'none' {
  return outCtx ? outCtx.state : 'none';
}

export function ensureOutputAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!outCtx || outCtx.state === 'closed') {
    outCtx = new AudioCtx({ sampleRate: 24000 });
    outAnalyser = outCtx.createAnalyser();
    outAnalyser.fftSize = 256;
    outAnalyser.connect(outCtx.destination);
    outAnalyserData = new Uint8Array(new ArrayBuffer(outAnalyser.frequencyBinCount));
    nextStartTime = outCtx.currentTime;
    outCtx.addEventListener?.('statechange', notifyAudioState);
    notifyAudioState();
  }
  return outCtx;
}

/** Call synchronously inside any click/submit/key user gesture to guarantee speakers are unlocked. */
export async function unlockScoobyAudio(): Promise<AudioContextState | 'none'> {
  const ctx = ensureOutputAudioContext();
  if (!ctx) return 'none';
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (!audioUnlocked && ctx.state === 'running') {
      const silentBuf = ctx.createBuffer(1, 1, 24000);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
      audioUnlocked = true;
    }
    // Also nudge speechSynthesis awake in case fallback is ever needed
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  notifyAudioState();
  return ctx.state;
}

export function getOutputAudioLevel(): number {
  if (!outAnalyser || !outAnalyserData || !outCtx || outCtx.state !== 'running') return 0;
  if (activeSources.length === 0) return 0;
  outAnalyser.getByteFrequencyData(outAnalyserData);
  let sum = 0;
  for (let i = 0; i < outAnalyserData.length; i++) sum += outAnalyserData[i];
  return Math.min(1, sum / outAnalyserData.length / 75);
}

export function stopAllLiveAudio(): void {
  for (const node of activeSources) {
    try {
      node.onended = null;
      node.stop();
      node.disconnect();
    } catch {
      // ignore already stopped
    }
  }
  activeSources = [];
  nextStartTime = outCtx ? outCtx.currentTime : 0;
}

function schedulePcmChunk(
  base64: string,
  onFirstPlay?: () => void,
  onQueueEmpty?: () => void,
  shouldContinue?: () => boolean
): boolean {
  const ctx = ensureOutputAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const samples = pcm16Base64ToFloat32(base64);
  if (samples.length === 0) return false;

  const buffer = ctx.createBuffer(1, samples.length, 24000);
  buffer.copyToChannel(samples, 0);

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(outAnalyser || ctx.destination);

  const now = ctx.currentTime;
  if (nextStartTime < now + 0.02) {
    nextStartTime = now + 0.03;
  }

  const wasEmpty = activeSources.length === 0;
  activeSources.push(src);

  src.onended = () => {
    activeSources = activeSources.filter((s) => s !== src);
    try {
      src.disconnect();
    } catch {
      // ignore
    }
    if (activeSources.length === 0 && (!shouldContinue || shouldContinue())) {
      onQueueEmpty?.();
    }
  };

  try {
    src.start(nextStartTime);
    nextStartTime += buffer.duration;
    if (wasEmpty) onFirstPlay?.();
    return true;
  } catch {
    activeSources = activeSources.filter((s) => s !== src);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Persistent Gemini 4 Live Reader Socket (speaks SCOOBY's replies verbatim)
// ---------------------------------------------------------------------------
const READER_SYSTEM = `You are SCOOBY's natural human voice narrator.
STRICT RULES:
- Read aloud ONLY the exact sentence provided after "Read aloud verbatim:".
- Never add greetings, commentary, extra words, translations, or confirmations like "Sure" or "Okay".
- Match the language naturally: warm relaxed everyday Kerala Malayalam for Malayalam script, warm friendly conversational English for English.`;

let readerWs: WebSocket | null = null;
let readerVoice: ScoobyVoiceName | null = null;
let readerReady = false;
let readerConnectingPromise: Promise<WebSocket> | null = null;
let readerTurnSeq = 0;

interface ActiveReaderTurn {
  seq: number;
  receivedAudio: boolean;
  turnDone: boolean;
  started: boolean;
  finished: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onFail: () => void;
  timeoutId: number;
}

let activeTurn: ActiveReaderTurn | null = null;

function finalizeTurn(turn: ActiveReaderTurn, failed: boolean): void {
  if (turn.finished) return;
  turn.finished = true;
  window.clearTimeout(turn.timeoutId);
  if (activeTurn?.seq === turn.seq) {
    activeTurn = null;
  }
  if (failed) {
    turn.onFail();
  } else {
    turn.onEnd?.();
  }
}

export function closeLiveReader(): void {
  if (activeTurn) {
    window.clearTimeout(activeTurn.timeoutId);
    activeTurn = null;
  }
  readerReady = false;
  readerConnectingPromise = null;
  readerVoice = null;
  if (readerWs) {
    try {
      if (readerWs.readyState === WebSocket.OPEN) {
        readerWs.send(JSON.stringify({ type: 'stop' }));
      }
      readerWs.close();
    } catch {
      // ignore
    }
    readerWs = null;
  }
}

export function cancelLiveReaderTurn(): void {
  readerTurnSeq += 1;
  stopAllLiveAudio();
  if (activeTurn) {
    window.clearTimeout(activeTurn.timeoutId);
    activeTurn = null;
  }
}

function ensureLiveReader(voice: ScoobyVoiceName): Promise<WebSocket> {
  if (
    readerWs &&
    readerWs.readyState === WebSocket.OPEN &&
    readerReady &&
    readerVoice === voice
  ) {
    return Promise.resolve(readerWs);
  }

  if (readerVoice !== voice && readerWs) {
    closeLiveReader();
  }

  if (readerConnectingPromise) {
    return readerConnectingPromise;
  }

  readerConnectingPromise = new Promise<WebSocket>((resolve, reject) => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
    readerWs = ws;
    readerVoice = voice;
    readerReady = false;

    const connectTimer = window.setTimeout(() => {
      if (!readerReady) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error('live-reader-timeout'));
      }
    }, 9000);

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          voice,
          thinkingLevel: 'minimal',
          systemInstruction: READER_SYSTEM,
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: { type?: string; audio?: string; error?: string };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        window.clearTimeout(connectTimer);
        readerReady = true;
        readerConnectingPromise = null;
        resolve(ws);
        return;
      }

      if (msg.type === 'error') {
        window.clearTimeout(connectTimer);
        if (!readerReady) {
          readerConnectingPromise = null;
          reject(new Error(msg.error || 'live-reader-error'));
        } else if (activeTurn && !activeTurn.receivedAudio) {
          finalizeTurn(activeTurn, true);
        }
        return;
      }

      if (msg.type === 'closed') {
        window.clearTimeout(connectTimer);
        readerReady = false;
        readerConnectingPromise = null;
        if (readerWs === ws) readerWs = null;
        if (activeTurn && !activeTurn.receivedAudio) {
          finalizeTurn(activeTurn, true);
        } else if (activeTurn && activeTurn.turnDone && activeSources.length === 0) {
          finalizeTurn(activeTurn, false);
        }
        return;
      }

      if (msg.type === 'audio' && msg.audio && activeTurn) {
        const turn = activeTurn;
        turn.receivedAudio = true;
        const ok = schedulePcmChunk(
          msg.audio,
          () => {
            if (!turn.started && activeTurn?.seq === turn.seq) {
              turn.started = true;
              turn.onStart?.();
            }
          },
          () => {
            if (activeTurn?.seq === turn.seq && turn.turnDone) {
              finalizeTurn(turn, false);
            }
          },
          () => activeTurn?.seq === turn.seq && turn.turnDone
        );
        if (!ok && activeTurn?.seq === turn.seq) {
          finalizeTurn(turn, true);
        }
        return;
      }

      if (msg.type === 'turnComplete' && activeTurn) {
        const turn = activeTurn;
        turn.turnDone = true;
        if (!turn.receivedAudio) {
          finalizeTurn(turn, true);
        } else if (activeSources.length === 0) {
          finalizeTurn(turn, false);
        }
      }
    };

    ws.onerror = () => {
      window.clearTimeout(connectTimer);
      readerReady = false;
      readerConnectingPromise = null;
      if (readerWs === ws) readerWs = null;
      if (activeTurn && !activeTurn.receivedAudio) {
        finalizeTurn(activeTurn, true);
      }
      reject(new Error('live-reader-ws-error'));
    };

    ws.onclose = () => {
      window.clearTimeout(connectTimer);
      readerReady = false;
      readerConnectingPromise = null;
      if (readerWs === ws) readerWs = null;
      if (activeTurn && !activeTurn.receivedAudio) {
        finalizeTurn(activeTurn, true);
      }
    };
  });

  return readerConnectingPromise;
}

/** Pre-warms the Gemini Live reader socket when the overlay opens so the first reply speaks faster. */
export function prewarmLiveReader(voice: ScoobyVoiceName): void {
  if (typeof window === 'undefined') return;
  void ensureLiveReader(voice).catch(() => {});
}

/** Speaks text using Gemini 4 Live 24kHz natural audio. Calls onFail only if Live cannot deliver audio. */
export function speakViaGeminiLive(
  text: string,
  _lang: ScoobyResolvedLang,
  voice: ScoobyVoiceName,
  opts: {
    onStart?: () => void;
    onEnd?: () => void;
    onFail: () => void;
  }
): void {
  cancelLiveReaderTurn();
  const seq = ++readerTurnSeq;

  const turn: ActiveReaderTurn = {
    seq,
    receivedAudio: false,
    turnDone: false,
    started: false,
    finished: false,
    onStart: opts.onStart,
    onEnd: opts.onEnd,
    onFail: opts.onFail,
    timeoutId: window.setTimeout(() => {
      if (activeTurn?.seq === seq && !turn.receivedAudio) {
        finalizeTurn(turn, true);
      }
    }, 10000),
  };
  activeTurn = turn;

  void ensureOutputAudioContext()?.resume().catch(() => {});

  void ensureLiveReader(voice)
    .then((ws) => {
      if (seq !== readerTurnSeq || ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'text',
          text: `Read aloud verbatim: ${text.slice(0, 700)}`,
        })
      );
    })
    .catch(() => {
      if (seq === readerTurnSeq) {
        finalizeTurn(turn, true);
      }
    });
}

// ---------------------------------------------------------------------------
// Full-Duplex Real-Time Gemini 4 Live Conversation Mode ("Live Call")
// ---------------------------------------------------------------------------
export interface ScoobyLiveCallHandle {
  stop: () => void;
  setMuted: (muted: boolean) => void;
  sendText: (text: string) => void;
}

export interface ScoobyLiveCallCallbacks {
  voice: ScoobyVoiceName;
  systemInstruction: string;
  onReady?: () => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onTurnComplete?: () => void;
  onError?: (message: string) => void;
  onClose?: () => void;
}

export async function startScoobyLiveCall(
  cb: ScoobyLiveCallCallbacks
): Promise<ScoobyLiveCallHandle> {
  // Ensure output context is unlocked in this click gesture
  await unlockScoobyAudio();
  closeLiveReader();

  let inputCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let processor: ScriptProcessorNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let ws: WebSocket | null = null;
  let muted = false;
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    stopAllLiveAudio();
    cb.onSpeakingChange?.(false);

    if (processor) {
      processor.onaudioprocess = null;
      try {
        processor.disconnect();
      } catch {
        // ignore
      }
      processor = null;
    }
    if (source) {
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      source = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (inputCtx) {
      void inputCtx.close().catch(() => {});
      inputCtx = null;
    }
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
    cb.onClose?.();
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Audio input is not supported in this browser.');
    }
    inputCtx = new AudioCtx({ sampleRate: 16000 });
    if (inputCtx.state === 'suspended') {
      await inputCtx.resume();
    }
    source = inputCtx.createMediaStreamSource(stream);
    processor = inputCtx.createScriptProcessor(4096, 1, 1);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${window.location.host}/live`);

    ws.onopen = () => {
      if (closed || !ws) return;
      ws.send(
        JSON.stringify({
          type: 'start',
          voice: cb.voice,
          thinkingLevel: 'minimal',
          systemInstruction: cb.systemInstruction,
        })
      );
    };

    ws.onmessage = (event) => {
      if (closed) return;
      let msg: {
        type?: string;
        audio?: string;
        text?: string;
        error?: string;
      };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        cb.onReady?.();
        return;
      }
      if (msg.type === 'inputTranscript' && msg.text) {
        cb.onInputTranscript?.(msg.text);
        return;
      }
      if (msg.type === 'outputTranscript' && msg.text) {
        cb.onOutputTranscript?.(msg.text);
        return;
      }
      if (msg.type === 'audio' && msg.audio) {
        schedulePcmChunk(
          msg.audio,
          () => cb.onSpeakingChange?.(true),
          () => cb.onSpeakingChange?.(false)
        );
        return;
      }
      if (msg.type === 'interrupted') {
        stopAllLiveAudio();
        cb.onSpeakingChange?.(false);
        return;
      }
      if (msg.type === 'turnComplete') {
        cb.onTurnComplete?.();
        return;
      }
      if (msg.type === 'error' && msg.error) {
        cb.onError?.(msg.error);
        return;
      }
      if (msg.type === 'closed') {
        cleanup();
      }
    };

    ws.onerror = () => {
      cb.onError?.('Could not connect to live voice conversation.');
      cleanup();
    };

    ws.onclose = () => {
      cleanup();
    };

    processor.onaudioprocess = (e) => {
      if (closed || muted || !ws || ws.readyState !== WebSocket.OPEN) return;
      const b64 = floatToPcm16Base64(e.inputBuffer.getChannelData(0));
      ws.send(JSON.stringify({ type: 'audio', audio: b64 }));
    };

    source.connect(processor);
    processor.connect(inputCtx.destination);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Microphone access failed.';
    cb.onError?.(msg);
    cleanup();
    throw err;
  }

  return {
    stop: cleanup,
    setMuted: (m: boolean) => {
      muted = m;
    },
    sendText: (text: string) => {
      if (ws && ws.readyState === WebSocket.OPEN && text.trim()) {
        ws.send(JSON.stringify({ type: 'text', text: text.trim().slice(0, 2000) }));
      }
    },
  };
}
