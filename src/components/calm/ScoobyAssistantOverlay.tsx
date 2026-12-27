import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays,
  ListChecks,
  Orbit,
  LayoutGrid,
  PencilLine,
  ArrowRight,
  AudioLines,
  Keyboard,
  SlidersHorizontal,
  Square,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CalmLifeState, CalmTabKey } from '../../lib/calmLifeTypes';
import type { LifeCareStore } from '../../lib/types';
import {
  SCOOBY_VOICE_PROMPTS,
  containsWakeWord,
  stripWakeWord,
  getScoobyGreeting,
  interpretScoobyCommand,
  type ScoobyActionReceipt,
  type ScoobyConfirmation,
  type ScoobyLangPref,
  type ScoobyResolvedLang,
} from '../../lib/scoobyEngine';
import {
  applyScoobyStructuredActions,
  buildScoobyContextSummary,
  fetchScoobyBrain,
  type ScoobyHistoryTurn,
  type ScoobyVoiceTone,
} from '../../lib/scoobyBrainClient';
import { SCOOBY_HUMAN_VOICES, unlockHumanAudio } from '../../lib/scoobySpeech';
import {
  MALAYALAM_VOICE_PROMPTS,
  buildMalayalamDomainHints,
  isCancelPhrase,
  isConfirmPhrase,
  isStopConversationPhrase,
  normalizeMalayalamTranscript,
  resolveScoobyLanguage,
} from '../../lib/scoobyMalayalam';
import { useScoobyVoice } from './useScoobyVoice';
import { nowInKolkata } from '../../lib/calculations';
import { ConfettiBurst } from './CalmPrimitives';
import { ScoobyOrb } from './ScoobyOrb';

interface ScoobyMessage {
  id: string;
  role: 'user' | 'scooby';
  lang: ScoobyResolvedLang;
  text: string;
  english?: string;
  spokenText?: string;
  voiceTone?: ScoobyVoiceTone;
  followUp?: string;
  highlights?: string[];
  receipts?: ScoobyActionReceipt[];
  confirmation?: ScoobyConfirmation;
  handledConfirmation?: 'confirmed' | 'cancelled';
  undone?: boolean;
}

interface UndoSnapshot {
  msgId: string;
  calm: CalmLifeState;
  lifecare: LifeCareStore;
}

