import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays, ListChecks, Orbit, LayoutGrid, PencilLine, ArrowRight,
  AudioLines, Keyboard, SlidersHorizontal, Square,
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
  containsWakeWord, detectScoobyLang, stripWakeWord,
  getScoobyGreeting,
  interpretScoobyCommand,
  type ScoobyActionReceipt,
  type ScoobyConfirmation,
  type ScoobyLangPref,
  type ScoobyResolvedLang,
} from '../../lib/scoobyEngine';
import { useScoobyVoice } from './useScoobyVoice';
import { nowInKolkata } from '../../lib/calculations';
import { ConfettiBurst } from './CalmPrimitives';
import { ScoobyOrb, type ScoobyOrbMode } from './ScoobyOrb';

interface ScoobyMessage {
  id: string;
  role: 'user' | 'scooby';
  lang: ScoobyResolvedLang;
  text: string;
  english?: string;
  spokenText?: string;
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

const destinations = ['Today', 'Calendar', 'Plans', 'Health', 'LifeCare', 'Money', 'Family', 'Reading', 'Journal', 'Docs', 'Home & Car', 'Notes'];

export function ScoobyAssistantOverlay({
  open,
  onClose,
  calm,
  lifecare,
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
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  onRestoreCalm: (snapshot: CalmLifeState) => void;
  onPatchLifeCare: (updater: (prev: LifeCareStore) => LifeCareStore) => void;
  onRestoreLifeCare: (snapshot: LifeCareStore) => void;
  onNavigate: (tab: CalmTabKey, healthMode?: 'wellness' | 'lifecare') => void;
  toast: (msg: string) => void;
}) {
  const [langPref, setLangPref] = useState<ScoobyLangPref>(() => {
    try {
      const saved = localStorage.getItem('scooby.voice.language');
      if (saved === 'ml' || saved === 'en') return saved;
    } catch { /* Storage may be disabled. */ }
    return 'auto';
  });
  const [panel, setPanel] = useState<'chat' | 'apps' | 'examples' | 'voice'>('chat');
  const input = useRef<HTMLInputElement>(null);
  const [wakeWordMode, setWakeWordMode] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [confettiKey, setConfettiKey] = useState(0);
  const [messages, setMessages] = useState<ScoobyMessage[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const undoStackRef = useRef<UndoSnapshot[]>([]);
  const pendingConfirmRef = useRef<string | null>(null);
  const voice = useScoobyVoice(open, langPref, text => processUtterance(text, true), text => {
    setPanel('chat');
    setTypedInput(prev => prev ? prev.trimEnd() + ' ' + text : text);
  });
  const { phase, note, interim, orbMode, handsFree, voiceEnabled, micSupported, ttsSupported } = voice;
  const micActive = phase !== 'off';
  const showBackup = !micSupported || voice.offerBackup;

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const greeting = getScoobyGreeting(langPref, calm.profileName);
    setMessages(prev => prev.length ? prev : [{ id: 'scooby-welcome', role: 'scooby', lang: greeting.lang, text: greeting.text,
      english: getScoobyGreeting('en', calm.profileName).text }]);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, langPref, calm.profileName]);

  function respond(english: string, malayalam: string, lang: ScoobyResolvedLang) {
    const reply = { lang, text: lang === 'ml' ? malayalam : english, english };
    setMessages(prev => [...prev, { id: 'sc-' + Date.now(), role: 'scooby', ...reply }]);
    voice.say(reply, { resume: true });
    return reply.text;
  }

  function performUndo(targetMsgId?: string, lang: ScoobyResolvedLang = langPref === 'ml' ? 'ml' : 'en') {
    const stack = undoStackRef.current;
    const last = stack[stack.length - 1];
    if (!last || (targetMsgId && last.msgId !== targetMsgId)) {
      respond('Only the most recent Scooby entry can be undone.', 'അവസാനം ചേർത്ത വിവരം മാത്രമേ തിരിച്ചാക്കാനാകൂ.', lang);
      return;
    }
    stack.pop();
    onRestoreCalm(last.calm);
    onRestoreLifeCare(last.lifecare);
    setMessages(prev => prev.map(m => m.id === last.msgId ? { ...m, undone: true } : m));
    toast(respond('Undone. Your previous entry has been restored.', 'അവസാനം ചേർത്ത വിവരം തിരിച്ചാക്കി.', lang));
  }

