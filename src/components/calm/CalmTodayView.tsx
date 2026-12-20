import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Pause,
  Phone,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Timer,
  Volume2,
  Wallet,
  Wind,
} from 'lucide-react';
import type { CalmDayBlock, CalmLifeState, CalmTabKey, DashboardSectionKey, MoodLevel } from '../../lib/calmLifeTypes';
import { computeDashboardCompletion } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, ConfettiBurst, ProgressRing, formatHourLabel } from './CalmPrimitives';

const DASHBOARD_TOGGLES: Array<{ key: DashboardSectionKey; label: string }> = [
  { key: 'schedule', label: "Today's schedule" },
  { key: 'tasks', label: 'Pending tasks' },
  { key: 'healthReminders', label: 'Health reminders' },
  { key: 'medReminders', label: 'Medication reminders' },
  { key: 'cathReminders', label: 'Catheterisation reminders' },
  { key: 'bowelReminders', label: 'Bowel routine reminders' },
  { key: 'waterStatus', label: 'Water-intake status' },
  { key: 'upcomingBills', label: 'Upcoming bills' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'familyEvents', label: 'Family events' },
  { key: 'learningGoals', label: 'Learning goals' },
  { key: 'quickNotes', label: 'Quick notes' },
  { key: 'emergencyContacts', label: 'Emergency contacts' },
  { key: 'completionPct', label: 'Daily completion %' },
];

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  onNavigateTab: (tab: CalmTabKey, subHealth?: 'wellness' | 'lifecare') => void;
  onAddWaterGlass: () => void;
  onOpen3DWorld?: () => void;
  toast: (msg: string) => void;
}

const MOOD_META: Array<{ level: MoodLevel; label: string; color: string }> = [
  { level: 1, label: 'Rough', color: '#ef4444' },
  { level: 2, label: 'Low', color: '#f97316' },
  { level: 3, label: 'Okay', color: '#eab308' },
  { level: 4, label: 'Good', color: '#10b981' },
  { level: 5, label: 'Great', color: '#3b82f6' },
];

