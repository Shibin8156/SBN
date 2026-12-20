import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Box,
  CalendarDays,
  CheckCircle2,
  Circle,
  Download,
  Droplets,
  FileSearch,
  Flame,
  HeartPulse,
  Layers,
  MessageSquareText,
  Moon,
  Plus,
  Scale,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Sunrise,
  Target,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import {
  addDays,
  formatDateShort,
  formatDurationMin,
  formatTime12,
  getDayStats,
  getSortedCatheterisations,
  nowInKolkata,
  parseWhenToMinutes,
} from '../lib/calculations';
import { computeFinanceSummary, formatMoney } from '../lib/finance';
import { computeHabitStreak } from '../lib/planner';
import { CountUp, SegmentedPill, SemicircleGauge, WeeklyBarStrip, type DayBarItem } from './MotionWidgets';
import { GradientIconTile } from './AppIcons';
import { DisclaimerBanner } from './UiPrimitives';
import type { EntryKind } from './EntryForms';

export type PillarKey =
  | 'overview'
  | 'lifecare'
  | 'finance'
  | 'family'
  | 'planner'
  | 'calendar'
  | 'chat'
  | 'voice'
  | 'sanctuary'
  | 'docs'
  | 'decide'
  | 'layers'
  | 'settings';

interface OverviewViewProps {
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
  onSelectPillar: (pillar: PillarKey) => void;
  onOpenLifeCareRoute: (route: string) => void;
  onQuickLogLifeCare: (kind: EntryKind) => void;
  onOpenSearch: () => void;
  onToggleTask: (id: string) => void;
  onToggleHabitToday: (id: string) => void;
  showBackupNudge?: boolean;
  onDownloadBackup?: () => void;
  onDismissBackupNudge?: () => void;
}

