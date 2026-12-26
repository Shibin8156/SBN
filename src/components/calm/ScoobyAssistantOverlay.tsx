import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays, ListChecks, Orbit, LayoutGrid, PencilLine, ArrowRight,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CalmLifeState, CalmTabKey } from '../../lib/calmLifeTypes';
import type { LifeCareStore } from '../../lib/types';
import {
  SCOOBY_VOICE_PROMPTS,
  containsWakeWord,
  getScoobyGreeting,
  interpretScoobyCommand,
  type ScoobyActionReceipt,
  type ScoobyConfirmation,
  type ScoobyLangPref,
  type ScoobyResolvedLang,
} from '../../lib/scoobyEngine';
import {
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakScoobyText,
  startMicLevelMeter,
  stopSpeaking,
  type BrowserSpeechRecognition,
  type MicMeter,
} from '../../lib/scoobySpeech';
import { nowInKolkata } from '../../lib/calculations';
import { ConfettiBurst } from './CalmPrimitives';
import { ScoobyOrb, type ScoobyOrbMode } from './ScoobyOrb';

interface ScoobyMessage {
  id: string;
  role: 'user' | 'scooby';
  lang: ScoobyResolvedLang;
  text: string;
  highlights?: string[];
  receipt?: ScoobyActionReceipt;
  confirmation?: ScoobyConfirmation;
  handledConfirmation?: 'confirmed' | 'cancelled';
  undone?: boolean;
}

interface UndoSnapshot {
  msgId: string;
  calm: CalmLifeState;
  lifecare: LifeCareStore;
}

