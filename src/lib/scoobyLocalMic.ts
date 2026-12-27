type Callbacks = {
  onStatus: (phase: 'loading' | 'listening' | 'processing', message: string) => void;
  onResult: (text: string) => void;
  onError: (message: string) => void;
};

let worker: Worker | undefined;
let cancelTurn: (() => void) | undefined;

export function disposeLocalMic() {
  cancelTurn?.();
  worker?.terminate();
  worker = undefined;
}

/** Short, user-initiated recordings only. The caller reviews the draft before sending. */
export function startLocalMic(lang: 'en' | 'ml', callbacks: Callbacks) {
  cancelTurn?.();
  let finished = false;
  let stream: MediaStream | undefined;
  let context: AudioContext | undefined;
  let recorder: MediaRecorder | undefined;
  let sampleTimer: number | undefined;
  let timeout: number | undefined;

  function releaseMic() {
    window.clearInterval(sampleTimer);
    if (recorder?.state === 'recording') recorder.stop();
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    if (context) void context.close().catch(() => {});
    context = undefined;
  }

  function end(discardWorker: boolean) {
    if (finished) return;
    finished = true;
    cancelTurn = undefined;
    window.clearTimeout(timeout);
    releaseMic();
    if (worker) {
      worker.onmessage = worker.onerror = null;
      if (discardWorker) {
        worker.terminate();
        worker = undefined;
      }
    }
  }

  function fail(message: string) {
    if (finished) return;
    end(true);
    callbacks.onError(message);
  }

  async function transcribe(blob: Blob) {
    if (finished) return;
    callbacks.onStatus('processing', 'Preparing audio on your device…');
    try {
      // decodeAudioData resamples the browser's native recording to Whisper's 16 kHz.
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
      if (finished) return;
      const audio = decoded.getChannelData(0).slice();
      worker ??= new Worker(new URL('./scoobyLocalMic.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = () => fail('Local recognition is unavailable here. Try your keyboard mic.');
      worker.onmessage = ({ data }) => {
        if (finished) return;
        if (data.phase === 'loading') {
          callbacks.onStatus('loading', data.mb
            ? `Loading the voice model… ${data.mb} MB ready.`
            : 'Loading the voice model. First setup needs internet and may take a minute.');
        } else if (data.phase === 'processing') {
          callbacks.onStatus('processing', 'Transcribing on your device…');
        } else if (data.phase === 'result') {
          end(false);
          if (data.text) callbacks.onResult(data.text);
          else callbacks.onError('I couldn’t hear a clear phrase. Try again closer to the mic.');
        } else if (data.phase === 'load-error') {
          fail('Couldn’t load the voice model. Check your connection and free space, or use your keyboard mic.');
        } else {
          fail('Couldn’t transcribe that clip. Try a shorter phrase or your keyboard mic.');
        }
      };
      worker.postMessage({ lang, audio }, [audio.buffer]);
    } catch {
      fail('Couldn’t read this recording. Try your keyboard mic.');
    }
  }

  function finish() {
    if (finished || recorder?.state !== 'recording') return;
    callbacks.onStatus('processing', 'Finishing your recording…');
    releaseMic();
    timeout = window.setTimeout(() => fail('Local recognition timed out. Try again on Wi-Fi.'), 180000);
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext || !window.OfflineAudioContext || !window.Worker) {
      fail('This browser can’t record for local recognition. Try your keyboard mic.');
      return;
    }
    callbacks.onStatus('loading', 'Allow microphone access to record a short command.');
    try {
      // Create and resume during the tap, before waiting for permission on iOS.
      context = new AudioContext();
      void context.resume().catch(() => {});
      const input = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } });
      if (finished) {
        input.getTracks().forEach(track => track.stop());
        return;
      }
      stream = input;
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(input).connect(analyser);
      const frame = new Float32Array(analyser.fftSize);
      const chunks: Blob[] = [];
      recorder = new MediaRecorder(input);
      recorder.ondataavailable = ({ data }) => chunks.push(data);
      recorder.onerror = () => fail('Recording stopped. Check your microphone and try again.');
      recorder.onstop = () => {
        if (finished) return;
        if (stream) return fail('Recording was interrupted. Try again.');
        void transcribe(new Blob(chunks, { type: chunks[0]?.type }));
      };
      recorder.start();
      callbacks.onStatus('listening', 'Speak now. Pause to finish, or tap Finish within 12 seconds.');
      const startTime = performance.now();
      let lastVoice = 0;
      let voicedFrames = 0;
      sampleTimer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(frame);
        let energy = 0;
        for (const sample of frame) energy += sample * sample;
        const now = performance.now();
        if (Math.sqrt(energy / frame.length) > 0.012) {
          lastVoice = now;
          voicedFrames++;
        }
        if (voicedFrames >= 3 && now - lastVoice > 1200) finish();
        else if (now - startTime >= 12000) {
          if (voicedFrames >= 3) finish();
          else fail('I didn’t detect speech. Check your mic and try again.');
        }
      }, 60);
    } catch (error) {
      fail(error instanceof DOMException && error.name === 'NotAllowedError'
        ? 'Please allow microphone access in browser settings and try again.'
        : 'Couldn’t start the microphone. Close any other voice app and try again.');
    }
  }

  const abort = () => end(true);
  cancelTurn = abort;
  void start();
  return { abort, finish };
}
