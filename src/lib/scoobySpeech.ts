import type { ScoobyResolvedLang } from './scoobyEngine';

/** Minimal structural interface for browser Web Speech API (zero external deps, 100% free). */
export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string; readonly confidence: number };
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

export function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export interface VoiceAvailability {
  hasMalayalamVoice: boolean;
  hasEnglishVoice: boolean;
  selectedVoiceName?: string;
}

/** Picks the clearest free system voice for Malayalam or English. */
export function selectBestVoice(lang: ScoobyResolvedLang): { voice: SpeechSynthesisVoice | null; availability: VoiceAvailability } {
  if (!isSpeechSynthesisSupported()) {
    return { voice: null, availability: { hasMalayalamVoice: false, hasEnglishVoice: false } };
  }
  const voices = window.speechSynthesis.getVoices();
  const mlVoice =
    voices.find((v) => v.lang.toLowerCase() === 'ml-in') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ml')) ||
    null;
  const enVoice =
    voices.find((v) => v.lang.toLowerCase() === 'en-in' && /google|natural|enhanced|rishi|veena/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null;

  const chosen = lang === 'ml' ? mlVoice : enVoice;
  return {
    voice: chosen,
    availability: {
      hasMalayalamVoice: Boolean(mlVoice),
      hasEnglishVoice: Boolean(enVoice),
      selectedVoiceName: chosen?.name,
    },
  };
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakScoobyText(
  text: string,
  lang: ScoobyResolvedLang,
  opts?: {
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onMissingVoice?: (lang: ScoobyResolvedLang) => void;
  }
): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    opts?.onEnd?.();
    return;
  }

  stopSpeaking();
  const { voice, availability } = selectBestVoice(lang);
  if (lang === 'ml' && !availability.hasMalayalamVoice) {
    opts?.onMissingVoice?.('ml');
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === 'ml' ? 'ml-IN' : 'en-IN';
  if (voice) utter.voice = voice;
  utter.rate = opts?.rate ?? (lang === 'ml' ? 0.96 : 1.03);
  utter.pitch = opts?.pitch ?? 1.0;

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    opts?.onEnd?.();
  };

  utter.onstart = () => opts?.onStart?.();
  utter.onend = finish;
  utter.onerror = finish;

  // Safety timeout in case a browser silently drops onend
  const estMs = Math.min(18000, Math.max(3000, text.length * 110));
  const timer = window.setTimeout(finish, estMs);
  utter.onend = () => {
    window.clearTimeout(timer);
    finish();
  };
  utter.onerror = () => {
    window.clearTimeout(timer);
    finish();
  };

  try {
    window.speechSynthesis.speak(utter);
  } catch {
    window.clearTimeout(timer);
    finish();
  }
}

/** Optional Web Audio microphone RMS monitor so SCOOBY's orb reacts to real voice volume. */
export interface MicMeter {
  getLevel: () => number;
  stop: () => void;
}

export async function startMicLevelMeter(): Promise<MicMeter | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    return {
      getLevel: () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        return Math.min(1, (sum / data.length) / 90);
      },
      stop: () => {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}