export function ScoobyAssistantOverlay({
  open,
  onClose,
  calm,
  lifecare,
  todayIso,
  onUpdateCalm,
  onRestoreCalm,
  onPatchLifeCare,
  onRestoreLifeCare,
  onNavigate,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  calm: CalmLifeState;
  lifecare: LifeCareStore;
  todayIso: string;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  onRestoreCalm: (snapshot: CalmLifeState) => void;
  onPatchLifeCare: (updater: (prev: LifeCareStore) => LifeCareStore) => void;
  onRestoreLifeCare: (snapshot: LifeCareStore) => void;
  onNavigate: (tab: CalmTabKey, healthMode?: 'wellness' | 'lifecare') => void;
  toast: (msg: string) => void;
}) {
  const [langPref, setLangPref] = useState<ScoobyLangPref>('auto');
  const [handsFree, setHandsFree] = useState(false);
  const [panel,setPanel] = useState<'chat'|'apps'|'examples'>('chat');
  const input = useRef<HTMLInputElement>(null);
  const destinations: [string, CalmTabKey][] = [
    ['Today','today'],['Calendar','calendar'],['Plans','plans'],['Health','health'],
    ['LifeCare','health'],['Money','money'],['Family','family'],['Reading','reading'],
    ['Journal','journal'],['Docs','docs'],['Home & Car','home'],['Notes','notes']
  ];
  const [wakeWordMode, setWakeWordMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [mobileDevice] = useState(() => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const [orbMode, setOrbMode] = useState<ScoobyOrbMode>('idle');
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [messages, setMessages] = useState<ScoobyMessage[]>([]);
  const [micSupported] = useState(() => isSpeechRecognitionSupported());
  const [ttsSupported] = useState(() => isSpeechSynthesisSupported());

  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const meterRef = useRef<MicMeter | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const calmRef = useRef(calm);
  const lifecareRef = useRef(lifecare);
  const langPrefRef = useRef(langPref);
  const handsFreeRef = useRef(handsFree);
  const wakeModeRef = useRef(wakeWordMode);
  const voiceEnabledRef = useRef(voiceEnabled);
  const openRef = useRef(open);
  const undoStackRef = useRef<UndoSnapshot[]>([]);
  const pendingConfirmRef = useRef<{ msgId: string; confirmation: ScoobyConfirmation } | null>(null);
  const speakingRef = useRef(false);
  const mountedRef = useRef(true);
  const startListeningRef = useRef<() => void>(() => {});

  useEffect(() => {
    calmRef.current = calm;
    lifecareRef.current = lifecare;
  }, [calm, lifecare]);

  useEffect(() => {
    langPrefRef.current = langPref;
  }, [langPref]);

  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useEffect(() => {
    wakeModeRef.current = wakeWordMode;
  }, [wakeWordMode]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, interimText, open]);

  const stopMic = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.onend = null;
        recRef.current.abort();
      } catch {
        // ignore
      }
      recRef.current = null;
    }
    if (meterRef.current) {
      meterRef.current.stop();
      meterRef.current = null;
    }
    setListening(false);
    setInterimText('');
  }, []);

  const sayText = useCallback(
    (text: string, lang: ScoobyResolvedLang, nextModeAfter: ScoobyOrbMode = 'idle', resumeMic = false) => {
      if (!voiceEnabledRef.current || !isSpeechSynthesisSupported()) {
        setOrbMode(nextModeAfter);
        if (resumeMic && handsFreeRef.current && openRef.current && isSpeechRecognitionSupported()) {
          window.setTimeout(() => startListeningRef.current(), 260);
        }
        return;
      }

      speakingRef.current = true;
      stopMic();
      setOrbMode('speaking');

      speakScoobyText(text, lang, {
        onMissingVoice: (missingLang) => {
          if (missingLang === 'ml') {
            setStatusNote('Malayalam voice pack is not installed on this device — text replies work normally.');
          }
        },
        onEnd: () => {
          speakingRef.current = false;
          if (!mountedRef.current || !openRef.current) return;
          setOrbMode(nextModeAfter);
          if (resumeMic && handsFreeRef.current && isSpeechRecognitionSupported()) {
            window.setTimeout(() => {
              if (openRef.current && !speakingRef.current) {
                startListeningRef.current();
              }
            }, 320);
          }
        },
      });
    },
    [stopMic]
  );

  const performUndo = useCallback(
    (targetMsgId?: string) => {
      const idx = targetMsgId
        ? undoStackRef.current.findIndex((u) => u.msgId === targetMsgId)
        : undoStackRef.current.length - 1;
      if (idx < 0) {
        const txt = langPrefRef.current === 'ml' ? 'തിരിച്ചാക്കാൻ അവസാന എൻട്രി ഒന്നുമില്ല.' : 'There is no recent SCOOBY entry to undo.';
        setMessages((prev) => [
          ...prev,
          { id: `sc-${Date.now()}`, role: 'scooby', lang: langPrefRef.current === 'ml' ? 'ml' : 'en', text: txt },
        ]);
        sayText(txt, langPrefRef.current === 'ml' ? 'ml' : 'en', 'idle', true);
        return;
      }
      const [snap] = undoStackRef.current.splice(idx, 1);
      onRestoreCalm(snap.calm);
      onRestoreLifeCare(snap.lifecare);
      setMessages((prev) =>
        prev.map((m) => (m.id === snap.msgId ? { ...m, undone: true } : m))
      );
      const txt = langPrefRef.current === 'ml' ? 'അവസാനം ചേർത്ത വിവരം തിരിച്ചാക്കി.' : 'Undone — your previous entry has been restored.';
      setMessages((prev) => [
        ...prev,
        { id: `sc-${Date.now()}`, role: 'scooby', lang: langPrefRef.current === 'ml' ? 'ml' : 'en', text: txt },
      ]);
      toast(txt);
      sayText(txt, langPrefRef.current === 'ml' ? 'ml' : 'en', 'idle', true);
    },
    [onRestoreCalm, onRestoreLifeCare, sayText, toast]
  );

  const resolveConfirmation = useCallback(
    (msgId: string, decision: 'confirmed' | 'cancelled', replyLang: ScoobyResolvedLang = 'en') => {
      pendingConfirmRef.current = null;
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, handledConfirmation: decision } : m))
      );
      const msgText =
        decision === 'confirmed'
          ? replyLang === 'ml'
            ? 'സ്ഥിരീകരണം ലഭിച്ചു. സുരക്ഷയ്ക്കായി ഈ മാറ്റം ആ വിഭാഗത്തിനുള്ളിൽ നേരിട്ട് ചെയ്യൂ.'
            : 'Confirmed. For your safety, please complete that sensitive change directly inside the relevant tab.'
          : replyLang === 'ml'
            ? 'റദ്ദാക്കി — ഒന്നും മാറ്റിയിട്ടില്ല.'
            : 'Cancelled — nothing was deleted, changed, or shared.';
      setMessages((prev) => [
        ...prev,
        { id: `sc-cf-${Date.now()}`, role: 'scooby', lang: replyLang, text: msgText },
      ]);
      sayText(msgText, replyLang, 'idle', true);
    },
    [sayText]
  );

  const processUtterance = useCallback(
    (rawText: string, spoken = false) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      // Spoken confirmation response when gate is active
      if (pendingConfirmRef.current) {
        if (/^(?:yes|confirm|proceed|ok|okay|sure|അതെ|ശരി|ഉറപ്പാണ്)$/i.test(cleaned)) {
          const { msgId } = pendingConfirmRef.current;
          setMessages((prev) => [
            ...prev,
            { id: `u-${Date.now()}`, role: 'user', lang: langPrefRef.current === 'ml' ? 'ml' : 'en', text: cleaned },
          ]);
          resolveConfirmation(msgId, 'confirmed', /[\u0D00-\u0D7F]/.test(cleaned) ? 'ml' : 'en');
          return;
        }
        if (/^(?:no|cancel|stop|never mind|nope|വേണ്ട|റദ്ദാക്കുക|നിർത്തൂ)$/i.test(cleaned)) {
          const { msgId } = pendingConfirmRef.current;
          setMessages((prev) => [
            ...prev,
            { id: `u-${Date.now()}`, role: 'user', lang: langPrefRef.current === 'ml' ? 'ml' : 'en', text: cleaned },
          ]);
          resolveConfirmation(msgId, 'cancelled', /[\u0D00-\u0D7F]/.test(cleaned) ? 'ml' : 'en');
          return;
        }
      }

      // If wake-word mode is enabled, ignore ambient chatter without "Scooby" / "സ്കൂബി"
      if (spoken && wakeModeRef.current && !containsWakeWord(cleaned)) {
        setStatusNote('Waiting for wake word "Hey Scooby" / "ഹേയ് സ്കൂബി"…');
        return;
      }

      setStatusNote(null);
      setOrbMode('thinking');
      setPanel('chat');
      const {hm,date} = nowInKolkata();
      const query = cleaned.replace(/^(?:hey )?scooby[, ]*/i,'').replace(/[?.!]$/,'').trim().toLowerCase();
      const destination = destinations.find(([label]) => query === 'open '+label.toLowerCase());
      if (destination) {
        onNavigate(destination[1], destination[0]==='LifeCare'?'lifecare':destination[0]==='Health'?'wellness':undefined);
        onClose();
        return;
      }
      if (['daily briefing','brief me','my day','plan my day','top priorities','next event'].includes(query)) {
        const data=calmRef.current;
        const tasks=data.tasks.filter(t=>!t.done && (!t.dueDate || t.dueDate<=date))
          .sort((a,b)=>Number(b.topThree)-Number(a.topThree) || (a.dueDate||'z').localeCompare(b.dueDate||'z'));
        const events=data.events.filter(e=>!e.done && e.date===date && (!e.time || e.time>=hm))
          .sort((a,b)=>(a.time||'z').localeCompare(b.time||'z'));
        const lines=[
          ...(query==='top priorities'?[]:events.slice(0,query==='next event'?1:3).map(e=>(e.time||'Any time')+' · '+e.title)),
          ...(query==='next event'?[]:tasks.slice(0,3).map(t=>(t.dueDate && t.dueDate<date?'Overdue':t.topThree?'Priority':'Task')+' · '+t.title))
        ];
        const title=query==='top priorities'?'Your task shortlist':query==='next event'?'Next on today’s calendar':'Today’s briefing';
        const reply=lines.length?title:title+' — nothing pending here.';
        const id=String(Date.now());
        setMessages(prev=>[...prev,{id:'u'+id,role:'user',lang:'en',text:cleaned},
          {id:'b'+id,role:'scooby',lang:'en',text:reply,highlights:lines}]);
        setOrbMode('idle');
        if(spoken) sayText([reply,...lines].join('. '),'en','idle',true);
        return;
      }
      const result = interpretScoobyCommand(
        cleaned,
        calmRef.current,
        lifecareRef.current,
        date,
        hm,
        langPrefRef.current
      );

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', lang: result.lang, text: cleaned },
      ]);

      if (result.kind === 'undo') {
        performUndo();
        return;
      }

      const msgId = `sc-${Date.now() + 1}`;
      const hasMutation = Boolean(result.calmPatch || result.lifecarePatch);
      if (hasMutation) {
        undoStackRef.current.push({
          msgId,
          calm: calmRef.current,
          lifecare: lifecareRef.current,
        });
        if (undoStackRef.current.length > 20) undoStackRef.current.shift();
        if (result.calmPatch) onUpdateCalm(result.calmPatch);
        if (result.lifecarePatch) onPatchLifeCare(result.lifecarePatch);
        setConfettiKey((k) => k + 1);
        toast(`SCOOBY: ${result.receipt?.summary || 'Entry saved'}`);
      }

      if (result.kind === 'navigate' && result.navigateTo) {
        onNavigate(result.navigateTo, result.healthSubMode);
      }

      if (result.confirmation) {
        pendingConfirmRef.current = { msgId, confirmation: result.confirmation };
      }

      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: 'scooby',
          lang: result.lang,
          text: result.displayText,
          highlights: result.highlights,
          receipt: result.receipt,
          confirmation: result.confirmation,
        },
      ]);

      const nextOrb: ScoobyOrbMode = result.confirmation
        ? 'confirming'
        : hasMutation
          ? 'saved'
          : 'idle';
      sayText(result.spokenText, result.lang, nextOrb, true);
    },
    [onNavigate, onPatchLifeCare, onUpdateCalm, performUndo, resolveConfirmation, sayText, toast, todayIso]
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusNote('Voice input is not supported in this browser (try Chrome or Edge). Type below anytime.');
      setOrbMode('idle');
      return;
    }
    if (speakingRef.current) {
      stopSpeaking();
      speakingRef.current = false;
    }
    stopMic();

    try {
      const rec = new Ctor();
      // Android Chrome frequently exposes the microphone but cannot start its Malayalam
      // recognition service. Manglish is understood reliably through the Indian English model.
      rec.lang = langPrefRef.current === 'ml' && !mobileDevice ? 'ml-IN' : 'en-IN';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (!mountedRef.current || !openRef.current) return;
        setListening(true);
        setOrbMode('listening');
        setStatusNote(null);
      };

      rec.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) finalChunk += r[0].transcript;
          else interim += r[0].transcript;
        }
        setInterimText(interim);
        if (finalChunk.trim()) {
          setInterimText('');
          stopMic();
          processUtterance(finalChunk.trim(), true);
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setStatusNote('Microphone permission denied — allow mic access or type below.');
          setHandsFree(false);
          stopMic();
          setOrbMode('idle');
          return;
        }
        if (event.error === 'no-speech') {
          setListening(false);
          setStatusNote(mobileDevice ? 'I did not catch that. Tap Talk to SCOOBY and speak after the blue pulse appears.' : 'I did not catch that. Tap the orb and try again.');
          if (handsFreeRef.current && openRef.current && !speakingRef.current) {
            window.setTimeout(() => startListeningRef.current(), 500);
          }
          return;
        }
        if (event.error === 'language-not-supported') {
          setStatusNote('Malayalam voice input is unavailable in this browser. Speak Malayalam in English letters, or choose English.');
          setLangPref('auto');
          setOrbMode('idle');
          setListening(false);
          return;
        }
        if (event.error === 'network') {
          setStatusNote('Voice service could not connect. Check your internet and tap Talk to SCOOBY again.');
          setListening(false);
          setOrbMode('idle');
          return;
        }
        if (event.error !== 'aborted') {
          setStatusNote(`Mic paused (${event.error}). Tap the orb to speak again.`);
          setListening(false);
          setOrbMode('idle');
        }
      };

      rec.onend = () => {
        setListening(false);
        setInterimText('');
        if (openRef.current && handsFreeRef.current && !speakingRef.current && recRef.current === rec) {
          window.setTimeout(() => {
            if (openRef.current && handsFreeRef.current && !speakingRef.current) {
              startListeningRef.current();
            }
          }, 260);
        }
      };

      recRef.current = rec;
      try {
        rec.start();
      } catch {
        setListening(false);
        setOrbMode('idle');
        setStatusNote('The phone microphone is busy. Close another voice app, then tap Talk to SCOOBY again.');
        return;
      }
      void startMicLevelMeter().then((meter) => {
        if (meter && openRef.current && recRef.current === rec) {
          meterRef.current = meter;
        } else {
          meter?.stop();
        }
      });
    } catch {
      setStatusNote('Could not start microphone. Tap the orb to retry or type below.');
      setListening(false);
      setOrbMode('idle');
    }
  }, [processUtterance, stopMic]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Greet cleanly on first open; stop audio/mic cleanly on close
  useEffect(() => {
    if (open) {
      if (messages.length === 0) {
        const greeting = getScoobyGreeting(langPrefRef.current, calmRef.current.profileName);
        setMessages([{ id: 'scooby-welcome', role: 'scooby', lang: greeting.lang, text: greeting.text }]);
        setPanel('chat');
      }
    } else {
      stopMic();
      stopSpeaking();
      speakingRef.current = false;
      setOrbMode('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keyboard Escape closes overlay
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const toggleMic = () => {
    if (listening) {
      stopMic();
      setOrbMode('idle');
    } else {
      startListening();
    }
  };

  const handleLanguageChange = (next: ScoobyLangPref) => {
    setLangPref(next);
    langPrefRef.current = next;
    const ack =
      next === 'ml'
        ? 'മലയാളത്തിലേക്ക് മാറി. പറയാം!'
        : next === 'en'
          ? 'Switched to English. Ready when you are.'
          : 'Auto mode active — speak English or Malayalam.';
    const resolved: ScoobyResolvedLang = next === 'ml' ? 'ml' : 'en';
    setMessages((prev) => [...prev, { id: `lang-${Date.now()}`, role: 'scooby', lang: resolved, text: ack }]);
    sayText(ack, resolved, 'idle', listening);
  };

  const statusHeadline =
    orbMode === 'listening'
      ? wakeWordMode
        ? 'Listening for "Hey Scooby"…'
        : langPref === 'ml'
          ? 'കേൾക്കുന്നു… സംസാരിക്കൂ'
          : 'Listening… speak naturally'
      : orbMode === 'thinking'
        ? 'Understanding…'
        : orbMode === 'speaking'
          ? 'SCOOBY speaking…'
          : orbMode === 'confirming'
            ? 'Waiting for your confirmation'
            : orbMode === 'saved'
              ? 'Entry saved to your app'
              : 'Tap the orb and speak';

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const q = typedInput.trim();
    if (!q) return;
    setTypedInput('');
    processUtterance(q);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="scooby-overlay" data-scooby=""
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="SCOOBY voice assistant"
          className="fixed inset-0 z-[90] flex items-center justify-center p-0 sm:p-5 bg-slate-950/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative w-full h-full sm:h-[88vh] sm:max-h-[780px] sm:max-w-4xl bg-white dark:bg-[#0b1222] sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Header */}
            <header className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  SCOOBY
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>English &amp; മലയാളം</span>
                  <span aria-hidden="true">·</span>
                  <span>Personal assistant</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Language Segmented Control */}
                <div
                  role="group"
                  aria-label="Voice language"
                  className="hidden sm:flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700"
                >
                  {(
                    [
                      { key: 'auto', label: 'Auto' },
                      { key: 'en', label: 'English' },
                      { key: 'ml', label: 'മലയാളം' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleLanguageChange(opt.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        langPref === opt.key
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceEnabled;
                    setVoiceEnabled(next);
                    if (!next) stopSpeaking();
                  }}
                  aria-label={voiceEnabled ? 'Mute SCOOBY voice' : 'Unmute SCOOBY voice'}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    voiceEnabled
                      ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close SCOOBY"
                  className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Mobile Language Strip */}
            <div className="sm:hidden px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 shrink-0">
              {(
                [
                  { key: 'auto', label: 'Auto' },
                  { key: 'en', label: 'English' },
                  { key: 'ml', label: 'മലയാളം' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleLanguageChange(opt.key)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    langPref === opt.key
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Body: Split Jarvis Core (Left) + Conversation & Receipts (Right) */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
              {/* Left: Acoustic Orb Stage */}
              <div className="md:col-span-5 relative flex flex-col items-center justify-center px-5 py-3.5 sm:px-6 sm:py-6 md:py-8 bg-slate-50/80 dark:bg-[#080f1d] border-b md:border-b-0 md:border-r border-slate-200/70 dark:border-slate-800/80 shrink-0">
                <ConfettiBurst trigger={confettiKey} count={16} radius={86} />

                <ScoobyOrb
                  mode={orbMode}
                  getMicLevel={() => meterRef.current?.getLevel() ?? 0.22}
                  size={196}
                  className="w-[136px] h-[136px] md:w-[196px] md:h-[196px]"
                  onClick={toggleMic}
                  ariaLabel={listening ? 'Stop listening' : 'Start listening with SCOOBY'}
                />

                <p className="mt-2.5 md:mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100 text-center">
                  {statusHeadline}
                </p>

                {interimText ? (
                  <p className="mt-1.5 text-xs text-sky-700 dark:text-sky-300 text-center max-w-xs min-h-[1.25rem]">
                    “{interimText}”
                  </p>
                ) : statusNote ? (
                  <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300 text-center max-w-xs leading-relaxed">
                    {statusNote}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 text-center max-w-xs">
                    {micSupported
                      ? ttsSupported
                        ? 'Speak commands in English, Malayalam, or Manglish.'
                        : 'Speech output unavailable here — text replies shown.'
                      : 'Voice mic unavailable in this browser — type below.'}
                  </p>
                )}

                {/* Hands-free Controls */}
                <div className="mt-3 md:mt-5 flex flex-wrap items-center justify-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      listening
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {listening ? 'Stop mic' : 'Talk to SCOOBY'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setHandsFree((h) => !h)}
                    aria-pressed={handsFree}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      handsFree
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Hands-free: {handsFree ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWakeWordMode((w) => !w)}
                    aria-pressed={wakeWordMode}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      wakeWordMode
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Wake word: {wakeWordMode ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {/* Right: Live Bilingual Transcript & Logged Receipts */}
              <div className="md:col-span-7 flex flex-col min-h-0">
                <div className="sc-menu">
                  <button onClick={()=>processUtterance('Daily briefing')}><Orbit/>Brief me</button>
                  <button onClick={()=>processUtterance('Top priorities')}><ListChecks/>Priorities</button>
                  <button onClick={()=>processUtterance('Next event')}><CalendarDays/>Next event</button>
                  <button aria-expanded={panel==='apps'} onClick={()=>setPanel(panel==='apps'?'chat':'apps')}><LayoutGrid/>Apps</button>
                  <button aria-expanded={panel==='examples'} onClick={()=>setPanel(panel==='examples'?'chat':'examples')}><PencilLine/>Examples</button>
                </div>
                {panel!=='chat' && <div className="sc-options">
                  {panel==='apps'?destinations.map(([name])=><button key={name} onClick={()=>processUtterance('Open '+name)}>{name} ↗</button>):
                    SCOOBY_VOICE_PROMPTS.map(p=><button key={p.text} onClick={()=>{setTypedInput(p.text);setPanel('chat');input.current?.focus()}}>{p.text}</button>)}
                </div>}

                {/* Messages */}
                <div role="log" className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
                  {messages.map((m) => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-slate-900 text-white dark:bg-sky-600'
                            : 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <p>{m.text}</p>

                        {m.highlights && m.highlights.length > 0 && (
                          <ul className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                            {m.highlights.map((h, i) => (
                              <li key={i}>• {h}</li>
                            ))}
                          </ul>
                        )}

                        {/* Auto-logged entry receipt */}
                        {m.receipt && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                {m.undone
                                  ? m.lang === 'ml'
                                    ? 'തിരിച്ചാക്കി'
                                    : 'Undone'
                                  : m.lang === 'ml'
                                    ? m.receipt.areaLabelMl
                                    : m.receipt.areaLabel}
                              </span>
                              <span className="mx-1.5 text-slate-400">·</span>
                              <span className={m.undone ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                                {m.lang === 'ml' ? m.receipt.summaryMl : m.receipt.summary}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {m.receipt.canUndo && !m.undone && (
                                <button
                                  type="button"
                                  onClick={() => performUndo(m.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400 font-semibold cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Undo
                                </button>
                              )}
                              {m.receipt.navigateTo && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onNavigate(m.receipt!.navigateTo!, m.receipt!.healthSubMode);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white hover:bg-sky-700 font-semibold cursor-pointer"
                                >
                                  Open
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Confirmation gate */}
                        {m.confirmation && (
                          <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 space-y-2">
                            <div className="text-xs font-semibold">
                              {m.lang === 'ml' ? m.confirmation.actionLabelMl : m.confirmation.actionLabel}
                            </div>
                            <div className="text-xs opacity-90">
                              {m.lang === 'ml' ? m.confirmation.reasonMl : m.confirmation.reason}
                            </div>
                            {m.handledConfirmation ? (
                              <div className="text-xs font-semibold capitalize">
                                Status: {m.handledConfirmation}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => resolveConfirmation(m.id, 'confirmed', m.lang)}
                                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => resolveConfirmation(m.id, 'cancelled', m.lang)}
                                  className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  <div ref={endRef} />
                </div>

                {/* Optional Text Fallback Composer */}
                <form
                  onSubmit={handleSendText}
                  className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    ref={input} value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder={
                      langPref === 'ml'
                        ? 'അല്ലെങ്കിൽ ഇവിടെ മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ടൈപ്പ് ചെയ്യൂ…'
                        : 'Or type in English or Malayalam…'
                    }
                    aria-label="Send a command to SCOOBY"
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="submit"
                    aria-label="Send command"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
