import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScoobyLangPref } from '../../lib/scoobyEngine';
import {
  SCOOBY_HUMAN_VOICES,
  createRecognitionTurn,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  recognitionHint,
  recognitionLocale,
  speakHumanScoobyText,
  stopAllScoobyAudio,
  unlockHumanAudio,
  type ScoobyVoiceName,
  type VoiceReply,
} from '../../lib/scoobySpeech';
import { startLocalMic, disposeLocalMic } from '../../lib/scoobyLocalMic';
import { isSmartMicSupported, startSmartMicTurn } from '../../lib/scoobySmartMic';
import { normalizeMalayalamTranscript } from '../../lib/scoobyMalayalam';
import type { ScoobyOrbMode } from './ScoobyOrb';

type MicPhase = 'off' | 'starting' | 'browser' | 'loading' | 'listening' | 'processing';
type SpeechOptions = { then?: ScoobyOrbMode; resume?: boolean; after?: () => void; explicit?: boolean };

const VALID_VOICES = new Set<ScoobyVoiceName>(SCOOBY_HUMAN_VOICES.map((v) => v.id));

function readSavedVoice(): ScoobyVoiceName {
  try {
    const saved = localStorage.getItem('scooby.voice.name') as ScoobyVoiceName | null;
    if (saved && VALID_VOICES.has(saved)) return saved;
  } catch { /* Storage may be disabled. */ }
  return 'Zephyr';
}

function readSavedHdMic(): boolean {
  try {
    const saved = localStorage.getItem('scooby.mic.hd');
    if (saved === '0') return false;
  } catch { /* Storage may be disabled. */ }
  return true;
}

