import type { ScoobyLangPref, ScoobyResolvedLang } from './scoobyEngine';

export type ScoobyVoiceName = 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Aoede';
export type ScoobyHumanTone = 'warm' | 'calm' | 'upbeat' | 'empathetic' | 'briefing';

export const SCOOBY_HUMAN_VOICES: Array<{ id: ScoobyVoiceName; label: string; style: string }> = [
  { id: 'Zephyr', label: 'Zephyr', style: 'Warm & calm' },
  { id: 'Charon', label: 'Charon', style: 'Jarvis crisp' },
  { id: 'Aoede', label: 'Aoede', style: 'Natural & expressive' },
  { id: 'Kore', label: 'Kore', style: 'Clear & friendly' },
  { id: 'Puck', label: 'Puck', style: 'Bright & upbeat' },
];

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

// A recognition turn owns the mic exclusively. A second getUserMedia stream
// for the visualizer can take audio focus away from the phone recognizer.
export function recognitionLocale(pref: ScoobyLangPref, deviceLanguage = navigator.language) {
  if (pref === 'ml' || (pref === 'auto' && /^ml(?:[-_]|$)/i.test(deviceLanguage))) return 'ml-IN';
  return /^en-/i.test(deviceLanguage) ? deviceLanguage : 'en-IN';
}

export interface RecognitionHandlers {
  onListening: () => void;
  onInterim: (text: string) => void;
  onResult: (text: string) => void;
  onFailure: (reason: string, draft: string) => void;
}

export function createRecognitionTurn(locale: string, handlers: RecognitionHandlers) {
  let rec: BrowserSpeechRecognition | null = null;
  let closed = false;
  let finalText = '';
  let draft = '';
  let timer: number | undefined;
  function release(abort: boolean) {
    closed = true;
    window.clearTimeout(timer);
    if (!rec) return;
    rec.onstart = rec.onresult = rec.onend = rec.onerror = null;
    if (abort) {
      try { rec.abort(); } catch { /* The browser may already have released it. */ }
    }
    rec = null;
  }

  function finish(reason?: string) {
    if (closed) return;
    release(Boolean(reason));
    if (finalText) handlers.onResult(finalText);
    else handlers.onFailure(reason || 'no-speech', draft);
  }

  function watchdog(ms: number, reason: string) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => finish(reason), ms);
  }

  return {
    abort: () => release(true),
    start() {
      if (closed || rec) return;
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return finish('unsupported');
      if (window.isSecureContext === false) return finish('insecure');
      try {
        rec = new Ctor();
        rec.lang = locale;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.onstart = () => {
          if (closed || finalText) return;
          watchdog(25000, 'no-speech');
          handlers.onListening();
        };
        rec.onresult = (event) => {
          if (closed || finalText) return;
          const chunks: string[] = [];
          let complete = true;
          for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            const transcript = result[0]?.transcript?.trim();
            if (!transcript) continue;
            if (!result.isFinal) complete = false;
            chunks.push(transcript);
          }
          if (!chunks.length) return;
          draft = chunks.join(' ');
          handlers.onInterim(draft);
          if (!complete) {
            watchdog(10000, 'no-speech');
            return;
          }
          // Wait for audio focus to return before speaking. Some Android
          // implementations repeat the final result or never fire onend.
          finalText = draft;
          watchdog(850, 'end-timeout');
          try { rec?.stop(); } catch { /* Wait for onend or watchdog. */ }
        };
        rec.onend = () => finish();
        rec.onerror = (event) => finish(event.error);
        watchdog(15000, 'start-timeout');
        rec.start();
      } catch (err) {
        finish(err instanceof Error && err.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
      }
    },
  };
}

