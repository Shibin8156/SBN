import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScoobyLangPref } from '../../lib/scoobyEngine';
import {
  createRecognitionTurn, isSpeechRecognitionSupported, isSpeechSynthesisSupported,
  recognitionHint, recognitionLocale, speakScoobyText, stopSpeaking, type VoiceReply,
} from '../../lib/scoobySpeech';
import { startLocalMic, disposeLocalMic } from '../../lib/scoobyLocalMic';
import type { ScoobyOrbMode } from './ScoobyOrb';

type MicPhase = 'off' | 'starting' | 'browser' | 'loading' | 'listening' | 'processing';
type SpeechOptions = { then?: ScoobyOrbMode; resume?: boolean; after?: () => void; explicit?: boolean };

export function useScoobyVoice(
  open: boolean,
  pref: ScoobyLangPref,
  onSpoken: (text: string) => void,
  onDraft: (text: string) => void,
) {
  const [orbMode, setOrbMode] = useState<ScoobyOrbMode>('idle');
  const [phase, setPhase] = useState<MicPhase>('off');
  const [note, setNote] = useState('');
  const [interim, setInterim] = useState('');
  const [handsFree, setHandsFree] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [offerBackup, setOfferBackup] = useState(false);
  const mic = useRef<{ abort: () => void; finish?: () => void } | null>(null);
  const restart = useRef<number | undefined>(undefined);
  const silenceCount = useRef(0);
  const auto = useRef(false);
  const generation = useRef(0);
  const callbacks = useRef({ onSpoken, onDraft });
  const locale = recognitionLocale(pref);
  const micSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => { callbacks.current = { onSpoken, onDraft }; }, [onSpoken, onDraft]);

  const setConversation = useCallback((enabled: boolean) => {
    auto.current = enabled;
    setHandsFree(enabled);
    silenceCount.current = 0;
    window.clearTimeout(restart.current);
  }, []);

  // One owner for mic, speech and scheduled restarts. Changing turns invalidates
  // every pending callback, including a device model download or permission prompt.
  const reset = useCallback(() => {
    generation.current++;
    window.clearTimeout(restart.current);
    mic.current?.abort();
    mic.current = null;
    stopSpeaking();
    setPhase('off');
    setInterim('');
    setNote('');
    setOrbMode('idle');
  }, []);

  const stop = useCallback(() => {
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

  function listen() {
    if (!open || document.hidden) return;
    reset();
    const id = generation.current;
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
        setOrbMode('idle');
        silenceCount.current = 0;
        callbacks.current.onSpoken(text);
      },
      onFailure(reason, draft) {
        if (id !== generation.current) return;
        mic.current = null;
        setPhase('off');
        setInterim('');
        setOrbMode('idle');
        if (draft) {
          // Partial recognition must never create a health or money entry.
          setConversation(false);
          callbacks.current.onDraft(draft);
          setNote('I only caught part of that. Check the text and tap Send.');
          return;
        }
        if (reason === 'no-speech' && auto.current && ++silenceCount.current < 3) {
          setNote('Trying again…');
          queueNext(750);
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

  function listenOnDevice() {
    stop();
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
        callbacks.current.onDraft(text);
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

  function say(reply: VoiceReply, options: SpeechOptions = {}) {
    reset();
    const id = generation.current;
    const finished = () => {
      if (id !== generation.current) return;
      setOrbMode(options.then || 'idle');
      if (options.after) options.after();
      else if (options.resume) queueNext(450);
    };
    if (!voiceEnabled && !options.explicit) return finished();
    setOrbMode('speaking');
    speakScoobyText(reply, {
      onFallback: () => setNote('Using an English voice. Add a Malayalam system voice to hear Malayalam.'),
      onEnd: finished,
      onError(reason) {
        if (id !== generation.current) return;
        setConversation(false);
        setOrbMode(options.then || 'idle');
        setNote(reason === 'unsupported'
          ? 'This browser has no speech output. Open the app in a browser with a voice installed.'
          : 'Playback stopped. Check media volume, then tap Play reply or Test voice.');
        // Keep the reply visible so the user can replay it with a direct tap.
      },
    });
  }

  function toggleMic() {
    if (phase === 'listening') mic.current?.finish?.();
    else if (phase !== 'off') stop();
    else listen();
  }

  function toggleHandsFree() {
    if (auto.current) return stop();
    setConversation(true);
    if (phase !== 'browser' && phase !== 'starting') listen();
  }

  function testVoice() {
    setConversation(false);
    setVoiceEnabled(true);
    const english = 'Hi, I’m Scooby. Can you hear me?';
    say(locale === 'ml-IN'
      ? { lang: 'ml', text: 'നമസ്കാരം, ഞാൻ സ്കൂബി. എന്റെ ശബ്ദം കേൾക്കുന്നുണ്ടോ?', english }
      : { lang: 'en', text: english }, { explicit: true });
  }

  function toggleVoice() {
    if (!voiceEnabled) return testVoice();
    setVoiceEnabled(false);
    if (orbMode === 'speaking') {
      reset();
      queueNext(450);
    }
  }

  return {
    phase, orbMode, note, interim, handsFree, voiceEnabled, micSupported, ttsSupported,
    locale, offerBackup, listenOnDevice, toggleMic, toggleHandsFree, toggleVoice,
    testVoice, stop, say, waitForWakeWord() {
      reset();
      setNote('Start with “Hey Scooby” or “ഹേയ് സ്കൂബി”.');
      queueNext(400);
    },
  };
}