export function CalmTodayView({
  calm,
  onUpdateCalm,
  onNavigateTab,
  onAddWaterGlass,
  onOpen3DWorld,
  toast,
}: Props) {
  const [activeBlockId, setActiveBlockId] = useState<string>(calm.dayBlocks[0]?.id ?? '');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [focusMode, setFocusMode] = useState<25 | 50>(25);
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [doneAttention, setDoneAttention] = useState<Record<string, boolean>>({});
  const [chasingDay, setChasingDay] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [topBurst, setTopBurst] = useState(0);
  const [waterBurst, setWaterBurst] = useState(0);
  const [showCustomize, setShowCustomize] = useState(false);

  const sectionOn = (key: DashboardSectionKey) => calm.dashboardSections?.[key] !== false;
  const toggleSection = (key: DashboardSectionKey) => {
    onUpdateCalm((c) => ({
      ...c,
      dashboardSections: {
        ...(c.dashboardSections || {} as Record<DashboardSectionKey, boolean>),
        [key]: c.dashboardSections?.[key] === false,
      },
    }));
  };
  const completion = useMemo(() => computeDashboardCompletion(calm), [calm]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const dayLabel = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
  }, []);
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Timer tick
  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          onUpdateCalm((c) => {
            const nextWeek = [...c.weekFocusCounts];
            nextWeek[6] = (nextWeek[6] ?? 0) + 1;
            return {
              ...c,
              focusSessionsToday: c.focusSessionsToday + 1,
              focusMinutesToday: c.focusMinutesToday + focusMode,
              weekFocusCounts: nextWeek,
              gardenFlowers: [
                ...c.gardenFlowers,
                {
                  day: 6,
                  color: ['#ec4899', '#8b5cf6', '#f59e0b', '#3b82f6'][Math.floor(Math.random() * 4)],
                  height: 52 + Math.floor(Math.random() * 26),
                },
              ],
            };
          });
          toast(`Focus session complete (+${focusMode}m) — flower planted!`);
          return focusMode * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, focusMode, onUpdateCalm, toast]);

  const selectedBlock: CalmDayBlock | undefined =
    calm.dayBlocks.find((b) => b.id === activeBlockId) || calm.dayBlocks[0];

  const topThree = calm.tasks.filter((t) => t.topThree);
  const laterToday = calm.tasks.filter((t) => !t.topThree);
  const doneCount = calm.tasks.filter((t) => t.done).length;
  const tasksPct = calm.tasks.length ? Math.round((doneCount / calm.tasks.length) * 100) : 0;
  const topLeft = topThree.filter((t) => !t.done).length;
  const habitsDoneToday = calm.habits.filter((h) => h.weekDone[6]).length;

  const spentToday = calm.receipts.reduce((s, r) => s + r.amount, 0);
  const leftToday = Math.max(0, calm.dailyBudget - spentToday);

  const currentBook = calm.books.find((b) => b.status === 'reading') || calm.books[0];
  const bookPct = currentBook ? Math.round((currentBook.currentPage / Math.max(1, currentBook.pages)) * 100) : 0;

  const hoursPlanned = calm.dayBlocks.reduce((s, b) => s + b.durationHours, 0);
  const freeHours = Math.max(0, 16 - hoursPlanned);
  const nowHour = 17.5;
  const doneHours = calm.dayBlocks
    .filter((b) => b.startHour + b.durationHours <= nowHour || b.done)
    .reduce((s, b) => s + b.durationHours, 0);
  const blocksLeft = Math.max(0, calm.dayBlocks.length - calm.dayBlocks.filter((b) => b.done).length);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    onUpdateCalm((c) => ({
      ...c,
      tasks: [
        {
          id: `task-${Date.now()}`,
          title,
          category: 'Life',
          durationLabel: '20m',
          topThree: false,
          done: false,
          dueDate: todayIso,
        },
        ...c.tasks,
      ],
    }));
    setNewTaskTitle('');
    toast('Task added to Today');
  };

  const toggleTask = (id: string) => {
    const target = calm.tasks.find((t) => t.id === id);
    if (target && !target.done && target.topThree) {
      setTopBurst((b) => b + 1);
    }
    onUpdateCalm((c) => ({
      ...c,
      tasks: c.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const toggleHabitToday = (id: string) => {
    onUpdateCalm((c) => ({
      ...c,
      habits: c.habits.map((h) => {
        if (h.id !== id) return h;
        const next = [...h.weekDone];
        const wasDone = next[6];
        next[6] = !wasDone;
        return { ...h, weekDone: next, streak: Math.max(0, h.streak + (wasDone ? -1 : 1)) };
      }),
    }));
  };

  const setFocusPreset = (mins: 25 | 50) => {
    setFocusMode(mins);
    setFocusRunning(false);
    setFocusSeconds(mins * 60);
  };

  const focusTotal = focusMode * 60;
  const focusProgress = 1 - focusSeconds / focusTotal;
  const focusMm = String(Math.floor(focusSeconds / 60)).padStart(2, '0');
  const focusSs = String(focusSeconds % 60).padStart(2, '0');

  // Interactive Day Dial geometry
  const dialR = 78;
  const dialCirc = 2 * Math.PI * dialR;

  const attentionItems = [
    { id: 'att1', label: 'Water Minty', meta: '1 day late', action: 'Watered', color: '#10b981' },
    { id: 'att2', label: 'Water Fernanda', meta: '1 day late', action: 'Watered', color: '#10b981' },
    { id: 'att3', label: `Phone · $${calm.bills.find((b) => !b.paid)?.amount ?? 28}`, meta: 'Due in 2 days', action: 'Mark as paid', color: '#f59e0b' },
    { id: 'att4', label: 'Book the boiler service', meta: 'House', action: 'Done', color: '#3b82f6' },
    { id: 'att5', label: 'Call Leo', meta: '7 days since you spoke', action: 'Called', color: '#ec4899' },
  ];

  const daysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const timelineStart = 15;
  const timelineEnd = 22;
  const timelineSpan = timelineEnd - timelineStart;

  return (
    <div className="space-y-5 pb-10">
      {/* ===== 1. Scenic Hero Landscape + Interactive Day Dial ===== */}
      <div className="relative overflow-hidden rounded-[28px] border border-sky-200/70 dark:border-slate-700/70 shadow-[0_18px_50px_-24px_rgba(37,99,235,0.28)]">
        <div
          className="relative px-5 sm:px-8 pt-6 pb-8 sm:pb-10"
          style={{
            background:
              'linear-gradient(180deg, #59a9f8 0%, #83c9fb 42%, #fbe5a2 82%, #f8c48b 100%)',
          }}
        >
          {/* Decorative clouds, sun, layered hills & windmill */}
          <svg
            viewBox="0 0 1200 420"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
            aria-hidden="true"
          >
            {/* Soft glowing sun rays slowly rotating */}
            <g transform="translate(840, 118)">
              <g className="animate-sun-rays" opacity="0.34">
                {Array.from({ length: 12 }).map((_, i) => (
                  <rect
                    key={i}
                    x="-4"
                    y="-124"
                    width="8"
                    height="36"
                    rx="4"
                    fill="#fff7cc"
                    transform={`rotate(${i * 30})`}
                  />
                ))}
              </g>
            </g>
            <circle cx="840" cy="118" r="116" fill="rgba(255,244,184,0.28)" className="animate-sun-halo" />
            <circle cx="840" cy="118" r="80" fill="rgba(255,236,153,0.48)" />
            <circle cx="840" cy="118" r="50" fill="#ffe169" />
            {/* Gliding birds */}
            <g className="animate-bird" opacity="0.72" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round">
              <path d="M180 120 Q 190 110 200 120 Q 210 110 220 120" />
              <path d="M225 138 Q 232 130 239 138 Q 246 130 253 138" strokeWidth="1.8" />
            </g>
            <g className="animate-cloud" opacity="0.9">
              <ellipse cx="320" cy="84" rx="58" ry="18" fill="#ffffff" />
              <ellipse cx="352" cy="76" rx="34" ry="16" fill="#ffffff" />
              <ellipse cx="292" cy="80" rx="26" ry="12" fill="#ffffff" />
            </g>
            <g className="animate-cloud" opacity="0.78" style={{ animationDelay: '-4s' }}>
              <ellipse cx="1010" cy="108" rx="48" ry="15" fill="#ffffff" />
              <ellipse cx="1038" cy="102" rx="28" ry="13" fill="#ffffff" />
            </g>
            <g className="animate-cloud" opacity="0.62" style={{ animationDelay: '-7s' }}>
              <ellipse cx="620" cy="64" rx="40" ry="12" fill="#ffffff" />
              <ellipse cx="645" cy="59" rx="22" ry="10" fill="#ffffff" />
            </g>
            <path d="M0 285 Q 200 220 430 265 T 900 250 T 1200 270 L 1200 420 L 0 420 Z" fill="#84cc16" opacity="0.52" />
            <path d="M0 305 Q 270 250 560 300 T 1200 280 L 1200 420 L 0 420 Z" fill="#65a30d" opacity="0.72" />
            {/* Soft meadow sheep/blossoms */}
            <circle cx="290" cy="296" r="5" fill="#ffffff" opacity="0.82" />
            <circle cx="300" cy="297" r="4" fill="#ffffff" opacity="0.75" />
            <circle cx="480" cy="306" r="4" fill="#fef08a" opacity="0.75" />
            <circle cx="760" cy="292" r="4.5" fill="#ffffff" opacity="0.78" />
            <path d="M0 335 Q 240 285 480 340 T 980 315 T 1200 340 L 1200 420 L 0 420 Z" fill="#2563eb" opacity="0.88" />
            <path d="M0 368 Q 320 332 680 374 T 1200 352 L 1200 420 L 0 420 Z" fill="#1d4ed8" />
            <g transform="translate(1070, 224)">
              <path d="M-8 66 L-3 12 L3 12 L8 66 Z" fill="#ffffff" opacity="0.95" />
              <rect x="-2.5" y="48" width="5" height="12" rx="1.5" fill="#3b82f6" opacity="0.7" />
              <g transform="translate(0, 12)">
                <g className="animate-windmill">
                  <rect x="-2.5" y="-36" width="5" height="36" rx="2.5" fill="#ffffff" />
                  <rect x="-2.5" y="0" width="5" height="36" rx="2.5" fill="#ffffff" />
                  <rect x="-36" y="-2.5" width="36" height="5" rx="2.5" fill="#ffffff" />
                  <rect x="0" y="-2.5" width="36" height="5" rx="2.5" fill="#ffffff" />
                  <path d="M2.5 -34 L9 -32 L7 -10 L2.5 -10 Z" fill="#fef3c7" opacity="0.9" />
                  <path d="M-2.5 34 L-9 32 L-7 10 L-2.5 10 Z" fill="#fef3c7" opacity="0.9" />
                  <path d="M-34 -2.5 L-32 -9 L-10 -7 L-10 -2.5 Z" fill="#fef3c7" opacity="0.9" />
                  <path d="M34 2.5 L32 9 L10 7 L10 2.5 Z" fill="#fef3c7" opacity="0.9" />
                </g>
                <circle cx="0" cy="0" r="4.5" fill="#f59e0b" />
              </g>
            </g>
          </svg>

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-lg text-white">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-wider text-white/90 uppercase">
                <span className="w-2 h-2 rounded-full bg-emerald-300" />
                <span>LIVE · {dayLabel}</span>
              </div>
              <h1 className="font-serif-editorial text-4xl sm:text-[52px] leading-[1.03] font-medium mt-2 tracking-tight drop-shadow-sm">
                {greeting}, {calm.profileName}.
              </h1>
              <p className="mt-2 text-sm sm:text-[15px] text-white/95 font-medium">
                {topLeft > 0
                  ? `${topLeft} of your top three to go. You've got this.`
                  : 'All top three finished today. Nice calm momentum.'}
              </p>

              {/* 3 frosted status chips with slim inner progress lines */}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <div className="rounded-2xl bg-white/22 backdrop-blur-md border border-white/30 px-3.5 py-2 min-w-[96px]">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-white/80">Left</div>
                  <div className="font-mono-num text-lg font-bold text-white leading-tight">
                    {calm.tasks.length - doneCount}/{calm.tasks.length}
                  </div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-500"
                      style={{ width: `${Math.round((doneCount / Math.max(1, calm.tasks.length)) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-2xl bg-white/22 backdrop-blur-md border border-white/30 px-3.5 py-2 min-w-[96px]">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-white/80">Focus</div>
                  <div className="font-mono-num text-lg font-bold text-white leading-tight">
                    {calm.focusSessionsToday}/{calm.focusGoalToday}
                  </div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-300 transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.round((calm.focusSessionsToday / Math.max(1, calm.focusGoalToday)) * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-2xl bg-white/22 backdrop-blur-md border border-white/30 px-3.5 py-2 min-w-[96px]">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-white/80">Habits</div>
                  <div className="font-mono-num text-lg font-bold text-white leading-tight">
                    {habitsDoneToday}/{calm.habits.length}
                  </div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-300 transition-all duration-500"
                      style={{ width: `${Math.round((habitsDoneToday / Math.max(1, calm.habits.length)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Chase the day + 3 crisp round icon toggles (exactly like video!) */}
              <div className="mt-4 flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setChasingDay((v) => !v);
                    toast(chasingDay ? 'Day pace relaxed' : 'Chase the day mode active!');
                  }}
                  className="px-4 py-2 rounded-full bg-white text-slate-900 text-xs font-semibold shadow-sm hover:bg-sky-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {chasingDay ? 'Chasing the day ✓' : 'Chase the day'}
                </button>
                <button
                  type="button"
                  onClick={() => toast('Sunlight sky synced')}
                  className="w-8 h-8 rounded-full bg-white/25 hover:bg-white/35 border border-white/35 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer"
                  aria-label="Day mode"
                >
                  <Sun className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAmbientOn((v) => !v);
                    toast(ambientOn ? 'Ambient sound muted' : 'Gentle breeze sound ready');
                  }}
                  className={`w-8 h-8 rounded-full border border-white/35 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer ${
                    ambientOn ? 'bg-white/45' : 'bg-white/25 hover:bg-white/35'
                  }`}
                  aria-label="Ambient sound"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('journal')}
                  className="w-8 h-8 rounded-full bg-white/25 hover:bg-white/35 border border-white/35 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer transition-transform hover:scale-105"
                  aria-label="Focus garden"
                >
                  <Wind className="w-4 h-4" />
                </button>
                {onOpen3DWorld && (
                  <button
                    type="button"
                    onClick={onOpen3DWorld}
                    className="px-3 h-8 rounded-full bg-white/28 hover:bg-white/40 border border-white/40 text-white text-[11px] font-semibold flex items-center gap-1 backdrop-blur-sm cursor-pointer transition-transform hover:scale-105"
                    aria-label="Open 3D World"
                  >
                    3D World
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCustomize((v) => !v)}
                  className="px-3 h-8 rounded-full bg-white/28 hover:bg-white/40 border border-white/40 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-sm cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Customize
                </button>
              </div>
            </div>

            {/* Interactive Circular Day Dial */}
            <div className="flex flex-col items-center lg:mr-6">
              <div className="relative w-[206px] h-[206px] rounded-full bg-white/26 backdrop-blur-xl border border-white/45 shadow-xl flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="animate-dial-breath pointer-events-none absolute -inset-3 rounded-full border border-white/40 bg-white/10"
                />
                <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full -rotate-90">
                  <circle cx="100" cy="100" r={dialR} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="14" />
                  {calm.dayBlocks.map((b) => {
                    const startFrac = (b.startHour - 8) / 16;
                    const lenFrac = Math.max(0.06, b.durationHours / 16);
                    const offset = -dialCirc * Math.max(0, Math.min(0.95, startFrac));
                    const isActive = selectedBlock?.id === b.id;
                    return (
                      <circle
                        key={b.id}
                        cx="100"
                        cy="100"
                        r={dialR}
                        fill="none"
                        stroke={b.color}
                        strokeWidth={isActive ? 17 : 13}
                        strokeLinecap="round"
                        strokeDasharray={`${dialCirc * lenFrac} ${dialCirc}`}
                        strokeDashoffset={offset}
                        className="cursor-pointer transition-all duration-200"
                        opacity={isActive ? 1 : 0.78}
                        onClick={() => setActiveBlockId(b.id)}
                      />
                    );
                  })}
                </svg>
                <div className="relative z-10 w-[132px] h-[132px] rounded-full bg-white/95 dark:bg-slate-900/95 shadow-inner flex flex-col items-center justify-center text-center px-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {selectedBlock ? 'NOW' : 'FREE'}
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 line-clamp-2 leading-snug">
                    {selectedBlock?.title || 'Open window'}
                  </span>
                  <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedBlock ? `${Math.round(selectedBlock.durationHours * 60)}m` : 'Free'}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-[11px] font-medium text-white/90 drop-shadow-sm">
                Tap an arc on the dial to see that block
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Customizable Dashboard Panel */}
      {showCustomize && (
        <CalmCard>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Customize Dashboard Sections</h2>
              <p className="text-xs text-slate-500">Toggle any of the 14 sections to keep your dashboard calm and focused.</p>
            </div>
            <button type="button" onClick={() => setShowCustomize(false)} className="text-xs font-semibold text-blue-600 cursor-pointer">
              Done
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {DASHBOARD_TOGGLES.map((item) => {
              const on = sectionOn(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSection(item.key)}
                  className={`px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                    on
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                      : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-900 dark:border-slate-800'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="text-[10px] font-bold">{on ? 'ON' : 'OFF'}</span>
                </button>
              );
            })}
          </div>
        </CalmCard>
      )}

      {/* Daily Completion % Overview Card */}
      {sectionOn('completionPct') && (
        <CalmCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProgressRing value={completion.pct} max={100} size={58} stroke={5} color="#10b981">
              <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">{completion.pct}%</span>
            </ProgressRing>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Daily Completion</h2>
              <p className="text-xs text-slate-500">
                {completion.done} of {completion.total} tasks, habits &amp; routine items completed today
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => onNavigateTab('plans')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
            >
              Daily Routine →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('health', 'lifecare')}
              className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-medium cursor-pointer"
            >
              Health Diary →
            </button>
          </div>
        </CalmCard>
      )}

      {/* ===== 2. 5-Tile Quick Metric Strip (pure new site!) ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {sectionOn('waterStatus') && (
        <div className="relative calm-card calm-stagger calm-card-interactive p-4 flex flex-col justify-between bg-gradient-to-br from-sky-50 to-white dark:from-sky-950/35 dark:to-slate-900">
          <ConfettiBurst trigger={waterBurst} count={8} radius={34} />
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <span className="w-7 h-7 rounded-xl bg-sky-100 dark:bg-sky-900/60 flex items-center justify-center animate-float-gentle">
                <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              </span>
              Water
            </span>
            <button
              type="button"
              onClick={() => {
                onAddWaterGlass();
                setWaterBurst((b) => b + 1);
              }}
              className="w-7 h-7 rounded-full bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center transition-transform hover:scale-110 active:scale-90 cursor-pointer"
              title="Add 1 glass"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={calm.waterGlasses} />
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                of {calm.waterGoalGlasses} glasses
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-sky-100 dark:bg-sky-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500 progress-shimmer transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, (calm.waterGlasses / calm.waterGoalGlasses) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {Math.max(0, calm.waterGoalGlasses - calm.waterGlasses)} more to go
            </p>
          </div>
        </div>
        )}

        <button
          type="button"
          onClick={() => onNavigateTab('health', 'wellness')}
          className="calm-card calm-stagger calm-card-interactive p-4 text-left flex flex-col justify-between bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900 hover:border-emerald-300/70 transition-colors cursor-pointer"
          style={{ animationDelay: '60ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center animate-float-gentle" style={{ animationDelay: '-1.2s' }}>
                <Footprints className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </span>
              Steps
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {Math.round((calm.stepsToday / calm.stepsGoal) * 100)}%
            </span>
          </div>
          <div className="mt-3">
            <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              <AnimatedNumber value={calm.stepsToday} format={(n) => Math.round(n).toLocaleString()} />
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 progress-shimmer transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, (calm.stepsToday / calm.stepsGoal) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {Math.max(0, calm.stepsGoal - calm.stepsToday).toLocaleString()} to your {calm.stepsGoal.toLocaleString()} goal
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('reading')}
          className="calm-card calm-stagger calm-card-interactive p-4 text-left flex flex-col justify-between bg-gradient-to-br from-violet-50 to-white dark:from-violet-950/30 dark:to-slate-900 hover:border-violet-300/70 transition-colors cursor-pointer"
          style={{ animationDelay: '120ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300">
              <span className="w-7 h-7 rounded-xl bg-violet-100 dark:bg-violet-900/60 flex items-center justify-center animate-float-gentle" style={{ animationDelay: '-2.1s' }}>
                <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              </span>
              Reading
            </span>
            <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">+10p</span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={bookPct} format={(n) => `${Math.round(n)}%`} />
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                of {currentBook?.pages ?? 0}
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-violet-100 dark:bg-violet-950 overflow-hidden">
              <div className="h-full rounded-full bg-violet-500 progress-shimmer transition-all duration-500" style={{ width: `${bookPct}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {currentBook?.title || 'The Lantern Keeper'}
            </p>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {sectionOn('upcomingBills') && (
        <button
          type="button"
          onClick={() => onNavigateTab('money')}
          className="calm-card p-4 text-left bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/25 dark:to-slate-900 hover:border-amber-300/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <span className="w-7 h-7 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </span>
            Left today &amp; upcoming bills
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              ${Math.round(leftToday)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">of ${calm.dailyBudget}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-amber-100 dark:bg-amber-950 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500"
              style={{ width: `${Math.min(100, (leftToday / calm.dailyBudget) * 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {calm.bills.filter((b) => !b.paid).length} unpaid bills · next ${calm.bills.find((b) => !b.paid)?.amount ?? 0}
          </p>
        </button>
        )}

        <button
          type="button"
          onClick={() => onNavigateTab('plans')}
          className="calm-card p-4 text-left bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/25 dark:to-slate-900 hover:border-rose-300/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <span className="w-7 h-7 rounded-xl bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </span>
            Coming up
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">22d</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              to {calm.trips[0]?.location || 'Goa'}
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-rose-100 dark:bg-rose-950 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-rose-400 to-pink-500 w-[68%]" />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Trip to {calm.trips[0]?.location || 'Goa'}
          </p>
        </button>
      </div>

      {/* ===== 2b. Compact Personal Care, Events, Learning, Notes & Emergency Strip ===== */}
      {(sectionOn('healthReminders') ||
        sectionOn('medReminders') ||
        sectionOn('cathReminders') ||
        sectionOn('bowelReminders') ||
        sectionOn('appointments') ||
        sectionOn('familyEvents') ||
        sectionOn('learningGoals') ||
        sectionOn('quickNotes') ||
        sectionOn('emergencyContacts')) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {(sectionOn('healthReminders') || sectionOn('medReminders') || sectionOn('cathReminders') || sectionOn('bowelReminders')) && (
            <CalmCard className="!p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-teal-700 dark:text-teal-300 inline-flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4" /> Care &amp; Health Reminders
                </h3>
                <button type="button" onClick={() => onNavigateTab('health', 'lifecare')} className="text-[11px] font-semibold text-teal-600 cursor-pointer">
                  Open
                </button>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {sectionOn('medReminders') && (
                  <p>
                    <strong>Meds:</strong> {(calm.medications || []).filter((m) => m.status === 'pending').length} pending
                    {(calm.medications || []).find((m) => m.status === 'pending')
                      ? ` · next ${(calm.medications || []).find((m) => m.status === 'pending')?.name}`
                      : ''}
                  </p>
                )}
                {sectionOn('cathReminders') && (
                  <p>
                    <strong>Cath routine:</strong>{' '}
                    {(calm.routineItems || []).filter((r) => r.kind === 'cath' && r.status !== 'completed').map((r) => r.time).join(', ') || 'All done'}
                  </p>
                )}
                {sectionOn('bowelReminders') && (
                  <p>
                    <strong>Bowel routine:</strong>{' '}
                    {(calm.routineItems || []).find((r) => r.kind === 'toilet')?.time || 'Scheduled'}
                  </p>
                )}
                {sectionOn('healthReminders') && (
                  <p>
                    <strong>Therapy:</strong> {(calm.therapyReminders || []).filter((t) => !t.doneToday).length} reminders left today
                  </p>
                )}
              </div>
            </CalmCard>
          )}

          {(sectionOn('appointments') || sectionOn('familyEvents')) && (
            <CalmCard className="!p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" /> Appointments &amp; Family
                </h3>
                <button type="button" onClick={() => onNavigateTab('calendar')} className="text-[11px] font-semibold text-indigo-600 cursor-pointer">
                  View
                </button>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {sectionOn('appointments') && (
                  <p>
                    <strong>Health / Work:</strong>{' '}
                    {calm.events.filter((ev) => ev.category === 'Health' || ev.category === 'Work')[0]?.title || 'No upcoming appointments'}
                  </p>
                )}
                {sectionOn('familyEvents') && (
                  <p>
                    <strong>Family event:</strong>{' '}
                    {calm.events.filter((ev) => ev.category === 'Family')[0]?.title ||
                      (calm.birthdays[0] ? `${calm.birthdays[0].name}'s birthday (${calm.birthdays[0].dateLabel})` : 'None soon')}
                  </p>
                )}
              </div>
            </CalmCard>
          )}

          {sectionOn('learningGoals') && (
            <CalmCard className="!p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-violet-700 dark:text-violet-300 inline-flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" /> Learning Goals
                </h3>
                <button type="button" onClick={() => onNavigateTab('reading')} className="text-[11px] font-semibold text-violet-600 cursor-pointer">
                  Open
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {calm.flashcardStreak}-day flashcard streak · {calm.books.filter((b) => b.status === 'read').length}/{calm.readingGoal} books read
              </p>
              <p className="text-[11px] text-slate-400">
                {(calm.goals.filter((g) => g.category === 'Learning' || g.category === 'Creative')[0]?.title) || 'Keep learning daily'}
              </p>
            </CalmCard>
          )}

          {sectionOn('quickNotes') && (
            <CalmCard className="!p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-300">Quick Notes</h3>
                <button type="button" onClick={() => onNavigateTab('notes')} className="text-[11px] font-semibold text-amber-600 cursor-pointer">
                  Vault
                </button>
              </div>
              <textarea
                rows={2}
                value={calm.scratchpad}
                onChange={(e) => onUpdateCalm((c) => ({ ...c, scratchpad: e.target.value }))}
                placeholder="Jot a quick note..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
            </CalmCard>
          )}

          {sectionOn('emergencyContacts') && (
            <CalmCard className="!p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4" /> Emergency Contacts
                </h3>
                <button type="button" onClick={() => onNavigateTab('family')} className="text-[11px] font-semibold text-rose-600 cursor-pointer">
                  Edit
                </button>
              </div>
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {(calm.familyProfiles || []).filter((p) => p.isEmergency).slice(0, 2).map((p) => (
                  <p key={p.id} className="flex justify-between gap-2">
                    <span className="font-medium">{p.name} ({p.relation})</span>
                    <span className="font-mono-num text-[11px]">{p.phone}</span>
                  </p>
                ))}
                {calm.emergencyProfile?.doctorName && (
                  <p className="flex justify-between gap-2 text-teal-700 dark:text-teal-300">
                    <span className="font-medium">{calm.emergencyProfile.doctorName}</span>
                    <span className="font-mono-num text-[11px]">{calm.emergencyProfile.doctorPhone}</span>
                  </p>
                )}
              </div>
            </CalmCard>
          )}
        </div>
      )}

      {/* ===== 3. Your Day Timeline Card ===== */}
      {sectionOn('schedule') && (
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
              Your day
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {calm.dayBlocks.length} blocks · {hoursPlanned.toFixed(1)}h planned · Now: {selectedBlock?.title}
            </p>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tap any block to inspect
          </span>
        </div>

        <div className="overflow-x-auto no-scrollbar pb-2">
          <div className="min-w-[600px]">
            <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mb-2 px-1">
              {[15, 16, 17, 18, 19, 20, 21, 22].map((hr) => (
                <span key={hr}>{String(hr).padStart(2, '0')}:00</span>
              ))}
            </div>
            <div className="relative h-32 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 overflow-hidden p-2">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="absolute top-0 bottom-0 w-px bg-slate-200/70 dark:bg-slate-700/50"
                  style={{ left: `${(i / timelineSpan) * 100}%` }}
                />
              ))}

              {/* Live NOW vertical line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-20"
                style={{ left: `${((nowHour - timelineStart) / timelineSpan) * 100}%` }}
              >
                <span className="animate-now-pulse absolute -top-0.5 -left-[5px] w-3 h-3 rounded-full bg-rose-500" />
                <span className="absolute top-3 -left-4 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold shadow-sm">
                  NOW
                </span>
              </div>

              {calm.dayBlocks.map((b, idx) => {
                const leftPct = Math.max(0, ((b.startHour - timelineStart) / timelineSpan) * 100);
                const widthPct = Math.max(12, (b.durationHours / timelineSpan) * 100);
                const topPx = idx % 2 === 0 ? 18 : 66;
                const isSel = selectedBlock?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBlockId(b.id)}
                    className={`absolute rounded-2xl px-3 py-2 text-left text-white shadow-md transition-all cursor-pointer ${
                      isSel ? 'ring-2 ring-offset-2 ring-blue-500 scale-[1.02] z-10' : 'opacity-92 hover:opacity-100'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: `${topPx}px`,
                      background: `linear-gradient(135deg, ${b.color}, ${b.colorEnd})`,
                    }}
                  >
                    <div className="text-xs font-semibold truncate">{b.title}</div>
                    <div className="text-[10px] opacity-90 tabular-nums truncate">
                      {formatHourLabel(b.startHour)} · {Math.round(b.durationHours * 60)}m
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Busy hours strip */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
            <span className="font-semibold uppercase tracking-wide">Busy hours</span>
            <span>Hover a bar</span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {['#bae6fd', '#38bdf8', '#60a5fa', '#818cf8', '#f59e0b', '#fbbf24', '#ec4899', '#34d399', '#60a5fa', '#94a3b8', '#cbd5e1', '#e2e8f0'].map((c, i) => (
              <div
                key={i}
                className="h-7 rounded-lg transition-transform hover:scale-105"
                style={{ backgroundColor: c, opacity: i < 9 ? 0.9 : 0.45 }}
                title={`${8 + i}:00`}
              />
            ))}
          </div>
        </div>

        {/* Pure video 4 KPI boxes */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 p-3">
            <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">Planned</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {Math.floor(hoursPlanned)}h {Math.round((hoursPlanned % 1) * 60)}m
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Free time</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {Math.floor(freeHours)}h {Math.round((freeHours % 1) * 60)}m
            </div>
          </div>
          <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/30 p-3">
            <div className="text-[11px] font-medium text-violet-700 dark:text-violet-300">Done so far</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {Math.floor(doneHours)}h {Math.round((doneHours % 1) * 60)}m
            </div>
          </div>
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-3">
            <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Left today</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {blocksLeft} blocks
            </div>
          </div>
        </div>
      </CalmCard>
      )}

      {/* ===== 4. Today's List + Focus Timer ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {sectionOn('tasks') && (
        <CalmCard>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                Today&apos;s list
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {doneCount} of {calm.tasks.length} done
              </p>
            </div>
            <span className="font-mono-num text-sm font-bold text-slate-700 dark:text-slate-200">{tasksPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
            <div className="h-full rounded-full bg-blue-600 progress-shimmer transition-all duration-500 ease-out" style={{ width: `${tasksPct}%` }} />
          </div>

          <form onSubmit={addTask} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a task and press Enter..."
              className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0"
            >
              Add
            </button>
          </form>

          <div className="space-y-4">
            <div className="relative">
              <ConfettiBurst trigger={topBurst} count={14} radius={54} />
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Top three</div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {topThree.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className="w-full py-2.5 flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                        t.done
                          ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                          : 'border-slate-300 dark:border-slate-600 group-hover:border-blue-500 group-hover:scale-110'
                      }`}
                    >
                      {t.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium truncate transition-colors ${t.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.category} · {t.durationLabel}
                      </div>
                    </div>
                    <Star className={`w-4 h-4 text-amber-400 fill-amber-400 shrink-0 transition-transform ${t.done ? 'scale-110 rotate-12' : 'group-hover:scale-110'}`} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Later today</div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {laterToday.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className="w-full py-2.5 flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                        t.done
                          ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                          : 'border-slate-300 dark:border-slate-600 group-hover:border-blue-500 group-hover:scale-110'
                      }`}
                    >
                      {t.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium truncate ${t.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.category} · {t.durationLabel}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CalmCard>
        )}

        <CalmCard className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Timer className="w-5 h-5 text-emerald-500" />
                  Focus timer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {calm.focusSessionsToday} of {calm.focusGoalToday} sessions · {calm.focusMinutesToday}m today
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
              <button
                type="button"
                onClick={() => setFocusPreset(25)}
                className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  focusMode === 25 ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                25 min sprint
              </button>
              <button
                type="button"
                onClick={() => setFocusPreset(50)}
                className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  focusMode === 50 ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                50 min deep
              </button>
            </div>

            <div className="flex justify-center my-4">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                  <circle cx="90" cy="90" r="76" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="8" strokeDasharray="4 6" />
                  <circle
                    cx="90"
                    cy="90"
                    r="76"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 76 * focusProgress} ${2 * Math.PI * 76}`}
                    className="transition-[stroke-dasharray] duration-300"
                    style={focusRunning ? { filter: 'drop-shadow(0 0 6px rgba(16,185,129,0.55))' } : undefined}
                  />
                  {(() => {
                    const ang = Math.max(0.01, focusProgress) * Math.PI * 2;
                    const dx = 90 + Math.cos(ang) * 76;
                    const dy = 90 + Math.sin(ang) * 76;
                    return (
                      <circle
                        cx={dx}
                        cy={dy}
                        r={focusRunning ? 6.5 : 5}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        className={focusRunning ? 'animate-dot-glow' : ''}
                      />
                    );
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {focusRunning ? 'Focusing' : 'Ready'}
                  </span>
                  <span className="font-mono-num text-4xl font-semibold text-slate-900 dark:text-white mt-1">
                    {focusMm}:{focusSs}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1">of {focusMode} min</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 mt-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Working on</div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                {topThree.find((t) => !t.done)?.title || calm.tasks[0]?.title || 'Focused work'}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFocusRunning((r) => !r)}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {focusRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {focusRunning ? 'Pause session' : 'Start session'}
              </button>
              <button
                type="button"
                onClick={() => setFocusPreset(focusMode)}
                className="w-12 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Reset timer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </CalmCard>
      </div>

      {/* ===== 5. Needs Attention & Habits ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CalmCard>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-rose-500" />
                Needs attention
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {attentionItems.length} things from Money, Family &amp; Plans
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {attentionItems.filter((a) => !doneAttention[a.id]).length} left
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {attentionItems.map((a) => {
              const isDone = doneAttention[a.id];
              return (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                    <div className="min-w-0">
                      <div className={`text-sm font-medium truncate ${isDone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {a.label}
                      </div>
                      <div className="text-[11px] text-slate-400">{a.meta}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDoneAttention((p) => ({ ...p, [a.id]: !p[a.id] }));
                      toast(isDone ? 'Restored' : `${a.label} marked ${a.action.toLowerCase()}`);
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isDone ? 'Done ✓' : a.action}
                  </button>
                </div>
              );
            })}
          </div>
        </CalmCard>

        <CalmCard>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">Habits</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {habitsDoneToday} of {calm.habits.length} done today · tap a habit to tick it
              </p>
            </div>
            <span className="font-mono-num text-sm font-bold text-slate-700 dark:text-slate-200">
              {habitsDoneToday}/{calm.habits.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {calm.habits.map((h) => {
              const todayDone = h.weekDone[6];
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => toggleHabitToday(h.id)}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    todayDone
                      ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30'
                      : 'border-slate-200/80 dark:border-slate-700/70 bg-slate-50/60 dark:bg-slate-800/40 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-7 h-7 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: h.color }}
                      >
                        {h.icon === 'water' && <Droplets className="w-3.5 h-3.5" />}
                        {h.icon === 'read' && <BookOpen className="w-3.5 h-3.5" />}
                        {h.icon === 'move' && <Footprints className="w-3.5 h-3.5" />}
                        {h.icon === 'breathe' && <Wind className="w-3.5 h-3.5" />}
                        {h.icon === 'journal' && <Sparkles className="w-3.5 h-3.5" />}
                        {h.icon === 'sleep' && <Moon className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{h.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{h.subtitle}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                      <Flame className="w-3 h-3" />
                      {h.streak}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-7 gap-1">
                    {h.weekDone.map((done, i) => (
                      <div
                        key={i}
                        className="h-2 rounded-full transition-colors"
                        style={{ backgroundColor: done ? h.color : 'rgba(148,163,184,0.22)' }}
                        title={daysShort[i]}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </CalmCard>
      </div>

      {/* ===== 6. Mood & This Week Focus ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CalmCard>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                How are you today?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                One tap. It shapes the list you get back.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('journal')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Journal →
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2 mb-5">
            {MOOD_META.map((m) => {
              const active = calm.todayMood === m.level;
              return (
                <button
                  key={m.level}
                  type="button"
                  onClick={() => {
                    onUpdateCalm((c) => {
                      const nextW = [...c.weekMoods];
                      nextW[6] = m.level;
                      return { ...c, todayMood: m.level, weekMoods: nextW };
                    });
                    toast(`Mood logged: ${m.label}`);
                  }}
                  className={`py-3 rounded-2xl flex flex-col items-center gap-1.5 border transition-all cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 scale-[1.03]'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full"
                    style={{ backgroundColor: m.color, opacity: active ? 1 : 0.55 }}
                  />
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{m.label}</span>
                </button>
              );
            })}
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Last seven days
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-20">
              {calm.weekMoods.map((lvl, i) => (
                <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-xl transition-all duration-300"
                    style={{
                      height: `${lvl * 18}%`,
                      backgroundColor: MOOD_META[lvl - 1]?.color || '#3b82f6',
                    }}
                  />
                  <span className="text-[10px] text-slate-400">{i === 6 ? 'Today' : daysShort[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </CalmCard>

        <CalmCard>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                This week
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {calm.weekFocusCounts.reduce((s, n) => s + n, 0)} h of focus · steady pace
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              On track
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
            {calm.weekFocusCounts.map((count, i) => {
              const max = Math.max(5, ...calm.weekFocusCounts);
              return (
                <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    +{count}
                  </span>
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      i === 6 ? 'bg-blue-600' : 'bg-sky-200 dark:bg-sky-900/70'
                    }`}
                    style={{ height: `${Math.max(12, (count / max) * 100)}%` }}
                  />
                  <span className={`text-[11px] ${i === 6 ? 'font-bold text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                    {daysShort[i]}
                  </span>
                </div>
              );
            })}
          </div>
        </CalmCard>
      </div>
    </div>
  );
}
