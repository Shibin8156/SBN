import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import wasmUrl from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url';

// Use the runtime bundled by Vite, not Transformers' default CDN. Only static,
// revision-pinned model files are fetched remotely. Samples stay in this worker.
env.allowLocalModels = false;
const wasm = env.backends.onnx.wasm!;
wasm.numThreads = 1;
wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };

let recognizer: AutomaticSpeechRecognitionPipeline | undefined;
self.onmessage = async ({ data }: MessageEvent<{ audio: Float32Array; lang: 'en' | 'ml' }>) => {
  try {
    if (!recognizer) {
      self.postMessage({ phase: 'loading' });
      const loaded = new Map<string, number>();
      let reportedMB = 0;
      recognizer = await pipeline<'automatic-speech-recognition'>('automatic-speech-recognition', 'Xenova/whisper-tiny', {
        revision: '5332fcc35e32a33b86612b9a57a89be7906102b1',
        dtype: 'q8',
        device: 'wasm',
        progress_callback(event) {
          if (event.status !== 'progress') return;
          loaded.set(event.file, event.loaded);
          const mb = Math.floor([...loaded.values()].reduce((sum, bytes) => sum + bytes, 0) / 1e6);
          if (mb <= reportedMB) return;
          reportedMB = mb;
          self.postMessage({ phase: 'loading', mb });
        },
      });
    }
    self.postMessage({ phase: 'processing' });
    const output = await recognizer(data.audio, {
      language: data.lang === 'ml' ? 'malayalam' : 'english',
      task: 'transcribe',
      max_new_tokens: 96,
    });
    const text = (Array.isArray(output) ? output[0] : output)?.text.trim() ?? '';
    self.postMessage({ phase: 'result', text });
  } catch {
    self.postMessage({ phase: recognizer ? 'decode-error' : 'load-error' });
  }
};