export function recognitionHint(reason: string, locale: string) {
  switch (reason) {
    case 'insecure': return 'Open the HTTPS site to use your microphone.';
    case 'not-allowed': return 'Allow microphone access for this site and your browser in phone settings. Then tap Talk again.';
    case 'service-not-allowed':
    case 'unsupported': return 'Browser voice input is unavailable. Try the device mic below or use your keyboard’s microphone.';
    case 'language-not-supported': return (locale === 'ml-IN' ? 'Malayalam' : 'English') + ' recognition is unavailable here. Try the device mic or keyboard dictation.';
    case 'network': return 'The speech service couldn’t connect. Check your connection or try the device mic.';
    case 'no-speech': return 'I didn’t hear anything. Tap Talk and speak after “Listening” appears.';
    case 'start-timeout': return 'The mic didn’t start. Check microphone access or try the device mic.';
    case 'audio-capture': return 'Check that the mic is connected and no other app is using it. Then tap Talk.';
    default: return 'Voice input stopped. Tap Talk to retry or use the device mic.';
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis?.speak === 'function'
    && typeof window.SpeechSynthesisUtterance === 'function';
}

function voices() {
  try { return window.speechSynthesis.getVoices(); } catch { return []; }
}

function chooseVoice(list: SpeechSynthesisVoice[], lang: ScoobyResolvedLang) {
  const matches = list.filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === lang);
  const local = matches.filter(v => v.localService);
  const candidates = local.length ? local : matches;
  return candidates.find(v => /[-_]in$/i.test(v.lang)) || candidates.find(v => v.default) || candidates[0];
}

// Keep active utterances alive on mobile and detach them before cancellation.
// A delayed end/error from cancelled speech must never reopen the microphone.
let current: SpeechSynthesisUtterance | null = null;
let timer: number | undefined;
function detach() {
  window.clearTimeout(timer);
  if (current) current.onstart = current.onend = current.onerror = null;
  current = null;
}

export function stopSpeaking() {
  if (!current) return;
  detach();
  try { window.speechSynthesis.cancel(); } catch { /* Already stopped. */ }
}

export function prepareScoobyVoice() {
  if (!isSpeechSynthesisSupported() || current) return;
  voices();
  // Use the opening tap to activate playback before asynchronous recognition.
  // Never ask for microphone permission until the user actually starts a turn.
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking) return;
    if (synth.paused) synth.resume();
    const warmup = new window.SpeechSynthesisUtterance(' ');
    warmup.volume = 0;
    current = warmup;
    warmup.onend = warmup.onerror = () => { if (current === warmup) detach(); };
    timer = window.setTimeout(() => { if (current === warmup) stopSpeaking(); }, 700);
    synth.speak(warmup);
  } catch { detach(); }
}

export interface VoiceReply {
  text: string;
  lang: ScoobyResolvedLang;
  english?: string;
  voice?: ScoobyVoiceName;
  tone?: ScoobyHumanTone;
}

// Shared unlocked HTMLAudioElement for crisp AI human voice playback on mobile & desktop.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
let sharedAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeTtsAbort: AbortController | null = null;
let audioTurnId = 0;

function ensureAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

export function unlockHumanAudio() {
  const el = ensureAudioElement();
  if (!el || (!el.paused && el.src && !el.src.startsWith('data:'))) return;
  try {
    el.muted = true;
    el.src = SILENT_WAV_DATA_URI;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        el.pause();
        el.muted = false;
      }).catch(() => {
        el.muted = false;
      });
    } else {
      el.muted = false;
    }
  } catch {
    el.muted = false;
  }
}

export function stopHumanAudio() {
  audioTurnId++;
  if (activeTtsAbort) {
    try { activeTtsAbort.abort(); } catch { /* ignore */ }
    activeTtsAbort = null;
  }
  if (sharedAudio) {
    sharedAudio.onended = null;
    sharedAudio.onerror = null;
    try { sharedAudio.pause(); } catch { /* ignore */ }
    try { sharedAudio.currentTime = 0; } catch { /* ignore */ }
  }
  if (activeAudioUrl) {
    try { URL.revokeObjectURL(activeAudioUrl); } catch { /* ignore */ }
    activeAudioUrl = null;
  }
}

export function stopAllScoobyAudio() {
  stopHumanAudio();
  stopSpeaking();
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/wav' });
}