export function OverviewView({
  lifecare,
  lifehub,
  onSelectPillar,
  onOpenLifeCareRoute,
  onQuickLogLifeCare,
  onOpenSearch,
  onToggleTask,
  onToggleHabitToday,
  showBackupNudge,
  onDownloadBackup,
  onDismissBackupNudge,
}: OverviewViewProps) {
  const [mobileTab, setMobileTab] = useState<'today' | 'charts' | 'tools'>('today');

  const now = nowInKolkata();
  const today = now.date;
  const hour = Number(now.hm.slice(0, 2));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (lifecare.settings.name || 'Friend').split(' ')[0];

  // LifeCare metrics (only up to current local time, matching HomeView)
  const caths = getSortedCatheterisations(lifecare);
  const pastCaths = caths.filter((c) => c.when <= now.when);
  const todayStats = getDayStats(lifecare, today, caths);
  const lastCath = pastCaths.length > 0 ? pastCaths[pastCaths.length - 1] : null;
  let elapsedMin: number | null = null;
  if (lastCath) {
    const m1 = parseWhenToMinutes(lastCath.when);
    const m2 = parseWhenToMinutes(now.when);
    if (m1 !== null && m2 !== null && m2 >= m1) elapsedMin = m2 - m1;
  }
  const overTarget = elapsedMin !== null && elapsedMin > (lifecare.settings.targetH || 4) * 60;

  // Finance metrics
  const ym = today.slice(0, 7);
  const fin = computeFinanceSummary(lifehub.finance, ym);

  // Family metrics
  const alertsCount = lifehub.family.vaccines.filter(
    (v) => v.status === 'Overdue' || v.status === 'Due soon'
  ).length;

  // Planner metrics
  const openTasks = lifehub.planner.tasks.filter((t) => !t.done);
  const habitsDoneToday = lifehub.planner.habits.filter((h) => h.completedDates.includes(today)).length;

  // Weekly 7-day fluids bar strip (null = No entry, never zero)
  const waterGoal = Math.max(500, lifecare.settings.waterGoal || 2000);
  const weeklyFluidBars: DayBarItem[] = Array.from({ length: 7 }, (_, i) => {
    const dk = addDays(today, i - 6);
    const st = getDayStats(lifecare, dk, caths);
    const hasDrinks = st.drinks.count > 0;
    const total = hasDrinks ? st.drinks.totalMl : null;
    const dt = new Date(`${dk}T12:00:00`);
    return {
      key: dk,
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
      fullLabel: formatDateShort(dk),
      value: total,
      unit: 'ml',
      pct: total !== null ? Math.min(100, Math.round((total / waterGoal) * 100)) : 20,
    };
  });

  // Daily catheterisation routine gauge (real logged vs scheduled slots)
  const routineTotal = Math.max(1, lifecare.settings.routine.length || 5);
  const scheduledLogged = todayStats.events.filter((e) => e.cls === 'routine').length;
  const extraLogged = todayStats.events.filter((e) => e.cls !== 'routine').length;
  const remainingSlots = Math.max(0, routineTotal - scheduledLogged);
  const routinePct = Math.min(100, Math.round((scheduledLogged / routineTotal) * 100));

  const GreetingIcon = hour < 12 ? Sunrise : hour < 17 ? Sun : Moon;
  const greetingGradient =
    hour < 12
      ? 'linear-gradient(135deg, #f59e0b 0%, #f43f5e 100%)'
      : hour < 17
      ? 'linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)'
      : 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)';

  const containerV = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.045, delayChildren: 0.02 } },
  };
  const itemV = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } },
  };

  return (
    <>
      {/* =================================================================== */}
      {/* NATIVE MOBILE EXPERIENCE (< md): Focused swipe deck + 3 thumb tabs  */}
      {/* =================================================================== */}
      <motion.div
        variants={containerV}
        initial="hidden"
        animate="show"
        className="md:hidden space-y-4 pb-2"
      >
        {/* Compact Mobile Hero Card with Live Orbiting Orb */}
        <motion.section
          variants={itemV}
          className="hero-banner rounded-3xl border px-4 py-4 space-y-3.5"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div aria-hidden="true" className="hero-dot-grid pointer-events-none absolute inset-0 z-0" />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wide uppercase tabular-nums" style={{ color: 'var(--accent)' }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                    boxShadow: '0 0 10px var(--accent-glow)',
                  }}
                />
                {formatDateShort(today)} · {today.slice(0, 4)}
              </div>
              <h1 className="font-display text-[26px] font-bold tracking-tight leading-[1.08] text-balance">
                {greeting},{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: 'linear-gradient(125deg, var(--accent) 0%, var(--accent-2) 100%)',
                  }}
                >
                  {firstName}
                </span>
              </h1>
              <p className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                {todayStats.count > 0 ? `${todayStats.count} caths · ${todayStats.totalMl} ml today` : 'Ready for today’s check-in'}
              </p>
            </div>

            <div aria-hidden="true" data-testid="mobile-hero-orb" className="relative flex items-center justify-center shrink-0 w-[88px] h-[88px]">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border border-dashed"
                style={{ borderColor: 'color-mix(in srgb, var(--accent) 36%, transparent)' }}
              />
              <motion.div
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                className="hero-orb-ring w-[72px] h-[72px] rounded-full flex flex-col items-center justify-center gap-1"
              >
                <GradientIconTile gradient={greetingGradient} glow="var(--accent-glow)" size="sm">
                  <GreetingIcon className="w-3.5 h-3.5" strokeWidth={2.2} />
                </GradientIconTile>
                <span className="font-mono-num text-[10px] font-semibold tracking-tight leading-none" style={{ color: 'var(--text)' }}>
                  {formatTime12(now.hm)}
                </span>
              </motion.div>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onQuickLogLifeCare('urine')}
              aria-label="Log catheterisation"
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 accent-btn"
            >
              <Plus className="w-4 h-4" strokeWidth={2.6} />
              Log entry
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search everything"
              className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 interactive-card"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            >
              <Search className="w-4 h-4" style={{ color: 'var(--muted)' }} />
              Search hub
            </button>
          </div>
        </motion.section>

        {showBackupNudge && onDownloadBackup && (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--accent)' }}
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">Back up local data</div>
              <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                Save a quick JSON snapshot
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadBackup}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1 accent-btn shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Save
            </button>
            {onDismissBackupNudge && (
              <button
                type="button"
                onClick={onDismissBackupNudge}
                aria-label="Remind next week"
                className="h-9 w-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Horizontal Swipeable Summary Story Deck */}
        <motion.section variants={itemV} aria-label="Swipeable life summary">
          <div className="no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-3.5 px-3.5 pb-1">
            {/* Card 1: LifeCare */}
            <button
              type="button"
              onClick={() => onSelectPillar('lifecare')}
              className="w-[78%] shrink-0 snap-start group text-left rounded-2xl p-4 interactive-card flex flex-col justify-between min-h-[124px] life-hero-card"
            >
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-xs font-semibold flex items-center gap-2 text-white/95">
                  <span className="w-7 h-7 rounded-xl bg-white/18 backdrop-blur-sm flex items-center justify-center border border-white/25">
                    <Activity className="w-3.5 h-3.5 text-white" strokeWidth={2.25} />
                  </span>
                  LifeCare Diary
                </span>
                <span className="w-7 h-7 rounded-full bg-white/92 text-[#0c291b] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" strokeWidth={2.3} />
                </span>
              </div>
              <div className="mt-2.5 relative z-10">
                <div className="font-display text-2xl font-bold tabular-nums text-white drop-shadow-sm">
                  {elapsedMin !== null
                    ? `${formatDurationMin(elapsedMin)} ago`
                    : lastCath
                    ? formatTime12(lastCath.when)
                    : 'No entry'}
                </div>
                <p className="text-xs mt-0.5 tabular-nums text-white/85">
                  {todayStats.count > 0 ? `${todayStats.count} caths · ${todayStats.totalMl} ml today` : 'No entries today'}
                  {overTarget ? ` · Over ${lifecare.settings.targetH}h` : ''}
                </p>
              </div>
            </button>

            {/* Card 2: Finance */}
            <button
              type="button"
              onClick={() => onSelectPillar('finance')}
              className="w-[76%] shrink-0 snap-start tinted-kpi-card kpi-finance text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[124px]"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--finance)' }}>
                  <GradientIconTile gradient="linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)" glow="rgba(37, 99, 235, 0.35)" size="sm">
                    <Wallet className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </GradientIconTile>
                  Personal Finance
                </span>
                <span className="text-[11px] font-semibold tabular-nums" style={{ color: fin.unpaidBillsCount > 0 ? 'var(--leak)' : 'var(--muted)' }}>
                  {fin.unpaidBillsCount > 0 ? `${fin.unpaidBillsCount} due` : 'Clear'}
                </span>
              </div>
              <div className="mt-2.5 relative z-10">
                <div className="font-display text-2xl font-bold font-mono-num">
                  {formatMoney(fin.netWorth, lifehub.finance.currency)}
                </div>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                  Month net: {formatMoney(fin.netCashflow, lifehub.finance.currency)}
                </p>
              </div>
            </button>

            {/* Card 3: Focus & Habits */}
            <button
              type="button"
              onClick={() => onSelectPillar('planner')}
              className="w-[76%] shrink-0 snap-start tinted-kpi-card kpi-planner text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[124px]"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--dose)' }}>
                  <GradientIconTile gradient="linear-gradient(135deg, #059669 0%, #14b8a6 100%)" glow="rgba(5, 150, 105, 0.35)" size="sm">
                    <Target className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </GradientIconTile>
                  Focus &amp; Habits
                </span>
                <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--muted)' }} />
              </div>
              <div className="mt-2.5 relative z-10">
                <div className="font-display text-2xl font-bold tabular-nums">
                  {openTasks.length} open {openTasks.length === 1 ? 'task' : 'tasks'}
                </div>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                  {habitsDoneToday}/{lifehub.planner.habits.length} habits done today
                </p>
              </div>
            </button>

            {/* Card 4: Family Health */}
            <button
              type="button"
              onClick={() => onSelectPillar('family')}
              className="w-[76%] shrink-0 snap-start tinted-kpi-card kpi-family text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[124px]"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--family)' }}>
                  <GradientIconTile gradient="linear-gradient(135deg, #9333ea 0%, #ec4899 100%)" glow="rgba(147, 51, 234, 0.35)" size="sm">
                    <Users className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </GradientIconTile>
                  Family Health
                </span>
                {alertsCount > 0 && (
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--leak)' }}>
                    {alertsCount} due
                  </span>
                )}
              </div>
              <div className="mt-2.5 relative z-10">
                <div className="font-display text-2xl font-bold tabular-nums">
                  {lifehub.family.members.length} {lifehub.family.members.length === 1 ? 'member' : 'members'}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {lifehub.family.records.length} records · {lifehub.family.medications.filter((m) => m.active).length} active meds
                </p>
              </div>
            </button>
          </div>
        </motion.section>

        {/* Mobile Overview Focus Switcher (Prevents huge desktop stacking) */}
        <div className="flex justify-center">
          <SegmentedPill
            id="mobile-overview-tabs"
            label="Mobile Overview sections"
            value={mobileTab}
            onChange={setMobileTab}
            options={[
              { id: 'today', label: 'Today' },
              { id: 'charts', label: 'Charts & Motion' },
              { id: 'tools', label: 'AI & Studio' },
            ]}
          />
        </div>

        {mobileTab === 'today' && (
          <div className="space-y-4">
            {/* Mobile LifeCare Today Vitals + 1-Tap Chips */}
            <section className="rounded-2xl border p-4 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold">Today’s Vitals</h2>
                <button
                  type="button"
                  onClick={() => onSelectPillar('lifecare')}
                  className="text-xs font-semibold flex items-center gap-1"
                  style={{ color: 'var(--accent)' }}
                >
                  Open Diary <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--urine)' }} className="font-semibold">Urine</span>
                  <div className="text-sm font-bold mt-0.5">{todayStats.count > 0 ? `${todayStats.count} · ${todayStats.totalMl} ml` : 'No entry'}</div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--water)' }} className="font-semibold">Fluids</span>
                  <div className="text-sm font-bold mt-0.5">{todayStats.drinks.count > 0 ? `${todayStats.drinks.totalMl} ml` : 'No entry'}</div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--leak)' }} className="font-semibold">Leaks</span>
                  <div className="text-sm font-bold mt-0.5">{todayStats.leaks.length > 0 ? `${todayStats.leaks.length} logged` : 'No entry'}</div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--dose)' }} className="font-semibold">Doses</span>
                  <div className="text-sm font-bold mt-0.5">{todayStats.doses.length > 0 ? `${todayStats.doses.length} taken` : 'No entry'}</div>
                </div>
              </div>

              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                <button type="button" onClick={() => onQuickLogLifeCare('water')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 shrink-0" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}>
                  <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--water)' }} /> + Drink
                </button>
                <button type="button" onClick={() => onQuickLogLifeCare('leak')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 shrink-0" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}>
                  <HeartPulse className="w-3.5 h-3.5" style={{ color: 'var(--leak)' }} /> + Leak
                </button>
                <button type="button" onClick={() => onOpenLifeCareRoute('report')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium shrink-0" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  PDF Report
                </button>
                <button type="button" onClick={() => onOpenLifeCareRoute('emergency')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 shrink-0" style={{ borderColor: 'var(--border)', color: 'var(--leak)' }}>
                  <ShieldAlert className="w-3.5 h-3.5" /> Emergency
                </button>
              </div>
            </section>

            {/* Mobile Tasks & Habits Checklists */}
            <section className="rounded-2xl border p-4 space-y-2.5 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Priority Tasks</h2>
                <button type="button" onClick={() => onSelectPillar('planner')} className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  All tasks
                </button>
              </div>
              {lifehub.planner.tasks.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No tasks yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {lifehub.planner.tasks.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTask(t.id)}
                      className="w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left active:scale-[0.985] transition-transform"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {t.done ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--dose)' }} strokeWidth={2.4} />
                        ) : (
                          <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                        )}
                        <span className={`text-xs font-medium truncate ${t.done ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium shrink-0" style={{ color: t.priority === 'High' && !t.done ? 'var(--leak)' : 'var(--muted)' }}>
                        {t.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border p-4 space-y-2.5 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Daily Habits</h2>
                <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                  {habitsDoneToday}/{lifehub.planner.habits.length} today
                </span>
              </div>
              {lifehub.planner.habits.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No habits tracked yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {lifehub.planner.habits.map((h) => {
                    const done = h.completedDates.includes(today);
                    const streak = computeHabitStreak(h.completedDates, today);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => onToggleHabitToday(h.id)}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left active:scale-[0.985] transition-transform"
                        style={{
                          backgroundColor: done ? 'var(--dose-soft)' : 'var(--card-elevated)',
                          borderColor: done ? 'var(--dose)' : 'var(--border)',
                        }}
                      >
                        <span className="text-xs font-medium truncate">{h.title}</span>
                        <span
                          className="text-[11px] font-semibold tabular-nums shrink-0 flex items-center gap-1"
                          style={{ color: done ? 'var(--dose)' : streak > 0 ? 'var(--urine)' : 'var(--muted)' }}
                        >
                          {streak > 0 && <Flame className="w-3.5 h-3.5" fill={done ? 'currentColor' : 'none'} />}
                          {done ? 'Done · ' : ''}{streak}d
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <DisclaimerBanner compact />
          </div>
        )}

        {mobileTab === 'charts' && (
          <div className="space-y-4">
            <WeeklyBarStrip
              title="7-Day Fluid Intake"
              subtitle={`Goal ${waterGoal} ml/day · Touch & slide to scrub`}
              items={weeklyFluidBars}
            />

            <div
              className="rounded-2xl border p-4 flex flex-col justify-between gap-3 glass-surface"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold">Daily Schedule Gauge</h2>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {todayStats.hasAnyEntry ? `Today (${formatDateShort(today)})` : 'No entries logged yet today'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPillar('calendar')}
                  className="text-xs font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Calendar
                </button>
              </div>
              <SemicircleGauge
                centerValue={routinePct}
                centerLabel="Routine logged"
                segments={[
                  { key: 'sched', label: 'Routine', count: scheduledLogged, color: 'var(--accent)' },
                  { key: 'extra', label: 'Extra', count: extraLogged, color: 'var(--urine)' },
                  { key: 'rem', label: 'Unlogged', count: remainingSlots, color: 'var(--muted)', hatched: true },
                ]}
              />
            </div>

            <section className="rounded-2xl border p-4 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Monthly Cashflow</h2>
                <button type="button" onClick={() => onSelectPillar('finance')} className="text-xs font-semibold" style={{ color: 'var(--finance)' }}>
                  Open Finance
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-[11px]" style={{ color: 'var(--muted)' }}>Income</span>
                  <div className="text-xs font-bold font-mono-num mt-0.5" style={{ color: 'var(--dose)' }}>
                    {formatMoney(fin.monthlyIncome, lifehub.finance.currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-[11px]" style={{ color: 'var(--muted)' }}>Expenses</span>
                  <div className="text-xs font-bold font-mono-num mt-0.5" style={{ color: 'var(--leak)' }}>
                    {formatMoney(fin.monthlyExpense, lifehub.finance.currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-[11px]" style={{ color: 'var(--muted)' }}>Saved</span>
                  <div className="text-xs font-bold font-mono-num mt-0.5" style={{ color: fin.savingsRatePct !== null && fin.savingsRatePct >= 0 ? 'var(--dose)' : undefined }}>
                    {fin.savingsRatePct !== null ? `${fin.savingsRatePct >= 0 ? '+' : ''}${fin.savingsRatePct}%` : '—'}
                  </div>
                </div>
              </div>
              {fin.monthlyIncome + fin.monthlyExpense > 0 && (() => {
                const totalFlow = fin.monthlyIncome + fin.monthlyExpense;
                const incPct = Math.round((fin.monthlyIncome / totalFlow) * 100);
                const expPct = 100 - incPct;
                return (
                  <div className="h-3 rounded-full overflow-hidden flex gap-0.5 p-0.5" style={{ backgroundColor: 'var(--card-elevated)' }}>
                    {incPct > 0 && (
                      <div
                        className="h-full rounded-full shimmer-bar"
                        style={{
                          width: `${incPct}%`,
                          backgroundImage: 'linear-gradient(90deg, var(--dose) 0%, var(--dose-2) 100%)',
                        }}
                      />
                    )}
                    {expPct > 0 && (
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${expPct}%`,
                          backgroundImage: 'linear-gradient(90deg, var(--leak) 0%, var(--leak-2) 100%)',
                        }}
                      />
                    )}
                  </div>
                );
              })()}
            </section>
          </div>
        )}

        {mobileTab === 'tools' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectPillar('chat')}
                className="text-left rounded-2xl border px-4 py-3.5 interactive-card flex items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GradientIconTile gradient="linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)" glow="rgba(79, 70, 229, 0.35)" size="md">
                    <MessageSquareText className="w-4 h-4" strokeWidth={2.2} />
                  </GradientIconTile>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">AI Chat Companion</div>
                    <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>Roles, diary Q&amp;A &amp; quick log</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </button>

              <button
                type="button"
                onClick={() => onSelectPillar('voice')}
                className="text-left rounded-2xl border px-4 py-3.5 interactive-card flex items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GradientIconTile gradient="linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%)" glow="rgba(14, 165, 233, 0.35)" size="md">
                    <AudioLines className="w-4 h-4" strokeWidth={2.2} />
                  </GradientIconTile>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">Live Voice Companion</div>
                    <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>Hands-free spoken assistant</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'sanctuary' as PillarKey, label: '3D Sanctuary', sub: 'Orb & space', Icon: Box, grad: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)' },
                { id: 'calendar' as PillarKey, label: 'Calendar', sub: 'Agenda & events', Icon: CalendarDays, grad: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)' },
                { id: 'docs' as PillarKey, label: 'Analyze Docs', sub: 'Scan reports', Icon: FileSearch, grad: 'linear-gradient(135deg, #0891b2 0%, #2563eb 100%)' },
                { id: 'decide' as PillarKey, label: 'Sort & Decide', sub: 'Weigh choices', Icon: Scale, grad: 'linear-gradient(135deg, #d97706 0%, #e11d48 100%)' },
                { id: 'layers' as PillarKey, label: 'Editable Layers', sub: 'SVG studio', Icon: Layers, grad: 'linear-gradient(135deg, #9333ea 0%, #4f46e5 100%)' },
                { id: 'settings' as PillarKey, label: 'Settings', sub: 'Cloud & themes', Icon: Settings, grad: 'linear-gradient(135deg, #475569 0%, #0f172a 100%)' },
              ].map(({ id, label, sub, Icon, grad }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPillar(id)}
                  className="rounded-2xl border p-3.5 text-left interactive-card flex flex-col gap-2.5 min-h-[96px]"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <GradientIconTile gradient={grad} glow="var(--accent-glow)" size="sm">
                    <Icon className="w-4 h-4" strokeWidth={2.2} />
                  </GradientIconTile>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{label}</div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>{sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* =================================================================== */}
      {/* DESKTOP WORKSPACE EXPERIENCE (md+): Full multi-column Bento         */}
      {/* =================================================================== */}
      <motion.div variants={containerV} initial="hidden" animate="show" className="hidden md:block space-y-6">
        {/* Hero Section */}
        <motion.section
          variants={itemV}
          className="hero-banner rounded-3xl border px-10 py-11 min-h-[248px] flex flex-row items-center justify-between gap-8"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          {/* Subtle atmospheric dot-grid overlay */}
          <div aria-hidden="true" className="hero-dot-grid pointer-events-none absolute inset-0 z-0" />

          <div className="relative z-10 flex flex-col items-start gap-5 max-w-xl w-full">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase tabular-nums" style={{ color: 'var(--accent)' }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                    boxShadow: '0 0 10px var(--accent-glow)',
                  }}
                />
                {formatDateShort(today)} {today.slice(0, 4)}
              </div>

              <h1 className="font-display text-5xl font-bold tracking-tight leading-[1.06] text-balance">
                {greeting},{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: 'linear-gradient(125deg, var(--accent) 0%, var(--accent-2) 100%)',
                  }}
                >
                  {firstName}
                </span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={() => onQuickLogLifeCare('urine')}
                aria-label="Log catheterisation"
                className="min-h-[46px] px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 accent-btn"
              >
                <Plus className="w-4 h-4" strokeWidth={2.6} />
                Log entry
              </button>
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Search everything"
                className="min-h-[46px] px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 interactive-card"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <Search className="w-4 h-4" style={{ color: 'var(--muted)' }} />
                Search
              </button>
            </div>
          </div>

          {/* Desktop sculptural time-of-day centerpiece */}
          <div aria-hidden="true" data-testid="desktop-hero-orb" className="relative z-10 flex items-center justify-center shrink-0 w-44 h-44">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border border-dashed"
              style={{ borderColor: 'color-mix(in srgb, var(--accent) 32%, transparent)' }}
            />
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="hero-orb-ring w-32 h-32 rounded-full flex flex-col items-center justify-center gap-1.5"
            >
              <GradientIconTile gradient={greetingGradient} glow="var(--accent-glow)" size="lg">
                <GreetingIcon className="w-6 h-6" strokeWidth={2.2} />
              </GradientIconTile>
              <span className="font-mono-num text-xs font-semibold tracking-tight" style={{ color: 'var(--text)' }}>
                {formatTime12(now.hm)}
              </span>
            </motion.div>
          </div>
        </motion.section>

        <motion.div variants={itemV} className="space-y-3">
          <DisclaimerBanner compact />
          {showBackupNudge && onDownloadBackup && (
            <div
              className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--accent)' }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">Back up your local LifeOS data</div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                  You are using local browser storage without cloud sync. Export a quick JSON snapshot to keep your diary, finance, and family records safe.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onDownloadBackup}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 accent-btn"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Backup
                </button>
                {onDismissBackupNudge && (
                  <button
                    type="button"
                    onClick={onDismissBackupNudge}
                    aria-label="Remind next week"
                    className="h-9 w-9 rounded-xl border flex items-center justify-center"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.div>

        {/* 4 Aggregate Pillar KPI Cards */}
        <motion.section variants={itemV} className="grid grid-cols-2 lg:grid-cols-4 gap-3.5" aria-label="Life summary">
          {/* 1. LifeCare */}
          <button
            type="button"
            onClick={() => onSelectPillar('lifecare')}
            className="group text-left rounded-2xl p-4 interactive-card flex flex-col justify-between min-h-[140px] life-hero-card"
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold flex items-center gap-2 text-white/95">
                <span className="w-8 h-8 rounded-xl bg-white/18 backdrop-blur-sm flex items-center justify-center border border-white/25">
                  <Activity className="w-4 h-4 text-white" strokeWidth={2.25} />
                </span>
                LifeCare Diary
              </span>
              <span className="w-7 h-7 rounded-full bg-white/92 text-[#0c291b] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.3} />
              </span>
            </div>
            <div className="mt-3 relative z-10">
              <div className="font-display text-2xl font-bold tabular-nums text-white drop-shadow-sm">
                {elapsedMin !== null
                  ? `${formatDurationMin(elapsedMin)} ago`
                  : lastCath
                  ? formatTime12(lastCath.when)
                  : 'No entry'}
              </div>
              <p className="text-xs mt-1 tabular-nums text-white/85">
                {todayStats.count > 0 ? `${todayStats.count} caths · ${todayStats.totalMl} ml today` : 'No entries today'}
                {overTarget ? ` · Over ${lifecare.settings.targetH}h` : ''}
              </p>
            </div>
          </button>

          {/* 2. Personal Finance */}
          <button
            type="button"
            onClick={() => onSelectPillar('finance')}
            className="group tinted-kpi-card kpi-finance text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[140px]"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--finance)' }}>
                <GradientIconTile gradient="linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)" glow="rgba(37, 99, 235, 0.35)" size="sm">
                  <Wallet className="w-4 h-4" strokeWidth={2.2} />
                </GradientIconTile>
                Personal Finance
              </span>
              <span className="text-[11px] font-medium tabular-nums" style={{ color: fin.unpaidBillsCount > 0 ? 'var(--leak)' : 'var(--muted)' }}>
                {fin.unpaidBillsCount > 0 ? `${fin.unpaidBillsCount} due` : 'Clear'}
              </span>
            </div>
            <div className="mt-3 relative z-10">
              <div className="font-display text-2xl font-bold font-mono-num">
                {formatMoney(fin.netWorth, lifehub.finance.currency)}
              </div>
              <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--muted)' }}>
                Month net: {formatMoney(fin.netCashflow, lifehub.finance.currency)}
              </p>
            </div>
          </button>

          {/* 3. Family Health */}
          <button
            type="button"
            onClick={() => onSelectPillar('family')}
            className="group tinted-kpi-card kpi-family text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[140px]"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--family)' }}>
                <GradientIconTile gradient="linear-gradient(135deg, #9333ea 0%, #ec4899 100%)" glow="rgba(147, 51, 234, 0.35)" size="sm">
                  <Users className="w-4 h-4" strokeWidth={2.2} />
                </GradientIconTile>
                Family Health
              </span>
              {alertsCount > 0 && (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--leak)' }}>
                  {alertsCount} due
                </span>
              )}
            </div>
            <div className="mt-3 relative z-10">
              <div className="font-display text-2xl font-bold tabular-nums">
                <CountUp value={lifehub.family.members.length} /> {lifehub.family.members.length === 1 ? 'member' : 'members'}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                {lifehub.family.records.length} records · {lifehub.family.medications.filter((m) => m.active).length} active meds
              </p>
            </div>
          </button>

          {/* 4. Daily Planner & Habits */}
          <button
            type="button"
            onClick={() => onSelectPillar('planner')}
            className="group tinted-kpi-card kpi-planner text-left rounded-2xl border p-4 interactive-card flex flex-col justify-between min-h-[140px]"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--dose)' }}>
                <GradientIconTile gradient="linear-gradient(135deg, #059669 0%, #14b8a6 100%)" glow="rgba(5, 150, 105, 0.35)" size="sm">
                  <Target className="w-4 h-4" strokeWidth={2.2} />
                </GradientIconTile>
                Focus &amp; Habits
              </span>
            </div>
            <div className="mt-3 relative z-10">
              <div className="font-display text-2xl font-bold tabular-nums">
                <CountUp value={openTasks.length} /> open {openTasks.length === 1 ? 'task' : 'tasks'}
              </div>
              <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--muted)' }}>
                {habitsDoneToday}/{lifehub.planner.habits.length} habits done today
              </p>
            </div>
          </button>
        </motion.section>

        {/* Visual Progress Row: 7-Day Hydration Bars + Daily Schedule Gauge */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch" aria-label="Weekly care analytics">
          <div className="lg:col-span-7">
            <WeeklyBarStrip
              title="7-Day Fluid Intake"
              subtitle={`Goal ${waterGoal} ml/day · Hatched bars have no entry recorded`}
              items={weeklyFluidBars}
            />
          </div>
          <div
            className="lg:col-span-5 rounded-2xl border p-5 flex flex-col justify-between gap-3 glass-surface"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold">Daily Schedule Gauge</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {todayStats.hasAnyEntry ? `Today (${formatDateShort(today)})` : 'No entries logged yet today'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPillar('calendar')}
                className="text-xs font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                Calendar
              </button>
            </div>
            <SemicircleGauge
              centerValue={routinePct}
              centerLabel="Routine logged"
              segments={[
                { key: 'sched', label: 'Routine', count: scheduledLogged, color: 'var(--accent)' },
                { key: 'extra', label: 'Extra', count: extraLogged, color: 'var(--urine)' },
                { key: 'rem', label: 'Unlogged', count: remainingSlots, color: 'var(--muted)', hatched: true },
              ]}
            />
          </div>
        </section>

        {/* Unified AI & Studio Launcher Strip */}
        <motion.section variants={itemV} className="grid grid-cols-1 lg:grid-cols-12 gap-3" aria-label="AI and workspace tools">
          <button
            type="button"
            onClick={() => onSelectPillar('chat')}
            className="lg:col-span-4 group text-left rounded-2xl border px-4 py-3.5 interactive-card flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <GradientIconTile gradient="linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)" glow="rgba(79, 70, 229, 0.35)" size="md">
                <MessageSquareText className="w-4 h-4" strokeWidth={2.2} />
              </GradientIconTile>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">AI Chat</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>Roles, diary Q&amp;A &amp; quick log</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" style={{ color: 'var(--accent)' }} />
          </button>

          <button
            type="button"
            onClick={() => onSelectPillar('voice')}
            className="lg:col-span-4 group text-left rounded-2xl border px-4 py-3.5 interactive-card flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <GradientIconTile gradient="linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%)" glow="rgba(14, 165, 233, 0.35)" size="md">
                <AudioLines className="w-4 h-4" strokeWidth={2.2} />
              </GradientIconTile>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Live Voice</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>Hands-free spoken companion</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" style={{ color: 'var(--accent)' }} />
          </button>

          <div
            className="lg:col-span-4 rounded-2xl border px-3.5 py-3 flex flex-col justify-center gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider px-0.5" style={{ color: 'var(--muted)' }}>
              Studio &amp; Tools
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'sanctuary' as PillarKey, label: '3D View', Icon: Box, color: 'var(--accent)' },
                { id: 'docs' as PillarKey, label: 'Docs', Icon: FileSearch, color: 'var(--docs)' },
                { id: 'decide' as PillarKey, label: 'Decide', Icon: Scale, color: 'var(--decide)' },
                { id: 'layers' as PillarKey, label: 'Layers', Icon: Layers, color: 'var(--layers)' },
              ].map(({ id, label, Icon, color }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPillar(id)}
                  className="min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors hover:border-[var(--accent)] active:scale-[0.97]"
                  style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color }} />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Main 2-Column Bento Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 columns: LifeCare today + Finance Cashflow */}
          <div className="lg:col-span-7 space-y-5">
            {/* LifeCare Today Card */}
            <section className="rounded-2xl border p-5 space-y-4 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold">LifeCare Today ({formatDateShort(today)})</h2>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {lastCath
                      ? `Last catheterisation at ${formatTime12(lastCath.when)} (${typeof lastCath.ml === 'number' ? `${lastCath.ml} ml` : 'ml not set'})`
                      : 'No catheterisation recorded yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPillar('lifecare')}
                  className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                >
                  Open LifeCare
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--urine)' }} className="font-semibold">Urine</span>
                  <div className="text-sm font-bold mt-1">{todayStats.count > 0 ? `${todayStats.count} · ${todayStats.totalMl} ml` : 'No entry'}</div>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--water)' }} className="font-semibold">Fluids</span>
                  <div className="text-sm font-bold mt-1">{todayStats.drinks.count > 0 ? `${todayStats.drinks.totalMl} ml` : 'No entry'}</div>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--leak)' }} className="font-semibold">Leaks</span>
                  <div className="text-sm font-bold mt-1">{todayStats.leaks.length > 0 ? `${todayStats.leaks.length} logged` : 'No entry'}</div>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span style={{ color: 'var(--dose)' }} className="font-semibold">Doses</span>
                  <div className="text-sm font-bold mt-1">{todayStats.doses.length > 0 ? `${todayStats.doses.length} taken` : 'No entry'}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onQuickLogLifeCare('water')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}>
                  <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--water)' }} /> + Drink
                </button>
                <button type="button" onClick={() => onQuickLogLifeCare('leak')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}>
                  <HeartPulse className="w-3.5 h-3.5" style={{ color: 'var(--leak)' }} /> + Leak
                </button>
                <button type="button" onClick={() => onOpenLifeCareRoute('report')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  Monthly PDF Report
                </button>
                <button type="button" onClick={() => onOpenLifeCareRoute('emergency')} className="min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5" style={{ borderColor: 'var(--border)', color: 'var(--leak)' }}>
                  <ShieldAlert className="w-3.5 h-3.5" /> Emergency Card
                </button>
              </div>
            </section>

            {/* Personal Finance Snapshot */}
            <section className="rounded-2xl border p-5 space-y-4 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold">Personal Finance Snapshot</h2>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Income vs expenses this month
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPillar('finance')}
                  className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--finance)' }}
                >
                  Open Finance
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-xs" style={{ color: 'var(--muted)' }}>Income</span>
                  <div className="text-sm font-bold font-mono-num mt-0.5" style={{ color: 'var(--dose)' }}>
                    {formatMoney(fin.monthlyIncome, lifehub.finance.currency)}
                  </div>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-xs" style={{ color: 'var(--muted)' }}>Expenses</span>
                  <div className="text-sm font-bold font-mono-num mt-0.5" style={{ color: 'var(--leak)' }}>
                    {formatMoney(fin.monthlyExpense, lifehub.finance.currency)}
                  </div>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
                  <span className="text-xs" style={{ color: 'var(--muted)' }}>Savings rate</span>
                  <div className="text-sm font-bold font-mono-num mt-0.5" style={{ color: fin.savingsRatePct !== null && fin.savingsRatePct >= 0 ? 'var(--dose)' : undefined }}>
                    {fin.savingsRatePct !== null ? `${fin.savingsRatePct >= 0 ? '+' : ''}${fin.savingsRatePct}%` : 'No entry'}
                  </div>
                </div>
              </div>

              {fin.monthlyIncome + fin.monthlyExpense > 0 && (() => {
                const totalFlow = fin.monthlyIncome + fin.monthlyExpense;
                const incPct = Math.round((fin.monthlyIncome / totalFlow) * 100);
                const expPct = 100 - incPct;
                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                      <span>Income {incPct}%</span>
                      <span>Expense {expPct}%</span>
                    </div>
                    <div className="h-3 rounded-full overflow-hidden flex gap-0.5 p-0.5" style={{ backgroundColor: 'var(--card-elevated)' }}>
                      {incPct > 0 && (
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full shimmer-bar"
                          style={{
                            width: `${incPct}%`,
                            transformOrigin: 'left',
                            backgroundImage: 'linear-gradient(90deg, var(--dose) 0%, var(--dose-2) 100%)',
                          }}
                        />
                      )}
                      {expPct > 0 && (
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full"
                          style={{
                            width: `${expPct}%`,
                            transformOrigin: 'left',
                            backgroundImage: 'linear-gradient(90deg, var(--leak) 0%, var(--leak-2) 100%)',
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })()}

              {fin.categoryBreakdown.length > 0 && (
                <div className="space-y-2.5">
                  {fin.categoryBreakdown.slice(0, 3).map((cat, idx) => (
                    <div key={cat.category} className="space-y-1 text-xs">
                      <div className="flex justify-between tabular-nums">
                        <span className="font-medium">{cat.category}</span>
                        <span className="font-mono-num">
                          {formatMoney(cat.spent, lifehub.finance.currency)}
                          {cat.limit ? ` / ${formatMoney(cat.limit, lifehub.finance.currency)}` : ''}
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card-elevated)' }}>
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.65, delay: 0.06 + idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, cat.pctOfLimit ?? 45)}%`,
                            transformOrigin: 'left',
                            backgroundImage: cat.overBudget
                              ? 'linear-gradient(90deg, var(--leak) 0%, var(--leak-2) 100%)'
                              : 'linear-gradient(90deg, var(--finance) 0%, var(--finance-2) 100%)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right 5 columns: Tasks, Habits & Family Alerts */}
          <div className="lg:col-span-5 space-y-5">
            {/* Today's Tasks */}
            <section className="rounded-2xl border p-5 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Priority Tasks</h2>
                <button type="button" onClick={() => onSelectPillar('planner')} className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  Manage all
                </button>
              </div>
              {lifehub.planner.tasks.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  No tasks yet. Add tasks in Focus &amp; Habits or load sample data in Settings.
                </p>
              ) : (
                <div className="space-y-2">
                  {lifehub.planner.tasks.slice(0, 4).map((t) => (
                    <motion.button
                      key={t.id}
                      type="button"
                      whileHover={{ x: 2 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => onToggleTask(t.id)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {t.done ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--dose)' }} strokeWidth={2.4} />
                        ) : (
                          <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                        )}
                        <span className={`text-xs font-medium truncate ${t.done ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium shrink-0" style={{ color: t.priority === 'High' && !t.done ? 'var(--leak)' : 'var(--muted)' }}>
                        {t.category}
                      </span>
                    </motion.button>
                  ))}
                </div>
              )}
            </section>

            {/* Daily Habits */}
            <section className="rounded-2xl border p-5 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Daily Habits</h2>
                <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                  {habitsDoneToday}/{lifehub.planner.habits.length} today
                </span>
              </div>
              {lifehub.planner.habits.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No habits tracked yet.</p>
              ) : (
                <div className="space-y-2">
                  {lifehub.planner.habits.map((h) => {
                    const done = h.completedDates.includes(today);
                    const streak = computeHabitStreak(h.completedDates, today);
                    return (
                      <motion.button
                        key={h.id}
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => onToggleHabitToday(h.id)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors"
                        style={{
                          backgroundColor: done ? 'var(--dose-soft)' : 'var(--card-elevated)',
                          borderColor: done ? 'var(--dose)' : 'var(--border)',
                        }}
                      >
                        <span className="text-xs font-medium truncate">{h.title}</span>
                        <span
                          className="text-[11px] font-semibold tabular-nums shrink-0 flex items-center gap-1"
                          style={{ color: done ? 'var(--dose)' : streak > 0 ? 'var(--urine)' : 'var(--muted)' }}
                        >
                          {streak > 0 && <Flame className="w-3.5 h-3.5" fill={done ? 'currentColor' : 'none'} />}
                          {done ? 'Done · ' : ''}{streak}d streak
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Family Health Overview */}
            <section className="rounded-2xl border p-5 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Family Health</h2>
                <button type="button" onClick={() => onSelectPillar('family')} className="text-xs font-semibold" style={{ color: 'var(--family)' }}>
                  Open records
                </button>
              </div>
              {lifehub.family.members.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No family members added yet.</p>
              ) : (
                <div className="space-y-2">
                  {lifehub.family.members.map((m) => {
                    const due = lifehub.family.vaccines.filter(
                      (v) => v.memberId === m.id && (v.status === 'Overdue' || v.status === 'Due soon')
                    ).length;
                    const initials = m.name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('') || 'FM';
                    return (
                      <motion.button
                        key={m.id}
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => onSelectPillar('family')}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors"
                        style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-sm"
                            style={{
                              background: `linear-gradient(135deg, ${m.color || '#7c3aed'} 0%, color-mix(in srgb, ${m.color || '#7c3aed'} 68%, #0f172a) 100%)`,
                            }}
                          >
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{m.name}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                              {m.relation}{m.bloodGroup ? ` · ${m.bloodGroup}` : ''}
                            </div>
                          </div>
                        </div>
                        {due > 0 && (
                          <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--leak)' }}>
                            {due} alert
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </motion.div>
    </>
  );
}
