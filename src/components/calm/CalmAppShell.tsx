import React, { useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring, useReducedMotion } from 'motion/react';
import {
  AudioLines,
  BookMarked,
  Box,
  BookOpen,
  Calendar,
  CheckSquare,
  Cloud,
  Compass,
  Download,
  Droplets,
  Feather,
  FileText,
  Flag,
  HeartPulse,
  Home,
  LogIn,
  LogOut,
  LayoutGrid,
  Moon,
  Plus,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CalmLifeState, CalmTabKey } from '../../lib/calmLifeTypes';
import type { LifeCareStore } from '../../lib/types';
import type { EntryKind } from '../EntryForms';
import { CalmTodayView } from './CalmTodayView';
import { CalmCalendarView } from './CalmCalendarView';
import { CalmPlansView } from './CalmPlansView';
import { CalmHealthView } from './CalmHealthView';
import { CalmMoneyView } from './CalmMoneyView';
import { CalmFamilyView } from './CalmFamilyView';
import { CalmLibraryView } from './CalmLibraryView';
import { CalmJournalView } from './CalmJournalView';
import { CalmWorld3D } from './CalmWorld3D';
import { CalmDocsView } from './CalmDocsView';
import { CalmHomeVehicleView } from './CalmHomeVehicleView';
import { CalmNotesVaultView } from './CalmNotesVaultView';
import { CalmAssistantDrawer } from './CalmAssistantDrawer';
import { ScoobyAssistantOverlay } from './ScoobyAssistantOverlay';
import './LifeNavigation.css';

interface Props {
  calm: CalmLifeState;
  lifecare: LifeCareStore;
  selectedDate: string;
  user: User | null;
  cloudSyncing: boolean;
  lastSyncedAt: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleTheme: () => void;
  isDark: boolean;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  onRestoreCalm: (snapshot: CalmLifeState) => void;
  onPatchLifeCare: (updater: (prev: LifeCareStore) => LifeCareStore) => void;
  onRestoreLifeCare: (snapshot: LifeCareStore) => void;
  onAddWaterGlass: () => void;
  onUndoWaterGlass: () => void;
  onOpenEntry: (kind: EntryKind) => void;
  onExportBackup: () => void;
  lifeCareContent: React.ReactNode;
  toast: (msg: string) => void;
}

const NAV_ITEMS: Array<{ key: CalmTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'today', label: 'Today', icon: Home },
  { key: 'calendar', label: 'Calendar', icon: Calendar },
  { key: 'plans', label: 'Plans', icon: Compass },
  { key: 'health', label: 'Health', icon: HeartPulse },
  { key: 'money', label: 'Money', icon: Wallet },
  { key: 'family', label: 'Family', icon: Users },
  { key: 'reading', label: 'Reading', icon: BookOpen },
  { key: 'journal', label: 'Journal', icon: Feather },
  { key: 'docs', label: 'Docs', icon: FileText },
  { key: 'home', label: 'Home & Car', icon: Wrench },
  { key: 'notes', label: 'Notes', icon: BookMarked },
];

const MOBILE_TABS: CalmTabKey[] = ['today', 'calendar', 'health', 'money'];
const TODAY_LABEL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function LifeBrand({ onHome }: { onHome: () => void }) {
  return (
    <button className="life-brand" type="button" aria-label="LifeOS home" title="LifeOS home" onClick={onHome}>
      <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
        <rect x="1" y="1" width="38" height="38" rx="12" fill="#096f68" />
        <circle cx="26" cy="13" r="5.3" fill="#ffdb8c" />
        <path d="M5 26 15.8 11.6Q17 10 18.2 11.6L31 29H8Z" fill="#a0e5d8" />
        <path d="M6 28 15 18.5Q16 17.5 17 18.5L21 23 26 18Q27.2 17 28.5 18.6L35 27Q34 33 28 34H12Q7 33 6 28Z" fill="#49b7a7" />
        <path d="M5 26Q11.5 22.5 20 27Q28.5 31.5 35 25Q34 31 29 33C22 36 20 26.5 5 28Z" fill="#f6fffa" />
      </svg>
      <span>LifeOS</span>
    </button>
  );
}