  function resolveConfirmation(id: string, decision: 'confirmed' | 'cancelled', lang: ScoobyResolvedLang) {
    if (id !== pendingConfirmRef.current) return;
    pendingConfirmRef.current = null;
    setMessages(prev => prev.map(m => m.id === id ? { ...m, handledConfirmation: decision } : m));
    if (decision === 'confirmed') {
      respond('For your safety, please complete that change in the relevant section. Nothing has changed yet.',
        'സുരക്ഷയ്ക്കായി ഈ മാറ്റം ആ വിഭാഗത്തിനുള്ളിൽ നേരിട്ട് ചെയ്യൂ. ഇതുവരെ ഒന്നും മാറ്റിയിട്ടില്ല.', lang);
    } else {
      respond('Cancelled. Nothing was deleted, changed, or shared.', 'റദ്ദാക്കി. ഒന്നും മാറ്റിയിട്ടില്ല.', lang);
    }
  }

  function processUtterance(rawText: string, spoken = false) {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    setPanel('chat');
    const command = stripWakeWord(cleaned).replace(/[.!?।]+$/, '').trim();
    if (/^(stop listening|stop talking|end conversation|turn off hands[ -]?free|കേൾക്കുന്നത് നിർത്തൂ|സംസാരം നിർത്തൂ)$/i.test(command)) {
      voice.stop();
      respond('I’ve stopped listening.', 'ഞാൻ കേൾക്കുന്നത് നിർത്തി.', langPref === 'ml' ? 'ml' : 'en');
      return;
    }
    const pending = pendingConfirmRef.current;
    const yes = /^(yes|confirm|proceed|ok|okay|sure|അതെ|ശരി|ഉറപ്പാണ്)$/i.test(command);
    const no = /^(no|cancel|stop|never mind|nope|വേണ്ട|റദ്ദാക്കുക|നിർത്തൂ)$/i.test(command);
    if (spoken && wakeWordMode && !containsWakeWord(cleaned) && !(pending && (yes || no))) {
      voice.waitForWakeWord();
      return;
    }
    const lang = detectScoobyLang(cleaned, langPref);
    setMessages(prev => [...prev, { id: 'u-' + Date.now(), role: 'user', lang, text: cleaned }]);
    if (pending) {
      if (yes || no) return resolveConfirmation(pending, yes ? 'confirmed' : 'cancelled', lang);
      pendingConfirmRef.current = null;
      setMessages(prev => prev.map(m => m.id === pending ? { ...m, handledConfirmation: 'cancelled' } : m));
    }

    const { hm, date } = nowInKolkata();
    const result = interpretScoobyCommand(cleaned, calm, lifecare, date, hm, langPref);
    if (result.kind === 'undo') return performUndo(undefined, result.lang);
    // Obtain an equivalent English line for phones with no Malayalam voice.
    // Only the primary result is applied, never the translation or replays.
    const english = result.lang === 'ml'
      ? interpretScoobyCommand(cleaned, calm, lifecare, date, hm, 'en').spokenText
      : undefined;
    const hasMutation = Boolean(result.calmPatch || result.lifecarePatch);
    if (hasMutation) {
      const stack = undoStackRef.current;
      stack.push({ msgId: result.id, calm, lifecare });
      if (stack.length > 20) stack.shift();
      if (result.calmPatch) onUpdateCalm(result.calmPatch);
      if (result.lifecarePatch) onPatchLifeCare(result.lifecarePatch);
      setConfettiKey(k => k + 1);
      toast(`SCOOBY: ${result.receipt?.summary || 'Entry saved'}`);
    }
    if (result.confirmation) pendingConfirmRef.current = result.id;
    setMessages(prev => [...prev, {
      id: result.id, role: 'scooby', lang: result.lang, text: result.displayText,
      spokenText: result.spokenText, english, highlights: result.highlights,
      receipt: result.receipt, confirmation: result.confirmation,
    }]);
    const navigating = result.kind === 'navigate' && result.navigateTo;
    if (navigating) onNavigate(navigating, result.healthSubMode);
    voice.say({ text: result.spokenText, lang: result.lang, english }, {
      then: result.confirmation ? 'confirming' : hasMutation ? 'saved' : 'idle',
      resume: !navigating,
      after: navigating ? onClose : undefined,
    });
  }

