import { views, PrefContext } from './ViewChoices';
import { Sliders, Search as FindIcon } from 'lucide-react';
import './TodayPolish.css';
import React, { useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import {
  BookMarked,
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
  Menu,
  Moon,
  Plus,
  Settings,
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
import './HomeSettings.css';
import { DASHBOARD_TOGGLES, CalmTodayView } from './CalmTodayView';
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
import { ScoobyAssistantOverlay } from './ScoobyAssistantOverlay';
import { prepareScoobyVoice } from '../../lib/scoobySpeech';
import { ScoobyMiniOrb } from './ScoobyOrb';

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
  { key: 'health', label: 'Health', icon: HeartPulse },
  { key: 'money', label: 'Money', icon: Wallet },
  { key: 'plans', label: 'Plans', icon: Compass },
  { key: 'family', label: 'Family', icon: Users },
  { key: 'reading', label: 'Reading', icon: BookOpen },
  { key: 'journal', label: 'Journal', icon: Feather },
  { key: 'docs', label: 'Docs', icon: FileText },
  { key: 'home', label: 'Home & Car', icon: Wrench },
  { key: 'notes', label: 'Notes', icon: BookMarked },
];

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
  const [activeTab, setActiveTab] = useState<CalmTabKey>(() => location.hash === '#journal' ? 'journal' : location.hash === '#plans' ? 'plans' : location.hash === '#notes' ? 'notes' : location.hash === '#home' ? 'home' : location.hash === '#docs' ? 'docs' : location.hash === '#reading' ? 'reading' : location.hash === '#family' ? 'family' : location.hash === '#money' ? 'money' : 'today');
  const [healthMode, setHealthMode] = useState<'wellness' | 'lifecare'>('wellness');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const [scoobyOpen, setScoobyOpen] = useState(false);
  const openScooby = () => {
    // Unlock speech on the opening tap, before the phone needs the mic.
    prepareScoobyVoice();
    setScoobyOpen(true);
  };
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const enabled=(key:string)=>Reflect.get(calm.dashboardSections||{},key)!==false;
  const visible=(item:{key:string})=>item.key==='today'||enabled('nav-'+item.key);
  const [query,searchPrefs]=useState('');
  const labels:Record<string,string>={diary:'LifeCare tabs',logs:'LifeCare quick logs',tools:'LifeCare tools',shelf:'Reading shelf',ideas:'Home ideas',dose:'Medicine',urine:'Cath / Urine',want:'Want to read',lists:'Family lists',layout:'Docs layout',orbit:'Smart Day Orbit',lifecare:'My Condition · LifeCare','3d':'Grid',vehicle:'Car & Garage'};
  const titleOf=(k:string)=>labels[k]||k[0].toUpperCase()+k.slice(1);
  const sections=Object.keys(views).sort((a,b)=>Number(!NAV_ITEMS.some(t=>t.key===a))-Number(!NAV_ITEMS.some(t=>t.key===b))).filter(k=>[titleOf(k),k==='health'?'water gym steps sleep plate':k==='plans'?'next milestone':k==='orbit'?'voice briefing':'',...views[k].map(titleOf)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function switchRow(key:string,label:string){
    return <button key={key} role="switch" aria-checked={enabled(key)} onClick={()=>{
      const group=key.split('/')[0];
      if(views[group] && enabled(key)&&views[group].filter(k=>enabled(group+'/'+k)).length===1)return toast('Keep one view available');
      if(key==='nav-'+activeTab)navigate('today');
      onUpdateCalm(c=>({...c,dashboardSections:{...c.dashboardSections!,[key]:!enabled(key)}}));
    }}>{label}<i/></button>
  }
  const activeLabel = NAV_ITEMS.find((i) => i.key === activeTab)?.label || 'Today';

  return (
    <div
      className="polished-shell min-h-screen"
      style={{ backgroundColor: 'var(--calm-canvas)', color: 'var(--text)' }}
    >
      {/* Razor-thin top scroll progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 origin-left z-50 pointer-events-none"
      />
      {/* ===== Desktop Slim Left Sidebar ===== */}
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-[68px] z-40 flex-col items-center justify-between py-3 bg-white/95 dark:bg-slate-900/95 border-r border-slate-200/80 dark:border-slate-800 backdrop-blur-md">
        <div className="flex flex-col items-center gap-2 w-full min-h-0 flex-1 overflow-y-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-10 h-10 shrink-0 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/25 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer mb-1"
            title="Quick add"
            aria-label="Quick add"
          >
            <Plus className="w-5 h-5" strokeWidth={2.5} />
          </button>

          <nav className="flex flex-col items-center gap-1 w-full px-2">
            {NAV_ITEMS.filter(visible).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.key)}
                  className={`group relative w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  aria-current={isActive ? "page" : undefined} title={item.label}
                  aria-label={item.label}
                >
                  {isActive && (
                    <motion.span
                      layoutId="calmActiveNav"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-2xl bg-blue-50 dark:bg-blue-950/70 shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 w-[19px] h-[19px]" />
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all absolute left-14 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-1.5 shrink-0 pt-2 w-full border-t border-slate-200/70 dark:border-slate-800/80">
          <button
            type="button"
            onClick={onToggleTheme}
            className="group relative w-10 h-10 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
            aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all absolute left-14 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg">
              {isDark ? 'Light mode' : 'Dark mode'}
            </span>
          </button>
          <button
            type="button"
            onClick={user ? onSignOut : onSignIn}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title={user ? `Synced (${user.email})` : 'Sign in to sync'}
          >
            {user ? (
              <Cloud className={`w-4 h-4 ${cloudSyncing ? 'text-blue-500 animate-pulse' : 'text-emerald-500'}`} />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
            onClick={openSettings}
            className="group relative w-10 h-10 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title="Settings & Sync"
            aria-label="Settings & Sync"
          >
            <Settings className="w-[18px] h-[18px]" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all absolute left-14 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg">
              Settings
            </span>
          </button>
          <button
            type="button"
            onClick={user ? openSettings : onSignIn}
            className={`group relative w-10 h-10 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
              user
                ? 'text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60'
                : 'text-sky-600 dark:text-sky-400 bg-sky-50/80 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60'
            }`}
            title={user ? `${syncLabel} · Manage sync` : syncLabel}
            aria-label={user ? `${syncLabel} · Manage sync` : syncLabel}
          >
            {user ? (
              <Cloud className={`w-[18px] h-[18px] ${cloudSyncing ? 'animate-pulse' : ''}`} />
            ) : (
              <LogIn className="w-[18px] h-[18px]" />
            )}
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all absolute left-14 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg">
              {syncLabel}
            </span>
          </button>
        </div>
      </aside>

      {/* ===== Mobile Compact Top App Bar (< md) ===== */}
      <header className="md:hidden sticky top-0 z-30 w-full max-w-full overflow-x-clip pt-[env(safe-area-inset-top,0px)] px-3 flex items-center justify-between gap-2 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0 flex-1 py-2">
          <button
            type="button"
            onClick={() => navigate('today')}
            className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0"
            aria-label="Home"
          >
            <Home className="w-4 h-4" />
          </button>
          <span className="font-serif-editorial text-lg font-medium truncate text-slate-900 dark:text-white min-w-0">
            {activeLabel}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0 py-2">
          <button
            type="button"
            onClick={openScooby}
            className="h-9 px-2.5 rounded-full bg-gradient-to-r from-sky-600 to-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0"
            aria-label="Open SCOOBY voice assistant"
          >
            <ScoobyMiniOrb active={scoobyOpen} />
            <span>SCOOBY</span>
          </button>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0"
            aria-label="Quick add"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ===== Main Content Area ===== */}

      <main className="w-full max-w-full overflow-x-clip md:pl-[68px] pb-[calc(88px+env(safe-area-inset-bottom,0px))] md:pb-24">
       <div className="max-w-6xl mx-auto px-4 sm:px-7 lg:px-10 pt-5 sm:pt-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12, scale: 0.994 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.996 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'today' && (
                <CalmTodayView
                  calm={calm}
                  onUpdateCalm={onUpdateCalm}
                  onNavigateTab={navigate}
                  onAddWaterGlass={onAddWaterGlass}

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
                <CalmLibraryView lifecare={lifecare} patch={onPatchLifeCare} calm={calm} onUpdateCalm={onUpdateCalm} toast={toast} />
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
      </main></PrefContext.Provider>

      {/* ===== Floating Bottom-Right SCOOBY, Assistant, Notes & 3D World Buttons (Desktop) ===== */}
      <div className="hidden md:flex fixed bottom-5 right-5 z-30 items-center gap-2">
        <button
          type="button"
          onClick={openScooby}
          aria-label="Open SCOOBY voice assistant"
          title="SCOOBY Voice (Alt+S)"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-500 hover:brightness-105 text-white shadow-lg shadow-sky-600/30 text-xs font-semibold transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
        >
          <ScoobyMiniOrb active={scoobyOpen} />
          SCOOBY
        </button>
        <button
          type="button"
          onClick={() => setNotesOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <StickyNote className="w-4 h-4 text-blue-600" />
          Notes
        </button>
      </div>

      {/* ===== Mobile Fixed Bottom Tab Bar (< md) ===== */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full box-border bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {([
          { key: 'today', label: 'Today', icon: Home },
          { key: 'calendar', label: 'Calendar', icon: Calendar },
          { key: 'health', label: 'Health', icon: HeartPulse },
          { key: 'money', label: 'Money', icon: Wallet },
        ] as const).filter(visible).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.key)}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-w-0 w-full h-[50px] rounded-2xl transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10.5px] leading-none font-semibold truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={mobileMoreOpen}
          aria-current={moreActive ? "page" : undefined}
          onClick={() => setMobileMoreOpen(true)}

          className={`flex flex-col items-center justify-center gap-0.5 h-12 rounded-xl transition-colors ${
            ['plans', 'family', 'reading', 'journal', 'docs', 'home', 'notes'].includes(activeTab)
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-semibold">More</span>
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
          className="fixed inset-0 z-[60] md:hidden bg-black/45 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}

            className="life-more w-full max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-white dark:bg-slate-900 p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-4 shadow-2xl"
            role="dialog"
            aria-label="More sections"
           onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Explore your space</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Jump straight to any section</p>
              </div>
              <button type="button" onClick={() => setMobileMoreOpen(false)} aria-label="Close More" className="rounded-full px-3 py-2 text-sm text-slate-600 dark:text-slate-300">Close</button>
            </div>
            <div className="grid grid-cols-4 gap-2" aria-label="Main sections">
              {([
                { key: 'today', label: 'Today', icon: Home },
                { key: 'calendar', label: 'Calendar', icon: Calendar },
                { key: 'health', label: 'Health', icon: HeartPulse },
                { key: 'money', label: 'Money', icon: Wallet },
              ] as const).filter(visible).map((it) => {
                const Icon = it.icon;
                return <button key={it.key} type="button" onClick={() => navigate(it.key)} aria-current={activeTab === it.key ? 'page' : undefined} className="flex flex-col items-center gap-1 rounded-2xl bg-slate-50 dark:bg-slate-800 p-2.5 text-xs font-semibold text-slate-700 dark:text-slate-100"><Icon className="h-5 w-5 text-blue-600" />{it.label}</button>;
              })}
            </div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">More sections</h3>
            <div className="grid grid-cols-4 gap-3">
              {([
                { key: 'plans', label: 'Plans', icon: Compass, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-300' },
                { key: 'family', label: 'Family', icon: Users, color: 'text-pink-600 bg-pink-50 dark:bg-pink-950/50 dark:text-pink-300' },
                { key: 'reading', label: 'Reading', icon: BookOpen, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-300' },
                { key: 'journal', label: 'Journal', icon: Feather, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300' },
                { key: 'docs', label: 'Docs', icon: FileText, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-300' },
                { key: 'home', label: 'Home & Car', icon: Wrench, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300' },
                { key: 'notes', label: 'Notes', icon: BookMarked, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300' },
              ] as const).filter(visible).map((it) => {
                const Icon = it.icon;
                return (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => navigate(it.key)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800"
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
                  openScooby();
                }}
                aria-label="Open SCOOBY voice assistant"
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-white bg-gradient-to-br from-sky-600 to-teal-500">
                  <ScoobyMiniOrb active={scoobyOpen} />
                </span>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">SCOOBY</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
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
            className="studio w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto" onClick={e=>e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">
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

            <section className="studio-sky"><Sliders/><h2>Make it yours</h2><p>Choose your tabs. Your records stay saved.</p></section>
            <label className="studio-find"><FindIcon size={18}/><input placeholder="Find a section or tab" value={query} onChange={e=>searchPrefs(e.target.value)}/></label>
            <div className="prefs studio-list">
            {!sections.length&&<p>No matching tabs. Try “Goals”.</p>}
            {sections.map(k=>{
              const item=NAV_ITEMS.find(t=>t.key===k);
              const Icon=item?.icon||Sliders;
              const total=views[k].filter(v=>enabled(k+'/'+v)).length;
              return <details key={k+query} open={query.trim()?true:undefined}>
                <summary><Icon size={19}/>{item?.label||titleOf(k)}<small>{total} / {views[k].length}</small></summary>
                {item&&switchRow('nav-'+k,'Show in navigation')}
                {views[k].map(v=>switchRow(k+'/'+v,titleOf(v)))}
                {k==='plans'&&switchRow('planNext','Next milestone')}
                {k==='orbit'&&switchRow('orbitVoice','Voice briefing')}
                {k==='health'&&['water','gym','steps','sleep','plate'].map(v=>switchRow('well-'+v,'Wellness · '+titleOf(v)))}
                <button onClick={()=>onUpdateCalm(c=>({...c,dashboardSections:{...c.dashboardSections!,...Object.fromEntries(views[k].map(v=>[k+'/'+v,true]))}}))}>Show all tabs</button>
              </details>
            })}</div>
            <details className="prefs">
              <summary>Today · Appearance & shortcuts</summary>
              <p>Hide shortcuts without deleting records. Today stays available.</p>
              {switchRow('autoSky','Automatic sky · 6 am to 6 pm daylight')}
              {!enabled('autoSky') && switchRow('daySky','Daylight instead of night')}
              {switchRow('motion','Landscape animation')}
              <details><summary>Home sections</summary>
              {DASHBOARD_TOGGLES.map(t=>switchRow(t.key,t.label))}
              {Object.entries({headline:'Priority summary',scores:'Status counters',steps:'Activity',readingTile:'Reading',tripTile:'Trips',timer:'Focus timer',attention:'Needs attention',habits:'Habits',mood:'Mood',week:'Weekly focus'}).map(([key,label])=>switchRow(key,label))}
              </details>
              <details><summary>Navigation shortcuts</summary>
              {NAV_ITEMS.slice(1).map(t=>switchRow('nav-'+t.key,t.label))}
              </details>
              <button onClick={()=>onUpdateCalm(c=>({...c,dashboardSections:undefined}))}>Show all & restore automatic sky</button>
            </details>
            <h3 className="font-bold">Profile & daily targets</h3><div className="space-y-3">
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
      {/* ===== Free Bilingual Jarvis Voice Assistant (SCOOBY) ===== */}
      <ScoobyAssistantOverlay
        open={scoobyOpen}
        onClose={() => setScoobyOpen(false)}
        calm={calm}
        lifecare={lifecare}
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