const destinations = [
  'Today',
  'Calendar',
  'Plans',
  'Health',
  'LifeCare',
  'Money',
  'Family',
  'Reading',
  'Journal',
  'Docs',
  'Home & Car',
  'Notes',
];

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
  const historyRef = useRef<ScoobyHistoryTurn[]>([]);
  const brainAbortRef = useRef<AbortController | null>(null);
  const liveStateRef = useRef({ calm, lifecare });

  useEffect(() => {
    liveStateRef.current = { calm, lifecare };
  }, [calm, lifecare]);

  const cancelInFlight = () => {
    if (brainAbortRef.current) {
      brainAbortRef.current.abort();
      brainAbortRef.current = null;
    }
  };

  const contextHint = buildMalayalamDomainHints([
    'SCOOBY',
    ...(calm.medications || []).map((m) => m.name),
    ...(calm.plants || []).map((p) => p.name),
    ...(calm.contacts || []).map((p) => p.name),
    ...(calm.tasks || []).filter((t) => !t.done).slice(0, 6).map((t) => t.title),
    ...(calm.bills || []).filter((b) => !b.paid).slice(0, 5).map((b) => b.title),
    ...(calm.books || []).filter((b) => b.status === 'reading').slice(0, 2).map((b) => b.title),
  ]);

  const voice = useScoobyVoice(
    open,
    langPref,
    (text) => {
      void processUtterance(text, true);
    },
    (text) => {
      setPanel('chat');
      setTypedInput((prev) => (prev ? prev.trimEnd() + ' ' + text : text));
    },
    cancelInFlight,
    contextHint
  );

  const {
    phase,
    note,
    interim,
    orbMode,
    handsFree,
    voiceEnabled,
    voiceSource,
    selectedVoice,
    hdMicEnabled,
    micSource,
    isThinking,
    micSupported,
    ttsSupported,
  } = voice;
  const micActive = phase !== 'off';
  const showBackup = !micSupported || voice.offerBackup;

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isThinking, open]);

  useEffect(() => {
    if (!open) {
      cancelInFlight();
      return;
    }
    unlockHumanAudio();
    const greeting = getScoobyGreeting(langPref, calm.profileName);
    setMessages((prev) =>
      prev.length
        ? prev
        : [
            {
              id: 'scooby-welcome',
              role: 'scooby',
              lang: greeting.lang,
              text: greeting.text,
              english: getScoobyGreeting('en', calm.profileName).text,
              voiceTone: 'warm',
            },
          ]
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, langPref, calm.profileName]);

  function pushHistory(role: 'user' | 'assistant', text: string) {
    historyRef.current = [...historyRef.current.slice(-11), { role, text }];
  }

  function respond(
    english: string,
    malayalam: string,
    lang: ScoobyResolvedLang,
    tone: ScoobyVoiceTone = 'warm'
  ) {
    const reply = { lang, text: lang === 'ml' ? malayalam : english, english, tone };
    setMessages((prev) => [
      ...prev,
      { id: 'sc-' + Date.now(), role: 'scooby', lang, text: reply.text, english, voiceTone: tone },
    ]);
    pushHistory('assistant', reply.text);
    voice.say(reply, { resume: true });
    return reply.text;
  }

  function performUndo(targetMsgId?: string, lang: ScoobyResolvedLang = langPref === 'ml' ? 'ml' : 'en') {
    const stack = undoStackRef.current;
    const last = stack[stack.length - 1];
    if (!last || (targetMsgId && last.msgId !== targetMsgId)) {
      respond(
        'Only the most recent Scooby update can be undone.',
        'അവസാനം ചേർത്ത വിവരം മാത്രമേ തിരിച്ചാക്കാനാകൂ.',
        lang,
        'calm'
      );
      return;
    }
    stack.pop();
    onRestoreCalm(last.calm);
    onRestoreLifeCare(last.lifecare);
    setMessages((prev) => prev.map((m) => (m.id === last.msgId ? { ...m, undone: true } : m)));
    toast(
      respond(
        'All set — I’ve undone that last change.',
        'ശരി, അവസാനം ചേർത്ത മാറ്റം തിരിച്ചാക്കി.',
        lang,
        'warm'
      )
    );
  }

  function resolveConfirmation(
    id: string,
    decision: 'confirmed' | 'cancelled',
    lang: ScoobyResolvedLang
  ) {
    if (id !== pendingConfirmRef.current) return;
    pendingConfirmRef.current = null;
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, handledConfirmation: decision } : m)));
    if (decision === 'confirmed') {
      respond(
        'Just to keep your records safe, please make that final change directly in that section.',
        'സുരക്ഷയ്ക്കായി ആ അവസാന മാറ്റം ബന്ധപ്പെട്ട വിഭാഗത്തിൽ നേരിട്ട് ചെയ്യൂ.',
        lang,
        'calm'
      );
    } else {
      respond(
        'No problem, I’ve cancelled that. Nothing changed.',
        'ശരി, റദ്ദാക്കി. ഒന്നും മാറ്റിയിട്ടില്ല.',
        lang,
        'warm'
      );
    }
  }

  async function processUtterance(rawText: string, spoken = false) {
    const cleaned = normalizeMalayalamTranscript(rawText);
    if (!cleaned) return;
    unlockHumanAudio();
    setPanel('chat');

    const command = stripWakeWord(cleaned).replace(/[.!?।]+$/, '').trim();
    if (isStopConversationPhrase(command)) {
      voice.stop();
      const lang = resolveScoobyLanguage(cleaned, langPref);
      const text = lang === 'ml' ? 'ശരി, ഞാൻ കേൾക്കുന്നത് നിർത്തി. ആവശ്യമുള്ളപ്പോൾ വിളിച്ചോളൂ.' : 'All right, I’ll pause here. Tap whenever you need me.';
      setMessages((prev) => [
        ...prev,
        { id: 'u-' + Date.now(), role: 'user', lang, text: cleaned },
        { id: 'sc-' + (Date.now() + 1), role: 'scooby', lang, text, voiceTone: 'calm' },
      ]);
      voice.say({ lang, text, tone: 'calm' }, { resume: false });
      return;
    }

    const pending = pendingConfirmRef.current;
    const yes = isConfirmPhrase(command);
    const no = isCancelPhrase(command);
    if (spoken && wakeWordMode && !containsWakeWord(cleaned) && !(pending && (yes || no))) {
      voice.waitForWakeWord();
      return;
    }

    const lang = resolveScoobyLanguage(cleaned, langPref);
    setMessages((prev) => [...prev, { id: 'u-' + Date.now(), role: 'user', lang, text: cleaned }]);
    pushHistory('user', cleaned);

    if (pending) {
      if (yes || no) return resolveConfirmation(pending, yes ? 'confirmed' : 'cancelled', lang);
      pendingConfirmRef.current = null;
      setMessages((prev) =>
        prev.map((m) => (m.id === pending ? { ...m, handledConfirmation: 'cancelled' } : m))
      );
    }

    cancelInFlight();
    const controller = new AbortController();
    brainAbortRef.current = controller;
    voice.setThinking(lang === 'ml' ? 'ചിന്തിക്കുന്നു…' : 'Thinking…');

    const { hm, date } = nowInKolkata();
    const { calm: snapCalm, lifecare: snapLc } = liveStateRef.current;
    const context = buildScoobyContextSummary(snapCalm, snapLc, date, hm);

    const brainResp = await fetchScoobyBrain({
      utterance: cleaned,
      langPref,
      history: historyRef.current.slice(-10, -1),
      context,
      signal: controller.signal,
    });

    if (brainAbortRef.current !== controller) return;
    brainAbortRef.current = null;

    if (brainResp) {
      const bundle = applyScoobyStructuredActions(brainResp, snapCalm, snapLc, date, hm);
      if (bundle.isUndo) return performUndo(undefined, bundle.lang);

      const msgId = 'sc-' + Date.now();
      if (bundle.hasMutation) {
        const stack = undoStackRef.current;
        stack.push({ msgId, calm: snapCalm, lifecare: snapLc });
        if (stack.length > 20) stack.shift();
        if (bundle.calmPatch) onUpdateCalm(bundle.calmPatch);
        if (bundle.lifecarePatch) onPatchLifeCare(bundle.lifecarePatch);
        setConfettiKey((k) => k + 1);
        const summaryText = bundle.receipts.map((r) => r.summary).join(' · ') || 'Updated';
        toast(`SCOOBY: ${summaryText}`);
      }
      if (bundle.confirmation) pendingConfirmRef.current = msgId;

      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: 'scooby',
          lang: bundle.lang,
          text: bundle.displayText,
          spokenText: bundle.spokenText,
          voiceTone: bundle.voiceTone,
          followUp: bundle.followUp,
          highlights: bundle.highlights,
          receipts: bundle.receipts.length > 0 ? bundle.receipts : undefined,
          confirmation: bundle.confirmation,
        },
      ]);
      pushHistory('assistant', bundle.displayText);

      if (bundle.navigateTo) {
        onNavigate(bundle.navigateTo, bundle.healthSubMode);
      }

      const closeAfter = Boolean(bundle.navigateTo && !handsFree && bundle.receipts.length === 1 && bundle.receipts[0].kind === 'navigate');
      voice.say(
        {
          text: bundle.spokenText,
          lang: bundle.lang,
          tone: bundle.voiceTone,
          voice: selectedVoice,
        },
        {
          then: bundle.confirmation ? 'confirming' : bundle.hasMutation ? 'saved' : 'idle',
          resume: !closeAfter,
          after: closeAfter ? onClose : undefined,
        }
      );
      return;
    }

    // Offline / fallback path using the local deterministic parser
    const result = interpretScoobyCommand(cleaned, snapCalm, snapLc, date, hm, langPref);
    if (result.kind === 'undo') return performUndo(undefined, result.lang);
    const english =
      result.lang === 'ml'
        ? interpretScoobyCommand(cleaned, snapCalm, snapLc, date, hm, 'en').spokenText
        : undefined;
    const hasMutation = Boolean(result.calmPatch || result.lifecarePatch);
    if (hasMutation) {
      const stack = undoStackRef.current;
      stack.push({ msgId: result.id, calm: snapCalm, lifecare: snapLc });
      if (stack.length > 20) stack.shift();
      if (result.calmPatch) onUpdateCalm(result.calmPatch);
      if (result.lifecarePatch) onPatchLifeCare(result.lifecarePatch);
      setConfettiKey((k) => k + 1);
      toast(`SCOOBY: ${result.receipt?.summary || 'Entry saved'}`);
    }
    if (result.confirmation) pendingConfirmRef.current = result.id;
    setMessages((prev) => [
      ...prev,
      {
        id: result.id,
        role: 'scooby',
        lang: result.lang,
        text: result.displayText,
        spokenText: result.spokenText,
        english,
        highlights: result.highlights,
        receipts: result.receipt ? [result.receipt] : undefined,
        confirmation: result.confirmation,
      },
    ]);
    pushHistory('assistant', result.displayText);
    const navigating = result.kind === 'navigate' && result.navigateTo;
    if (navigating) onNavigate(navigating, result.healthSubMode);
    voice.say(
      { text: result.spokenText, lang: result.lang, english, voice: selectedVoice, tone: 'warm' },
      {
        then: result.confirmation ? 'confirming' : hasMutation ? 'saved' : 'idle',
        resume: !(navigating && !handsFree),
        after: navigating && !handsFree ? onClose : undefined,
      }
    );
  }

  function handleLanguageChange(next: ScoobyLangPref) {
    setLangPref(next);
    try { localStorage.setItem('scooby.voice.language', next); } catch { /* Optional. */ }
    const english =
      next === 'ml'
        ? 'Malayalam selected.'
        : next === 'en'
          ? 'English selected.'
          : 'Auto language mode on.';
    voice.say(
      {
        text: next === 'ml' ? 'മലയാളത്തിലേക്ക് മാറി. പറയാം!' : english,
        lang: next === 'ml' ? 'ml' : 'en',
        english,
        tone: 'warm',
        voice: selectedVoice,
      },
      { resume: true }
    );
  }

  const inputLanguage = voice.locale === 'ml-IN' ? 'മലയാളം' : 'English';
  const statusHeadline =
    phase === 'starting'
      ? 'Starting microphone…'
      : phase === 'loading'
        ? 'Preparing device mic…'
        : phase === 'processing'
          ? langPref === 'ml'
            ? 'മലയാളം മനസ്സിലാക്കുന്നു…'
            : 'Understanding…'
          : isThinking || orbMode === 'thinking'
            ? langPref === 'ml'
              ? 'ചിന്തിക്കുന്നു…'
              : 'Thinking…'
            : orbMode === 'listening'
              ? phase === 'browser' && wakeWordMode
                ? 'Listening for “Hey Scooby”…'
                : micSource === 'hd' && langPref !== 'en'
                  ? langPref === 'ml'
                    ? 'കേൾക്കുന്നു… മലയാളത്തിൽ സംസാരിക്കൂ'
                    : 'Listening · Malayalam & English'
                  : voice.locale === 'ml-IN'
                    ? 'കേൾക്കുന്നു… സംസാരിക്കൂ'
                    : 'Listening… speak naturally'
              : orbMode === 'speaking'
                ? `${selectedVoice} is speaking…`
                : orbMode === 'confirming'
                  ? 'Waiting for your confirmation'
                  : orbMode === 'saved'
                    ? 'Updated!'
                    : !micSupported
                      ? 'Choose a voice input'
                      : 'Talk to Scooby';

  const micLabel =
    phase === 'listening'
      ? 'Finish'
      : phase === 'processing' || phase === 'loading'
        ? 'Cancel'
        : micActive
          ? 'Stop'
          : orbMode === 'speaking' || isThinking
            ? 'Interrupt'
            : micSupported
              ? 'Talk'
              : 'Mic options';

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
    if (panel !== next) voice.stop();
    setPanel(panel === next ? 'chat' : next);
  }

  function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    const q = typedInput.trim();
    if (!q) return;
    setTypedInput('');
    input.current?.blur();
    void processUtterance(q);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="scooby-overlay"
          data-scooby=""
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
                  <span>{selectedVoice} · English &amp; മലയാളം</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 sc-head-actions">
                <button
                  type="button"
                  className="sc-test"
                  onClick={() => voice.testVoice()}
                  disabled={!ttsSupported}
                >
                  <Volume2 size={15} /> Test voice
                </button>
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
                      aria-pressed={langPref === opt.key}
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
                  aria-pressed={langPref === opt.key}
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

            {/* Body: Split Jarvis Orb Stage (Left) + Conversation & Receipts (Right) */}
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
                  <p>
                    {interim
                      ? '“' + interim + '”'
                      : note ||
                        (!ttsSupported
                          ? 'This browser has no speech output.'
                          : !voiceEnabled
                            ? 'Replies muted. Tap the speaker to hear Scooby.'
                            : handsFree
                              ? `Continuous chat on · ${inputLanguage} · Say “stop listening” to pause.`
                              : `${voiceSource === 'human' ? 'Human voice' : 'Device voice'} · ${selectedVoice} · Tap Talk to start chatting.`)}
                  </p>
                </div>
                <div className="sc-voice-actions">
                  <button type="button" className="sc-talk" onClick={handleMic} data-active={micActive}>
                    {micActive ? <MicOff /> : <Mic />}
                    {micLabel}
                  </button>
                  {orbMode === 'speaking' || phase === 'listening' || isThinking ? (
                    <button type="button" onClick={voice.stop}>
                      <Square />
                      Stop
                    </button>
                  ) : showBackup && !micActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        voice.stop();
                        setPanel('chat');
                        input.current?.focus();
                      }}
                    >
                      <Keyboard />
                      Dictate
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!micSupported}
                      onClick={() => {
                        setPanel('chat');
                        voice.toggleHandsFree();
                      }}
                      aria-pressed={handsFree}
                    >
                      <AudioLines />
                      {handsFree ? 'Chatting' : 'Continuous'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePanel('voice')}
                    aria-expanded={panel === 'voice'}
                    aria-label="Voice settings"
                    className="sc-settings"
                  >
                    <SlidersHorizontal />
                  </button>
                </div>
                {showBackup && panel !== 'voice' && !micActive && (
                  <button type="button" className="sc-backup-link" onClick={() => togglePanel('voice')}>
                    Try the on-device mic <ArrowRight size={14} />
                  </button>
                )}
              </div>

              {/* Right: Live Bilingual Conversation & Multi-Section Receipts */}
              <div className="md:col-span-7 flex flex-col min-h-0">
                <div className="sc-menu">
                  <button onClick={() => void processUtterance('Give me a quick Jarvis briefing of my day')}>
                    <Orbit />
                    Brief me
                  </button>
                  <button onClick={() => void processUtterance('What are my top priorities right now?')}>
                    <ListChecks />
                    Priorities
                  </button>
                  <button onClick={() => void processUtterance('How are my bills and budget today?')}>
                    <CalendarDays />
                    Bills &amp; budget
                  </button>
                  <button aria-expanded={panel === 'apps'} onClick={() => togglePanel('apps')}>
                    <LayoutGrid />
                    Apps
                  </button>
                  <button aria-expanded={panel === 'examples'} onClick={() => togglePanel('examples')}>
                    <PencilLine />
                    Examples
                  </button>
                </div>

                {panel === 'voice' && (
                  <div className="sc-voice-options space-y-3">
                    <section className="sc-voice-picker" aria-label="Choose Scooby's human voice">
                      <h3>Choose Scooby’s human voice</h3>
                      <div className="sc-voice-grid">
                        {SCOOBY_HUMAN_VOICES.map((v) => {
                          const active = selectedVoice === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => voice.setSelectedVoice(v.id)}
                              className="sc-voice-card"
                            >
                              <span>{v.label}</span>
                              <small>{v.style}</small>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                    <div>
                      <button
                        type="button"
                        onClick={() => voice.setHdMicEnabled(!hdMicEnabled)}
                        aria-pressed={hdMicEnabled}
                      >
                        <Sparkles />
                        HD Malayalam mic · {hdMicEnabled ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWakeWordMode(!wakeWordMode)}
                        aria-pressed={wakeWordMode}
                      >
                        <AudioLines />
                        Hey Scooby · {wakeWordMode ? 'On' : 'Off'}
                      </button>
                    </div>
                    <div>
                      <button type="button" onClick={() => voice.testVoice()} disabled={!ttsSupported}>
                        <Volume2 />
                        Preview {selectedVoice}
                      </button>
                    </div>
                    <p>
                      HD Malayalam mic listens with AI transcription tuned for Kerala Malayalam, Manglish, and mixed English commands — so you can speak naturally without repeating yourself.
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setPanel('chat');
                          voice.listenOnDevice();
                        }}
                      >
                        <Mic />
                        Use device mic
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          voice.stop();
                          setPanel('chat');
                          input.current?.focus();
                        }}
                      >
                        <Keyboard />
                        Keyboard mic
                      </button>
                    </div>
                  </div>
                )}

                {(panel === 'apps' || panel === 'examples') && (
                  <div className="sc-options">
                    {panel === 'apps'
                      ? destinations.map((name) => (
                          <button key={name} onClick={() => void processUtterance('Open ' + name)}>
                            {name} ↗
                          </button>
                        ))
                      : (langPref === 'ml'
                          ? [...MALAYALAM_VOICE_PROMPTS, ...SCOOBY_VOICE_PROMPTS.slice(0, 4)]
                          : langPref === 'auto'
                            ? [...MALAYALAM_VOICE_PROMPTS.slice(0, 5), ...SCOOBY_VOICE_PROMPTS.slice(0, 5)]
                            : SCOOBY_VOICE_PROMPTS
                        ).map((p) => (
                          <button
                            key={p.text}
                            onClick={() => {
                              setTypedInput(p.text);
                              setPanel('chat');
                              input.current?.focus();
                            }}
                          >
                            {p.text}
                          </button>
                        ))}
                  </div>
                )}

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
                          <button
                            type="button"
                            className="sc-replay"
                            onClick={() =>
                              voice.say(
                                {
                                  text: m.spokenText || m.text,
                                  lang: m.lang,
                                  english: m.english,
                                  voice: selectedVoice,
                                  tone: m.voiceTone || 'warm',
                                },
                                { explicit: true, resume: handsFree }
                              )
                            }
                          >
                            <Volume2 size={15} /> Play reply
                          </button>
                        )}

                        {/* Multi-section action receipts */}
                        {m.receipts && m.receipts.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
                            {m.receipts.map((rcp, idx) => (
                              <div
                                key={rcp.id}
                                className="flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                    {m.undone
                                      ? m.lang === 'ml'
                                        ? 'തിരിച്ചാക്കി'
                                        : 'Undone'
                                      : m.lang === 'ml'
                                        ? rcp.areaLabelMl
                                        : rcp.areaLabel}
                                  </span>
                                  <span className="mx-1.5 text-slate-400">·</span>
                                  <span
                                    className={
                                      m.undone
                                        ? 'line-through text-slate-400'
                                        : 'text-slate-700 dark:text-slate-200'
                                    }
                                  >
                                    {m.lang === 'ml' ? rcp.summaryMl : rcp.summary}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {idx === 0 &&
                                    rcp.canUndo &&
                                    !m.undone &&
                                    undoStackRef.current.at(-1)?.msgId === m.id && (
                                      <button
                                        type="button"
                                        onClick={() => performUndo(m.id, m.lang)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400 font-semibold cursor-pointer"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        Undo
                                      </button>
                                    )}
                                  {rcp.navigateTo && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onNavigate(rcp.navigateTo!, rcp.healthSubMode);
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
                            ))}
                          </div>
                        )}

                        {/* Proactive Jarvis follow-up suggestion */}
                        {m.followUp && !m.confirmation && (
                          <button
                            type="button"
                            onClick={() => void processUtterance(m.followUp!)}
                            className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/70 text-xs font-medium text-sky-700 dark:text-sky-300 hover:border-sky-400 transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>{m.followUp}</span>
                          </button>
                        )}

                        {/* Confirmation gate */}
                        {m.confirmation && (
                          <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 space-y-2">
                            <div className="text-xs font-semibold">
                              {m.lang === 'ml'
                                ? m.confirmation.actionLabelMl
                                : m.confirmation.actionLabel}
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
                  {isThinking && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-start"
                    >
                      <div className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-xs text-slate-500 dark:text-slate-300 flex items-center gap-2">
                        <span className="inline-flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce" />
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:120ms]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:240ms]" />
                        </span>
                        <span>Scooby is thinking…</span>
                      </div>
                    </motion.div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* Optional Text Composer */}
                <form
                  onSubmit={handleSendText}
                  className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    ref={input}
                    value={typedInput}
                    onFocus={voice.stop}
                    enterKeyHint="send"
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder={
                      langPref === 'ml'
                        ? 'സ്കൂബിയോട് എന്ത് വേണമെങ്കിലും ചോദിക്കൂ…'
                        : 'Talk or type naturally — Scooby updates every section…'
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