  function handleLanguageChange(next: ScoobyLangPref) {
    setLangPref(next);
    try { localStorage.setItem('scooby.voice.language', next); } catch { /* Optional. */ }
    const english = next === 'ml' ? 'Malayalam selected.' : next === 'en' ? 'English selected.' : 'Using your device language.';
    voice.say({ text: next === 'ml' ? 'മലയാളത്തിലേക്ക് മാറി. പറയാം!' : english,
      lang: next === 'ml' ? 'ml' : 'en', english }, { resume: true });
  }

  const inputLanguage = voice.locale === 'ml-IN' ? 'മലയാളം' : 'English';
  const statusHeadline =
    phase === 'starting' ? 'Starting microphone…'
    : phase === 'loading' ? 'Preparing device mic…'
    : phase === 'processing' ? 'Transcribing…'
    : orbMode === 'listening' ? phase === 'browser' && wakeWordMode
      ? 'Listening for “Hey Scooby”…'
      : voice.locale === 'ml-IN' ? 'കേൾക്കുന്നു… സംസാരിക്കൂ' : 'Listening… speak now'
    : orbMode === 'speaking' ? 'Scooby is speaking…'
    : orbMode === 'confirming' ? 'Waiting for confirmation'
    : orbMode === 'saved' ? 'Entry saved'
    : !micSupported ? 'Choose a voice input'
    : 'Talk to Scooby';
  const micLabel = phase === 'listening' ? 'Finish' : phase === 'processing' || phase === 'loading' ? 'Cancel'
    : micActive ? 'Stop mic' : orbMode === 'speaking' ? 'Interrupt' : micSupported ? 'Talk to SCOOBY' : 'Mic options';

  function handleMic() {
    if (!micSupported && !micActive) {
      voice.stop();
      setPanel('voice');
      return;
    }
    setPanel('chat');
    voice.toggleMic();
  }

  function togglePanel(next: 'apps' | 'examples' | 'voice') {
    voice.stop();
    setPanel(panel === next ? 'chat' : next);
  }