function TodayDate() {
  const [date, setDate] = useState(() => new Date());
  React.useEffect(() => {
    const nextDay = new Date(date);
    nextDay.setHours(24, 0, 0, 0);
    const id = window.setTimeout(() => setDate(new Date()), Math.max(0, nextDay.getTime() - Date.now()));
    return () => window.clearTimeout(id);
  }, [date]);
  return <time>{TODAY_LABEL.format(date)}</time>;
}

export function CalmAppShell({
  calm,
  lifecare,
  selectedDate,
  user,
  cloudSyncing,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onToggleTheme,
  isDark,
  onUpdateCalm,
  onRestoreCalm,
  onPatchLifeCare,
  onRestoreLifeCare,
  onAddWaterGlass,
  onUndoWaterGlass,
  onOpenEntry,
  onExportBackup,
  lifeCareContent,
  toast,
}: Props) {
  const [activeTab, setActiveTab] = useState<CalmTabKey>('today');
  const [healthMode, setHealthMode] = useState<'wellness' | 'lifecare'>('wellness');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [scoobyOpen, setScoobyOpen] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMoreOpen(false);
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setScoobyOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (tab: CalmTabKey, subHealth?: 'wellness' | 'lifecare') => {
    setActiveTab(tab);
    if (tab === 'health' && subHealth) {
      setHealthMode(subHealth);
    }
    setMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    onUpdateCalm((c) => ({
      ...c,
      tasks: [
        {
          id: `t-${Date.now()}`,
          title,
          category: 'Life',
          durationLabel: '25m',
          topThree: false,
          done: false,
          dueDate: selectedDate,
        },
        ...c.tasks,
      ],
    }));
    setQuickTaskTitle('');
    setQuickAddOpen(false);
    toast('Task added to today');
  };

  const activeLabel = NAV_ITEMS.find((i) => i.key === activeTab)?.label || 'Today';

  const goHome = () => navigate('today');
  const openSettings = () => setSettingsOpen(true);
  const syncLabel = !user ? 'Sign in to sync' : cloudSyncing ? 'Syncing…' : lastSyncedAt ? 'Synced' : 'Signed in';
  const moreActive = !MOBILE_TABS.includes(activeTab);
  const themeLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <div className="life-shell">
      <motion.div aria-hidden="true" style={{ scaleX: reducedMotion ? scrollYProgress : scaleX }} className="life-scroll-progress" />
      <aside className="life-rail">
        <LifeBrand onHome={goHome} />
        <nav aria-label="Main" className="life-rail-nav">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <React.Fragment key={key}>
              {key === 'family' && <div className="life-nav-divider"><span>Personal</span></div>}
              <button
                className="life-nav-link"
                type="button"
                onClick={() => navigate(key)}
                title={label}
                aria-label={label}
                aria-current={activeTab === key ? 'page' : undefined}
              >
                {activeTab === key && (
                  <motion.span
                    className="life-nav-highlight"
                    layoutId="calmActiveNav"
                    transition={{ type: 'spring', stiffness: 490, damping: 38 }}
                  />
                )}
                <Icon className="life-nav-symbol" />
                <span className="life-nav-label">{label}</span>
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="life-rail-footer">
          <button type="button" className="life-nav-link" onClick={openSettings} title="Settings" aria-label="Settings">
            <Settings className="life-nav-symbol" />
            <span className="life-nav-label">Settings</span>
          </button>
          <button
            type="button"
            className="life-nav-link life-sync-link"
            onClick={user ? openSettings : onSignIn}
            title={user ? syncLabel + ' · Manage sync' : syncLabel}
            aria-label={user ? syncLabel + ' · Manage sync' : syncLabel}
          >
            {user ? <Cloud className={cloudSyncing ? 'life-nav-symbol animate-pulse' : 'life-nav-symbol'} /> : <LogIn className="life-nav-symbol" />}
            <span className="life-nav-label">{syncLabel}</span>
          </button>
        </div>
      </aside>

      <main className="life-main">
        <header className="life-toolbar">
          <div className="life-toolbar-inner">
            <LifeBrand onHome={goHome} />
            <div className="life-page-label">
              <strong>{activeLabel}</strong>
              <TodayDate />
            </div>
            <div className="life-actions">
              <button type="button" className="life-tool life-desktop-tool" onClick={() => setNotesOpen(true)} aria-label="Scratchpad" title="Scratchpad">
                <StickyNote />
              </button>
              <button type="button" className="life-tool life-desktop-tool" onClick={() => setWorldOpen(true)} aria-label="3D World" title="3D World">
                <Box />
              </button>
              <button type="button" className="life-tool life-desktop-tool" onClick={() => setAssistantOpen(true)} aria-label="Assistant" title="Assistant">
                <Sparkles />
              </button>
              <button type="button" className="life-tool" onClick={onToggleTheme} aria-label={themeLabel} title={themeLabel}>
                {isDark ? <Sun /> : <Moon />}
              </button>
              <button type="button" className="life-tool life-mobile-tool" onClick={openSettings} title="Settings" aria-label="Settings">
                <Settings />
              </button>
              <button
                type="button"
                onClick={() => setScoobyOpen(true)}
                className="life-tool life-voice"
                aria-label="Open SCOOBY voice assistant"
                title="SCOOBY Voice (Alt+S)"
              >
                <AudioLines />
              </button>
              <button type="button" className="life-tool life-quick" onClick={() => setQuickAddOpen(true)} aria-label="Quick add" title="Quick add">
                <Plus />
                <span>Quick add</span>
              </button>
            </div>
          </div>
        </header>
        <div className="life-content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.09 } }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'today' && (
                <CalmTodayView
                  calm={calm}
                  onUpdateCalm={onUpdateCalm}
                  onNavigateTab={navigate}
                  onAddWaterGlass={onAddWaterGlass}
                  onOpen3DWorld={() => setWorldOpen(true)}
                  toast={toast}
                />
              )}
              {activeTab === 'calendar' && (
                <CalmCalendarView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'plans' && (
                <CalmPlansView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'health' && (
                <CalmHealthView
                  calm={calm}
                  lifecare={lifecare}
                  selectedDate={selectedDate}
                  mode={healthMode}
                  onModeChange={setHealthMode}
                  onUpdateCalm={onUpdateCalm}
                  onAddWaterGlass={onAddWaterGlass}
                  onUndoWaterGlass={onUndoWaterGlass}
                  onOpenEntry={onOpenEntry}
                  lifeCareContent={lifeCareContent}
                  toast={toast}
                />
              )}
              {activeTab === 'money' && (
                <CalmMoneyView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'family' && (
                <CalmFamilyView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'reading' && (
                <CalmLibraryView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'journal' && (
                <CalmJournalView calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
              )}
              {activeTab === 'docs' && (
                <CalmDocsView calm={calm} onChange={onUpdateCalm} />
              )}
              {activeTab === 'home' && (
                <CalmHomeVehicleView calm={calm} onChange={onUpdateCalm} />
              )}
              {activeTab === 'notes' && (
                <CalmNotesVaultView calm={calm} onChange={onUpdateCalm} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <nav className="life-tabs" aria-label="Mobile navigation">
        {NAV_ITEMS.filter(({ key }) => MOBILE_TABS.includes(key)).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-current={activeTab === key ? 'page' : undefined}
            onClick={() => navigate(key)}
          >
            {activeTab === key && <motion.span layoutId="lifeActiveTab" className="life-nav-highlight" transition={{ type: 'spring', stiffness: 510, damping: 39 }} />}
            <Icon className="life-nav-symbol" />
            <span className="life-nav-label">{label}</span>
          </button>
        ))}
        <button
          type="button"
          aria-expanded={mobileMoreOpen}
          aria-current={moreActive ? 'page' : undefined}
          onClick={() => setMobileMoreOpen(true)}
        >
          {moreActive && <motion.span layoutId="lifeActiveTab" className="life-nav-highlight" transition={{ type: 'spring', stiffness: 510, damping: 39 }} />}
          <LayoutGrid className="life-nav-symbol" />
          <span className="life-nav-label">More</span>
        </button>
      </nav>

      {/* ===== Mobile More Bottom Sheet ===== */}
      <AnimatePresence>
      {mobileMoreOpen && (
        <motion.div
          key="mobile-more-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 md:hidden bg-black/40 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="life-more w-full rounded-t-3xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
            role="dialog"
            aria-label="More sections"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">More</h2>
              <button type="button" className="life-tool" aria-label="Close menu" onClick={() => setMobileMoreOpen(false)}><X /></button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {([
                { key: 'plans', label: 'Plans', icon: Compass, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300' },
                { key: 'family', label: 'Family', icon: Users, color: 'text-pink-600 bg-pink-50 dark:bg-pink-950/50 dark:text-pink-300' },
                { key: 'reading', label: 'Reading', icon: BookOpen, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-300' },
                { key: 'journal', label: 'Journal', icon: Feather, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300' },
                { key: 'docs', label: 'Docs', icon: FileText, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-300' },
                { key: 'home', label: 'Home & Car', icon: Wrench, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300' },
                { key: 'notes', label: 'Notes', icon: BookMarked, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300' },
              ] as const).map((it) => {
                const Icon = it.icon;
                return (
                  <button
                    key={it.key}
                    type="button"
                    aria-current={activeTab === it.key ? 'page' : undefined}
                    onClick={() => navigate(it.key)}
                    className="flex flex-col items-center gap-1.5 py-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${it.color}`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{it.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setAssistantOpen(true);
                }}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-white bg-gradient-to-br from-blue-600 to-indigo-600">
                  <Sparkles className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Assistant</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => navigate('health', 'lifecare')}
                className="py-3 rounded-2xl bg-teal-600 text-white text-[11px] font-semibold"
              >
                LifeCare
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setWorldOpen(true);
                }}
                className="py-3 rounded-2xl bg-indigo-600 text-white text-[11px] font-semibold"
              >
                3D World
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setNotesOpen(true);
                }}
                className="py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[11px] font-semibold"
              >
                Scratchpad
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setSettingsOpen(true);
              }}
              className="w-full py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Settings &amp; Sync
            </button>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ===== Quick Add Modal (+) ===== */}
      <AnimatePresence>
      {quickAddOpen && (
        <motion.div
          key="quick-add-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setQuickAddOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                Quick add
              </h3>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickAddTask} className="flex gap-2 mb-4">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Add a task for today..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Jump &amp; log
            </div>
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  onAddWaterGlass();
                  setQuickAddOpen(false);
                }}
                className="py-2.5 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-sky-900 dark:text-sky-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Droplets className="w-4 h-4 text-sky-500" /> +1 Glass water
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  navigate('calendar');
                }}
                className="py-2.5 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-900 dark:text-blue-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-blue-500" /> Add event
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  navigate('money');
                }}
                className="py-2.5 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Wallet className="w-4 h-4 text-amber-500" /> Log expense
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  navigate('journal');
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Feather className="w-4 h-4 text-emerald-500" /> Write journal
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  navigate('plans');
                }}
                className="py-2.5 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Flag className="w-4 h-4 text-indigo-500" /> New goal
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  navigate('today');
                }}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-slate-500" /> Today&apos;s list
              </button>
            </div>

            <div className="text-[10px] font-bold uppercase tracking-wider text-teal-600 mb-2">
              Health (LifeCare)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { k: 'urine', l: 'Cath / Urine' },
                { k: 'water', l: 'Fluid Intake' },
                { k: 'leak', l: 'Leak Event' },
                { k: 'bowel', l: 'Bowel Log' },
                { k: 'dose', l: 'Medicine Dose' },
                { k: 'checkin', l: 'Symptom Check-in' },
              ] as const).map((item) => (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => {
                    setQuickAddOpen(false);
                    onOpenEntry(item.k as EntryKind);
                  }}
                  className="py-2 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-900 dark:text-teal-200 text-xs font-semibold text-left cursor-pointer"
                >
                  + {item.l}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ===== Native Settings Modal ===== */}
      <AnimatePresence>
      {settingsOpen && (
        <motion.div
          key="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                Settings
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-500">Display name</span>
                <input
                  type="text"
                  value={calm.profileName}
                  onChange={(e) => onUpdateCalm((c) => ({ ...c, profileName: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-500">Daily budget ($)</span>
                  <input
                    type="number"
                    min={1}
                    value={calm.dailyBudget}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, dailyBudget: Math.max(1, Number(e.target.value) || 0) }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-500">Monthly budget ($)</span>
                  <input
                    type="number"
                    min={1}
                    value={calm.monthlyBudget}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, monthlyBudget: Math.max(1, Number(e.target.value) || 0) }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-500">Water goal (glasses)</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={calm.waterGoalGlasses}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, waterGoalGlasses: Math.max(1, Math.min(20, Number(e.target.value) || 8)) }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-500">Steps goal</span>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={calm.stepsGoal}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, stepsGoal: Math.max(1000, Number(e.target.value) || 8000) }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono-num"
                  />
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Appearance</div>
                <div className="text-xs text-slate-500">{isDark ? 'Dark mode' : 'Daylight mode'}</div>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="px-3.5 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                Switch
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Cloud sync</div>
                  <div className="text-xs text-slate-500">
                    {user
                      ? `${user.email}${lastSyncedAt ? ` · synced ${lastSyncedAt}` : ''}`
                      : 'Local only — sign in to sync across devices'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={user ? onSignOut : onSignIn}
                  className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {user ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                  {user ? 'Sign out' : 'Sign in'}
                </button>
              </div>
              <button
                type="button"
                onClick={onExportBackup}
                className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export JSON backup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ===== Notes Scratchpad Drawer ===== */}
      <AnimatePresence>
      {notesOpen && (
        <motion.div
          key="notes-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex justify-end"
          onClick={() => setNotesOpen(false)}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="w-full max-w-sm bg-white dark:bg-slate-900 h-full p-5 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <StickyNote className="w-5 h-5 text-blue-600" />
                Scratchpad
              </h3>
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-3">Quick thoughts — auto-saved to your device and cloud sync.</p>
            <textarea
              value={calm.scratchpad}
              onChange={(e) => onUpdateCalm((c) => ({ ...c, scratchpad: e.target.value }))}
              className="flex-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
              placeholder="Write anything..."
            />
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ===== Full-bleed Three.js 3D Calm World ===== */}
      <AnimatePresence>
        {worldOpen && (
          <motion.div
            key="world-3d"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50"
          >
            <CalmWorld3D calm={calm} onClose={() => setWorldOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* ===== Free Local Personal Assistant Drawer ===== */}
      <CalmAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        calm={calm}
        lifecare={lifecare}
        todayIso={selectedDate}
        onNavigate={(tab) => navigate(tab)}
      />
      {/* ===== Free Bilingual Jarvis Voice Assistant (SCOOBY) ===== */}
      <ScoobyAssistantOverlay
        open={scoobyOpen}
        onClose={() => setScoobyOpen(false)}
        calm={calm}
        lifecare={lifecare}
        todayIso={selectedDate}
        onUpdateCalm={onUpdateCalm}
        onRestoreCalm={onRestoreCalm}
        onPatchLifeCare={onPatchLifeCare}
        onRestoreLifeCare={onRestoreLifeCare}
        onNavigate={(tab, sub) => navigate(tab, sub)}
        toast={toast}
      />
    </div>
  );
}