export function useScoobyVoice(
  open: boolean,
  pref: ScoobyLangPref,
  onSpoken: (text: string) => void,
  onDraft: (text: string) => void,
  onInterrupt?: () => void,
  contextHint?: string,
) {
  const [orbMode, setOrbMode] = useState<ScoobyOrbMode>('idle');
  const [phase, setPhase] = useState<MicPhase>('off');
  const [note, setNote] = useState('');
  const [interim, setInterim] = useState('');
  const [handsFree, setHandsFree] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedVoice, setSelectedVoiceState] = useState<ScoobyVoiceName>(readSavedVoice);
  const [hdMicEnabled, setHdMicEnabledState] = useState<boolean>(readSavedHdMic);
  const [voiceSource, setVoiceSource] = useState<'human' | 'device'>('human');
  const [micSource, setMicSource] = useState<'hd' | 'browser'>('hd');
  const [isThinking, setIsThinking] = useState(false);
  const [offerBackup, setOfferBackup] = useState(false);

  const mic = useRef<{ abort: () => void; finish?: () => void } | null>(null);
  const restart = useRef<number | undefined>(undefined);
  const silenceCount = useRef(0);
  const auto = useRef(false);
  const generation = useRef(0);
  const voiceRef = useRef<ScoobyVoiceName>(selectedVoice);
  const hdMicRef = useRef<boolean>(hdMicEnabled);
  const hintRef = useRef<string>(contextHint || '');
  const callbacks = useRef({ onSpoken, onDraft, onInterrupt });
  const locale = recognitionLocale(pref);
  const smartMicSupported = isSmartMicSupported();
  const micSupported = smartMicSupported || isSpeechRecognitionSupported();
  const ttsSupported =
    (typeof window !== 'undefined' && typeof Audio !== 'undefined') || isSpeechSynthesisSupported();

  useEffect(() => { callbacks.current = { onSpoken, onDraft, onInterrupt }; }, [onSpoken, onDraft, onInterrupt]);
  useEffect(() => { voiceRef.current = selectedVoice; }, [selectedVoice]);
  useEffect(() => { hdMicRef.current = hdMicEnabled; }, [hdMicEnabled]);
  useEffect(() => { hintRef.current = contextHint || ''; }, [contextHint]);

  const setConversation = useCallback((enabled: boolean) => {
    auto.current = enabled;
    setHandsFree(enabled);
    silenceCount.current = 0;
    window.clearTimeout(restart.current);
  }, []);

  // One owner for mic, AI voice, speech synthesis and scheduled restarts.
  const reset = useCallback(() => {
    generation.current++;
    window.clearTimeout(restart.current);
    mic.current?.abort();
    mic.current = null;
    stopAllScoobyAudio();
    setPhase('off');
    setInterim('');
    setNote('');
    setIsThinking(false);
    setOrbMode('idle');
  }, []);

  const stop = useCallback(() => {
    callbacks.current.onInterrupt?.();
    setConversation(false);
    reset();
  }, [reset, setConversation]);

  useEffect(() => {
    if (!open) return;
    const shutdown = () => {
      stop();
      disposeLocalMic();
    };
    const onVisibility = () => { if (document.hidden) shutdown(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', shutdown);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', shutdown);
      shutdown();
    };
  }, [open, stop]);

  function queueNext(delay: number) {
    if (!auto.current || document.hidden) return;
    const id = generation.current;
    window.clearTimeout(restart.current);
    restart.current = window.setTimeout(() => {
      if (auto.current && id === generation.current && !document.hidden) listen();
    }, delay);
  }

  function listenBrowser() {
    if (!open || document.hidden) return;
    unlockHumanAudio();
    reset();
    const id = generation.current;
    setMicSource('browser');
    setPhase('starting');
    setOfferBackup(false);
    const turn = createRecognitionTurn(locale, {
      onListening() {
        if (id !== generation.current) return;
        setPhase('browser');
        setOrbMode('listening');
      },
      onInterim(text) {
        if (id === generation.current) setInterim(text);
      },
      onResult(text) {
        if (id !== generation.current || document.hidden) return;
        mic.current = null;
        setPhase('off');
        setInterim('');
        setOrbMode('thinking');
        silenceCount.current = 0;
        callbacks.current.onSpoken(normalizeMalayalamTranscript(text));
      },
      onFailure(reason, draft) {
        if (id !== generation.current) return;
        mic.current = null;
        setPhase('off');
        setInterim('');
        setOrbMode('idle');
        if (draft) {
          // Partial recognition stays as an editable draft for safety.
          setConversation(false);
          callbacks.current.onDraft(normalizeMalayalamTranscript(draft));
          setNote('I only caught part of that. Check the text and tap Send.');
          return;
        }
        if (reason === 'no-speech' && auto.current && ++silenceCount.current < 6) {
          setNote(
            silenceCount.current === 1
              ? 'Still listening — take your time…'
              : 'Here whenever you’re ready…'
          );
          queueNext(700);
          return;
        }
        setConversation(false);
        setNote(recognitionHint(reason, locale));
        setOfferBackup(true);
      },
    });
    mic.current = turn;
    turn.start();
  }

  function listen() {
    if (!open || document.hidden) return;
    const useHd = hdMicRef.current && isSmartMicSupported() && pref !== 'en';
    if (!useHd) {
      listenBrowser();
      return;
    }
    unlockHumanAudio();
    reset();
    const id = generation.current;
    setMicSource('hd');
    setPhase('starting');
    setOfferBackup(false);
    const turn = startSmartMicTurn(
      {
        langPref: pref,
        contextHint: hintRef.current,
        maxDurationMs: 20000,
        silenceStopMs: 1450,
      },
      {
        onStatus(next, message) {
          if (id !== generation.current) return;
          setPhase(next);
          setOrbMode(next === 'listening' ? 'listening' : 'thinking');
          setNote(message);
        },
        onResult(text) {
          if (id !== generation.current || document.hidden) return;
          mic.current = null;
          setPhase('off');
          setInterim('');
          setOrbMode('thinking');
          silenceCount.current = 0;
          callbacks.current.onSpoken(normalizeMalayalamTranscript(text));
        },
        onNoSpeech() {
          if (id !== generation.current) return;
          mic.current = null;
          setPhase('off');
          setInterim('');
          setOrbMode('idle');
          if (auto.current && ++silenceCount.current < 6) {
            setNote(
              pref === 'ml'
                ? 'കേൾക്കാൻ തയ്യാറാണ്… സമയമെടുത്ത് സംസാരിക്കൂ'
                : 'Still listening — take your time…'
            );
            queueNext(700);
            return;
          }
          setConversation(false);
          setNote(
            pref === 'ml'
              ? 'ശബ്ദം കേട്ടില്ല. ടോക്ക് അമർത്തി വീണ്ടും സംസാരിക്കൂ.'
              : 'I didn’t hear anything. Tap Talk and speak naturally.'
          );
        },
        onFallback(reason) {
          if (id !== generation.current) return;
          mic.current = null;
          if (reason === 'not-allowed') {
            setConversation(false);
            setPhase('off');
            setOrbMode('idle');
            setNote(recognitionHint('not-allowed', locale));
            setOfferBackup(true);
            return;
          }
          if (isSpeechRecognitionSupported()) {
            listenBrowser();
          } else {
            setConversation(false);
            setPhase('off');
            setOrbMode('idle');
            setNote(recognitionHint(reason, locale));
            setOfferBackup(true);
          }
        },
      }
    );
    if (id === generation.current) mic.current = turn;
  }

  function listenOnDevice() {
    stop();
    unlockHumanAudio();
    const id = generation.current;
    setOfferBackup(false);
    setPhase('loading');
    setNote('Preparing device mic…');
    const turn = startLocalMic(locale === 'ml-IN' ? 'ml' : 'en', {
      onStatus(next, message) {
        if (id !== generation.current) return;
        setPhase(next);
        setOrbMode(next === 'listening' ? 'listening' : 'thinking');
        setNote(message);
      },
      onResult(text) {
        if (id !== generation.current || document.hidden) return;
        mic.current = null;
        reset();
        callbacks.current.onDraft(normalizeMalayalamTranscript(text));
        setNote('Check what I heard, then tap Send.');
      },
      onError(message) {
        if (id !== generation.current) return;
        mic.current = null;
        reset();
        setNote(message);
        setOfferBackup(true);
      },
    });
    if (id === generation.current) mic.current = turn;
  }

  const setThinking = useCallback((label?: string) => {
    window.clearTimeout(restart.current);
    mic.current?.abort();
    mic.current = null;
    stopAllScoobyAudio();
    setPhase('off');
    setInterim('');
    setIsThinking(true);
    setOrbMode('thinking');
    setNote(label || 'Thinking…');
  }, []);

  function say(reply: VoiceReply, options: SpeechOptions = {}) {
    unlockHumanAudio();
    reset();
    const id = generation.current;
    const finished = () => {
      if (id !== generation.current) return;
      setIsThinking(false);
      setOrbMode(options.then || 'idle');
      if (options.after) options.after();
      else if (options.resume) queueNext(650);
    };
    if (!voiceEnabled && !options.explicit) return finished();
    setOrbMode('speaking');
    setVoiceSource('human');
    setNote('');
    void speakHumanScoobyText(
      { ...reply, voice: reply.voice || voiceRef.current },
      {
        onPlaying() {
          if (id !== generation.current) return;
          setVoiceSource('human');
          setOrbMode('speaking');
        },
        onFallback() {
          if (id !== generation.current) return;
          setVoiceSource('device');
          setNote('Using device voice right now.');
        },
        onEnd: finished,
        onError(reason) {
          if (id !== generation.current) return;
          setConversation(false);
          setOrbMode(options.then || 'idle');
          setNote(
            reason === 'unsupported'
              ? 'This browser has no speech output.'
              : 'Playback stopped. Check volume, then tap Play reply or Test voice.'
          );
        },
      }
    );
  }

  function startConversation() {
    unlockHumanAudio();
    setConversation(true);
    listen();
  }

  function toggleMic() {
    unlockHumanAudio();
    if (phase === 'listening') {
      mic.current?.finish?.();
      return;
    }
    if (orbMode === 'speaking' || isThinking) {
      // Natural barge-in: interrupt SCOOBY and immediately listen to the user.
      callbacks.current.onInterrupt?.();
      setConversation(true);
      listen();
      return;
    }
    if (phase !== 'off') {
      stop();
      return;
    }
    // Starting voice enters smooth continuous conversation mode.
    setConversation(true);
    listen();
  }

  function toggleHandsFree() {
    if (auto.current) return stop();
    startConversation();
  }

  function setSelectedVoice(next: ScoobyVoiceName) {
    setSelectedVoiceState(next);
    voiceRef.current = next;
    try { localStorage.setItem('scooby.voice.name', next); } catch { /* Optional. */ }
    testVoice(next);
  }

  function testVoice(overrideVoice?: ScoobyVoiceName) {
    unlockHumanAudio();
    setConversation(false);
    setVoiceEnabled(true);
    const chosen = overrideVoice || voiceRef.current;
    const english = `Hey, I'm Scooby using ${chosen}. Ready to talk whenever you are.`;
    say(
      locale === 'ml-IN'
        ? {
            lang: 'ml',
            text: 'നമസ്കാരം, ഞാൻ സ്കൂബി. നമുക്ക് സംസാരിക്കാം, ഞാൻ കേൾക്കുകയാണ്.',
            english,
            voice: chosen,
            tone: 'warm',
          }
        : { lang: 'en', text: english, voice: chosen, tone: 'warm' },
      { explicit: true }
    );
  }

  function toggleVoice() {
    if (!voiceEnabled) return testVoice();
    setVoiceEnabled(false);
    if (orbMode === 'speaking') {
      reset();
      queueNext(600);
    }
  }

  function setHdMicEnabled(next: boolean) {
    setHdMicEnabledState(next);
    hdMicRef.current = next;
    try { localStorage.setItem('scooby.mic.hd', next ? '1' : '0'); } catch { /* Optional. */ }
  }

  return {
    phase,
    orbMode,
    note,
    interim,
    handsFree,
    voiceEnabled,
    voiceSource,
    selectedVoice,
    hdMicEnabled,
    micSource,
    isThinking,
    micSupported,
    ttsSupported,
    locale,
    offerBackup,
    setThinking,
    setSelectedVoice,
    setHdMicEnabled,
    startConversation,
    listenOnDevice,
    toggleMic,
    toggleHandsFree,
    toggleVoice,
    testVoice,
    stop,
    say,
    waitForWakeWord() {
      reset();
      setNote('Start with “Hey Scooby” or “ഹേയ് സ്കൂബി”.');
      queueNext(400);
    },
  };
}