  function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    const q = typedInput.trim();
    if (!q) return;
    setTypedInput('');
    input.current?.blur();
    processUtterance(q);
  }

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
                <p className="sc-subtitle text-xs flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>English &amp; മലയാളം</span>

                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 sc-head-actions">
                <button type="button" className="sc-test" onClick={voice.testVoice} disabled={!ttsSupported}>
                  <Volume2 size={15}/> Test voice
                </button>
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
                      aria-pressed={langPref === opt.key} onClick={() => handleLanguageChange(opt.key)}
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
                  onClick={voice.toggleVoice}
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
                  aria-pressed={langPref === opt.key} onClick={() => handleLanguageChange(opt.key)}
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
                  size={196}
                  className="sc-orb w-[136px] h-[136px] md:w-[196px] md:h-[196px]"
                  onClick={handleMic}
                  ariaLabel={micActive ? micLabel : 'Talk with Scooby'}
                />
                <div className="sc-voice-state" role="status">
                  <p>{statusHeadline}</p>
                  <p>{interim ? '“' + interim + '”' : note || (
                    !ttsSupported ? 'This browser has no speech output.'
                      : !voiceEnabled ? 'Replies muted. Tap the speaker to hear replies.'
                      : handsFree ? 'Hands-free · ' + inputLanguage + ' · Say “stop listening” to finish.'
                      : 'Mic · ' + inputLanguage + (langPref === 'auto' ? ' (device)' : '') + ' · ' + (wakeWordMode ? 'Say “Hey Scooby” first' : 'Voice replies on')
                  )}</p>
                </div>
                <div className="sc-voice-actions">
                  <button type="button" className="sc-talk" onClick={handleMic} data-active={micActive}>
                    {micActive ? <MicOff/> : <Mic/>}{micLabel}
                  </button>
                  {orbMode === 'speaking' || phase === 'listening' ? (
                    <button type="button" onClick={voice.stop}><Square/>Stop</button>
                  ) : showBackup && !micActive ? (
                    <button type="button" onClick={() => {
                      voice.stop(); setPanel('chat'); input.current?.focus();
                    }}><Keyboard/>Dictate</button>
                  ) : (
                    <button type="button" disabled={!micSupported} onClick={() => {
                      setPanel('chat'); voice.toggleHandsFree();
                    }} aria-pressed={handsFree}><AudioLines/>Hands-free</button>
                  )}
                  <button type="button" onClick={() => togglePanel('voice')} aria-expanded={panel === 'voice'}
                    aria-label="Voice settings" className="sc-settings"><SlidersHorizontal/></button>
                </div>
                {showBackup && panel !== 'voice' && !micActive && (
                  <button type="button" className="sc-backup-link" onClick={() => togglePanel('voice')}>
                    Try the on-device mic <ArrowRight size={14}/>
                  </button>
                )}
              </div>

              {/* Right: Live Bilingual Transcript & Logged Receipts */}
              <div className="md:col-span-7 flex flex-col min-h-0">
                <div className="sc-menu">
                  <button onClick={()=>processUtterance('Daily briefing')}><Orbit/>Brief me</button>
                  <button onClick={()=>processUtterance('Top priorities')}><ListChecks/>Priorities</button>
                  <button onClick={()=>processUtterance('Next event')}><CalendarDays/>Next event</button>
                  <button aria-expanded={panel==='apps'} onClick={()=>togglePanel('apps')}><LayoutGrid/>Apps</button>
                  <button aria-expanded={panel==='examples'} onClick={()=>togglePanel('examples')}><PencilLine/>Examples</button>
                </div>
                {panel === 'voice' && (
                  <div className="sc-voice-options">
                    <div>
                      <button type="button" onClick={voice.testVoice} disabled={!ttsSupported}><Volume2/>Test voice</button>
                      <button type="button" onClick={() => setWakeWordMode(!wakeWordMode)} aria-pressed={wakeWordMode}>
                        <AudioLines/>Hey Scooby · {wakeWordMode ? 'On' : 'Off'}
                      </button>
                    </div>
                    <p>Hands-free listens between replies while Scooby is open. Your browser may use an online speech service. Choose മലയാളം for Malayalam speech.</p>
                    <div>
                      <button type="button" onClick={() => { setPanel('chat'); voice.listenOnDevice(); }}>
                        <Mic/>Use device mic
                      </button>
                      <button type="button" onClick={() => { voice.stop(); setPanel('chat'); input.current?.focus(); }}>
                        <Keyboard/>Keyboard mic
                      </button>
                    </div>
                    <p>Device mic transcribes short clips on this device. First use downloads about 70 MB including a model from Hugging Face. Check the text before sending. For keyboard dictation, tap the mic on your phone’s keyboard.</p>
                  </div>
                )}
                {(panel === 'apps' || panel === 'examples') && <div className="sc-options">
                  {panel==='apps'?destinations.map(name =><button key={name} onClick={()=>processUtterance('Open '+name)}>{name} ↗</button>):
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

                        {m.role === 'scooby' && ttsSupported && (
                          <button type="button" className="sc-replay" onClick={() => voice.say({
                            text: m.spokenText || m.text, lang: m.lang, english: m.english,
                          }, { explicit: true, resume: true })}>
                            <Volume2 size={15}/> Play reply
                          </button>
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
                              {m.receipt.canUndo && !m.undone && undoStackRef.current.at(-1)?.msgId === m.id && (
                                <button
                                  type="button"
                                  onClick={() => performUndo(m.id, m.lang)}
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
                    ref={input} value={typedInput} onFocus={voice.stop} enterKeyHint="send"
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