export async function speakHumanScoobyText(
  reply: VoiceReply,
  callbacks: {
    onPlaying?: () => void;
    onFallback: () => void;
    onEnd: () => void;
    onError: (reason: string) => void;
  }
): Promise<void> {
  stopAllScoobyAudio();
  const turn = audioTurnId;
  const controller = new AbortController();
  activeTtsAbort = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 14000);

  try {
    const res = await fetch('/api/scooby/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: reply.text,
        lang: reply.lang,
        voice: reply.voice || 'Zephyr',
        tone: reply.tone || 'warm',
      }),
    });
    window.clearTimeout(timeoutId);
    if (turn !== audioTurnId) return;
    if (!res.ok) throw new Error('tts-http-' + res.status);
    const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
    if (turn !== audioTurnId) return;
    if (!data?.audioBase64) throw new Error('tts-empty');

    const el = ensureAudioElement();
    if (!el) throw new Error('no-audio-el');
    const blob = base64ToBlob(data.audioBase64, data.mimeType || 'audio/wav');
    const url = URL.createObjectURL(blob);
    activeAudioUrl = url;
    el.muted = false;
    el.volume = 1;
    el.src = url;
    el.onended = () => {
      if (turn !== audioTurnId) return;
      if (activeAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeAudioUrl = null;
      }
      callbacks.onEnd();
    };
    el.onerror = () => {
      if (turn !== audioTurnId) return;
      stopHumanAudio();
      callbacks.onFallback();
      speakScoobyText(reply, {
        onFallback: callbacks.onFallback,
        onEnd: callbacks.onEnd,
        onError: callbacks.onError,
      });
    };
    callbacks.onPlaying?.();
    await el.play();
  } catch (err: unknown) {
    window.clearTimeout(timeoutId);
    if (turn !== audioTurnId) return;
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    if (isAbort && !activeTtsAbort) return;
    stopHumanAudio();
    callbacks.onFallback();
    speakScoobyText(reply, {
      onFallback: callbacks.onFallback,
      onEnd: callbacks.onEnd,
      onError: callbacks.onError,
    });
  }
}

function chunksForSpeech(text: string) {
  // Keep individual utterances short, especially for a multi-item briefing.
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > 155) {
    const segment = rest.slice(0, 155);
    const boundary = Math.max(segment.lastIndexOf('. '), segment.lastIndexOf('? '), segment.lastIndexOf('! '));
    const split = boundary >= 50 ? boundary + 1 : segment.lastIndexOf(' ');
    if (split <= 0) break;
    chunks.push(rest.slice(0, split));
    rest = rest.slice(split).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

export function speakScoobyText(reply: VoiceReply, callbacks: {
  onFallback: () => void;
  onEnd: () => void;
  onError: (reason: string) => void;
}) {
  stopSpeaking();
  if (!isSpeechSynthesisSupported()) return callbacks.onError('unsupported');
  const synth = window.speechSynthesis;
  const list = voices();
  let language = reply.lang;
  let chunks = chunksForSpeech(reply.text);
  let index = 0;
  let useDefault = false;
  function switchToEnglish() {
    language = 'en';
    chunks = chunksForSpeech(reply.english!);
    callbacks.onFallback();
  }
  // An empty list can simply mean the OS is still loading voices. Let it try
  // the requested language before falling back to the matching English reply.
  if (language === 'ml' && list.length && !chooseVoice(list, 'ml') && reply.english) switchToEnglish();

  function play() {
    if (index >= chunks.length) return callbacks.onEnd();
    const voice = useDefault ? undefined : chooseVoice(voices(), language);
    let started = false;
    const fail = (reason: string) => {
      stopSpeaking();
      if (!started && index === 0 && reason !== 'not-allowed') {
        if (language === 'ml' && reply.english) {
          switchToEnglish();
          return play();
        }
        if (!useDefault && voice) {
          useDefault = true;
          return play();
        }
      }
      callbacks.onError(reason);
    };
    try {
      const utter = new window.SpeechSynthesisUtterance(chunks[index]);
      current = utter;
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang.replace('_', '-') || (language === 'ml' ? 'ml-IN' : 'en-IN');
      utter.rate = language === 'ml' ? 0.96 : 1;
      utter.onstart = () => {
        if (current !== utter) return;
        started = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (current === utter) fail('timeout');
        }, Math.max(10000, utter.text.length * 200));
      };
      utter.onend = () => {
        if (current !== utter) return;
        detach();
        index++;
        play();
      };
      utter.onerror = e => { if (current === utter) fail(e.error); };
      timer = window.setTimeout(() => {
        if (current !== utter) return;
        if (synth.speaking) utter.onstart?.(new Event('start') as SpeechSynthesisEvent);
        else fail('timeout');
      }, 4500);
      if (synth.paused) synth.resume();
      synth.speak(utter);
    } catch { fail('synthesis-failed'); }
  }
  play();
}
