import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Clock, Flag, MapPin, Plus, SkipForward } from 'lucide-react';
import type { CalmLifeState, DailyRoutineItem } from '../../lib/calmLifeTypes';
import { getNextRoutineSuggestion, parseHmToMinutes } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

export function CalmPlansView({ calm, onUpdateCalm, toast }: Props) {
  const [subTab, setSubTab] = useState<'goals' | 'routine' | 'trips' | 'review'>('goals');
  const [activeGoalId, setActiveGoalId] = useState(calm.goals[0]?.id ?? '');
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [msBurst, setMsBurst] = useState(0);
  const [newRoutineTitle, setNewRoutineTitle] = useState('');
  const [newRoutineTime, setNewRoutineTime] = useState('09:00');
  const [newRoutineRepeat, setNewRoutineRepeat] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const routines = calm.routineItems || [];
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const nextSuggestion = getNextRoutineSuggestion(routines, nowMinutes);
  const routineDoneCount = routines.filter((r) => r.status === 'completed').length;
  const routinePct = routines.length ? Math.round((routineDoneCount / routines.length) * 100) : 0;
  const missedRoutines = routines.filter(
    (r) => (r.status === 'pending' || r.status === 'postponed') && parseHmToMinutes(r.time) < nowMinutes - 15
  );

  const updateRoutine = (id: string, patch: Partial<DailyRoutineItem>) => {
    onUpdateCalm((c) => ({
      ...c,
      routineItems: (c.routineItems || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const postponeRoutine30m = (r: DailyRoutineItem) => {
    const mins = (parseHmToMinutes(r.time) + 30) % (24 * 60);
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    updateRoutine(r.id, { time: `${hh}:${mm}`, status: 'postponed' });
    toast(`Postponed "${r.title}" to ${hh}:${mm}`);
  };

  const addRoutineItem = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newRoutineTitle.trim();
    if (!title) return;
    const item: DailyRoutineItem = {
      id: `rt-${Date.now()}`,
      title,
      kind: 'other',
      time: newRoutineTime,
      status: 'pending',
      repeat: newRoutineRepeat,
    };
    onUpdateCalm((c) => ({ ...c, routineItems: [...(c.routineItems || []), item] }));
    setNewRoutineTitle('');
    toast('Added routine block');
  };

  const activeGoal = calm.goals.find((g) => g.id === activeGoalId) || calm.goals[0];

  const goalPct = (g: CalmLifeState['goals'][number]) => {
    const done = g.milestones.filter((m) => m.done).length;
    return Math.round((done / Math.max(1, g.milestones.length)) * 100);
  };

  const overallPct = Math.round(
    calm.goals.reduce((s, g) => s + goalPct(g), 0) / Math.max(1, calm.goals.length)
  );

  const toggleMilestone = (goalId: string, msId: string) => {
    const goal = calm.goals.find((g) => g.id === goalId);
    const ms = goal?.milestones.find((m) => m.id === msId);
    if (ms && !ms.done) setMsBurst((b) => b + 1);
    onUpdateCalm((c) => ({
      ...c,
      goals: c.goals.map((g) =>
        g.id !== goalId
          ? g
          : {
              ...g,
              milestones: g.milestones.map((m) => (m.id === msId ? { ...m, done: !m.done } : m)),
            }
      ),
    }));
  };

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newGoalTitle.trim();
    if (!title) return;
    const id = `g-${Date.now()}`;
    onUpdateCalm((c) => ({
      ...c,
      goals: [
        ...c.goals,
        {
          id,
          title,
          label: title.slice(0, 16),
          category: 'Health',
          color: '#2563eb',
          milestones: [
            { id: `ms-${Date.now()}-1`, title: 'Start first step', done: false },
            { id: `ms-${Date.now()}-2`, title: 'Midway check-in', done: false },
            { id: `ms-${Date.now()}-3`, title: 'Complete goal', done: false },
          ],
        },
      ],
    }));
    setActiveGoalId(id);
    setNewGoalTitle('');
    toast('New goal planted on the mountain!');
  };

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const maxMs = Math.max(4, ...calm.monthlyMilestones);

  return (
    <div className="space-y-5 pb-10">
      <CalmSectionHeader
        title="Your year, step by step"
        subtitle="What you want to achieve: goals as flags up the mountain, trips on postcards, and calm milestones."
        right={
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {calm.trips[0]?.location || 'Goa'} trip in 22 days
            </span>
          </div>
        }
      />

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-fit">
        {([
          { k: 'goals', label: `Goals (${calm.goals.length})` },
          { k: 'routine', label: `Daily Routine (${routines.length})` },
          { k: 'trips', label: `Trips & events (${calm.trips.length})` },
          { k: 'review', label: 'Weekly review' },
        ] as const).map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setSubTab(t.k)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              subTab === t.k ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
      {subTab === 'goals' && (
        <motion.div
          key="plans-goals"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          {/* Scenic Mountain Climb SVG */}
          <div className="calm-card overflow-hidden p-0 border-sky-200/70 dark:border-slate-700">
            <div className="relative h-56 sm:h-64 bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950">
              <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-white/85 dark:bg-slate-900/80 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-sm tabular-nums">
                {overallPct}% of the way up
              </div>
              <svg viewBox="0 0 900 260" preserveAspectRatio="none" className="w-full h-full">
                {/* Drifting clouds */}
                <g className="animate-cloud" opacity="0.82">
                  <ellipse cx="210" cy="64" rx="46" ry="14" fill="#ffffff" />
                  <ellipse cx="235" cy="58" rx="26" ry="11" fill="#ffffff" />
                </g>
                <g className="animate-cloud" opacity="0.7" style={{ animationDelay: '-5s' }}>
                  <ellipse cx="780" cy="56" rx="38" ry="12" fill="#ffffff" />
                </g>
                {/* Back ridge */}
                <path d="M0 240 L210 120 L380 185 L590 70 L900 220 L900 260 L0 260 Z" fill="#cbd5e1" opacity="0.55" />
                {/* Main peak */}
                <path d="M0 260 L150 205 L430 140 L690 48 L900 180 L900 260 Z" fill="#6366f1" opacity="0.78" />
                {/* Snow cap */}
                <path d="M625 71 L690 48 L745 82 L712 89 L690 74 L662 92 Z" fill="#ffffff" />
                {/* Front green hills */}
                <path d="M0 260 L0 218 Q 220 180 480 215 T 900 205 L900 260 Z" fill="#10b981" opacity="0.9" />
                {/* Tiny basecamp cottage with rising chimney smoke */}
                <g transform="translate(86, 212)">
                  <rect x="4" y="-12" width="4" height="8" rx="1" fill="#9a3412" />
                  <circle cx="6" cy="-16" r="3.2" fill="#ffffff" opacity="0.65" className="animate-smoke" />
                  <circle cx="6" cy="-16" r="2.8" fill="#ffffff" opacity="0.55" className="animate-smoke" style={{ animationDelay: '-1.4s' }} />
                  <circle cx="6" cy="-16" r="2.4" fill="#ffffff" opacity="0.45" className="animate-smoke" style={{ animationDelay: '-2.8s' }} />
                  <rect x="-10" y="0" width="20" height="14" rx="2" fill="#fef3c7" />
                  <polygon points="-13,0 0,-11 13,0" fill="#ec4899" />
                  <rect x="-2.5" y="6" width="5" height="8" rx="1" fill="#78350f" />
                </g>
                {/* Animated marching dotted path */}
                <path
                  d="M98 224 Q 260 198 370 165 T 555 110 T 690 54"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4"
                  strokeDasharray="10 8"
                  strokeLinecap="round"
                  className="animate-path-flow"
                />
                {/* Goal flags fluttering gently */}
                {calm.goals.slice(0, 4).map((g, i) => {
                  const pct = goalPct(g);
                  const pts = [
                    { x: 265, y: 186 },
                    { x: 405, y: 152 },
                    { x: 525, y: 118 },
                    { x: 645, y: 74 },
                  ];
                  const pt = pts[i] || pts[0];
                  return (
                    <g
                      key={g.id}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      className="cursor-pointer"
                      onClick={() => setActiveGoalId(g.id)}
                    >
                      <line x1="0" y1="0" x2="0" y2="-36" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
                      <path
                        d="M0 -36 L26 -27 L0 -18 Z"
                        fill={g.color}
                        className="animate-flag"
                        style={{ animationDelay: `${i * -0.45}s` }}
                      />
                      <rect x="-48" y="-59" width="96" height="20" rx="10" fill="rgba(255,255,255,0.95)" />
                      <text x="0" y="-45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
                        {pct}% · {g.label.slice(0, 12)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Goal Switcher + Milestones */}
          <CalmCard>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Flag className="w-4 h-4 text-blue-600" />
                  Goals 2027
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {calm.goals.length} goals · tap a flag or tab to check off milestones
                </p>
              </div>
              <form onSubmit={addGoal} className="flex gap-2">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="New goal..."
                  className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-full bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
              {calm.goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGoalId(g.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    activeGoal?.id === g.id
                      ? 'text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                  style={activeGoal?.id === g.id ? { backgroundColor: g.color } : undefined}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {activeGoal && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{activeGoal.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {goalPct(activeGoal)}% complete · {activeGoal.category}
                    </p>
                  </div>
                  <ProgressRing value={goalPct(activeGoal)} max={100} size={48} stroke={5} color={activeGoal.color}>
                    <span className="font-mono-num text-[11px] font-bold">{goalPct(activeGoal)}%</span>
                  </ProgressRing>
                </div>
                <div className="relative divide-y divide-slate-100 dark:divide-slate-800">
                  <ConfettiBurst trigger={msBurst} count={14} radius={52} />
                  {activeGoal.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(activeGoal.id, m.id)}
                      className="w-full py-2.5 flex items-center gap-3 text-left cursor-pointer group"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                          m.done
                            ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                            : 'border-slate-300 dark:border-slate-600 group-hover:border-blue-500 group-hover:scale-110'
                        }`}
                      >
                        {m.done && <Check className="w-3 h-3" />}
                      </span>
                      <span className={`text-sm transition-colors ${m.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>
                        {m.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CalmCard>

          {/* At a glance + Milestones chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <CalmCard>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-4">
                At a glance
              </h2>
              <div className="space-y-3.5">
                {calm.goals.map((g) => {
                  const pct = goalPct(g);
                  const done = g.milestones.filter((m) => m.done).length;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveGoalId(g.id)}
                      className="w-full flex items-center gap-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded-2xl transition-colors cursor-pointer"
                    >
                      <ProgressRing value={pct} max={100} size={46} stroke={4} color={g.color}>
                        <span className="font-mono-num text-[11px] font-bold">{pct}%</span>
                      </ProgressRing>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{g.title}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {done} of {g.milestones.length} milestones
                        </div>
                      </div>
                      <div className="w-20 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </CalmCard>

            <CalmCard>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-1">
                Milestones this year
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Bars: ticked each month · total {calm.monthlyMilestones.reduce((s, n) => s + n, 0)}
              </p>
              <div className="grid grid-cols-12 gap-1.5 items-end h-40">
                {calm.monthlyMilestones.map((n, i) => (
                  <div key={i} className="flex flex-col items-center gap-1 h-full justify-end group">
                    <div
                      className="w-full rounded-t-lg animate-bar-rise transition-transform duration-200 group-hover:scale-x-110"
                      style={{
                        height: `${Math.max(12, (n / maxMs) * 100)}%`,
                        backgroundColor: i === 11 ? '#ec4899' : '#8b5cf6',
                        opacity: i === 11 ? 1 : 0.78,
                        animationDelay: `${i * 45}ms`,
                      }}
                      title={`${months[i]}: ${n}`}
                    />
                    <span className="text-[10px] text-slate-400">{months[i].slice(0, 1)}</span>
                  </div>
                ))}
              </div>
            </CalmCard>
          </div>
        </motion.div>
      )}

      {subTab === 'routine' && (
        <motion.div
          key="plans-routine"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <CalmCard className="flex items-center gap-4">
              <ProgressRing value={routinePct} max={100} size={62} stroke={6} color="#10b981">
                <span className="font-mono-num text-xs font-bold">{routinePct}%</span>
              </ProgressRing>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Routine Completion</h2>
                <p className="text-xs text-slate-500">
                  {routineDoneCount} of {routines.length} done · {missedRoutines.length} overdue
                </p>
              </div>
            </CalmCard>

            <CalmCard className="md:col-span-2 bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/35 dark:to-slate-900 border-blue-200/70 dark:border-blue-800/60">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Suggested Next Activity
              </p>
              {nextSuggestion ? (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {nextSuggestion.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Scheduled {nextSuggestion.time} · repeats {nextSuggestion.repeat} (flexible pace)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateRoutine(nextSuggestion.id, { status: 'completed' })}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => postponeRoutine30m(nextSuggestion)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      +30m
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                  All daily routine blocks are completed! Rest well.
                </p>
              )}
            </CalmCard>
          </div>

          <CalmCard>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Flexible Daily Routine
                </h2>
                <p className="text-xs text-slate-500">
                  Health routines can take longer — postpone, reschedule, skip, repeat, or add notes anytime.
                </p>
              </div>
              <form onSubmit={addRoutineItem} className="flex flex-wrap gap-2">
                <input
                  value={newRoutineTitle}
                  onChange={(e) => setNewRoutineTitle(e.target.value)}
                  placeholder="Add routine block..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="time"
                  value={newRoutineTime}
                  onChange={(e) => setNewRoutineTime(e.target.value)}
                  className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <select
                  value={newRoutineRepeat}
                  onChange={(e) => setNewRoutineRepeat(e.target.value as 'daily' | 'weekly' | 'monthly')}
                  className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {[...routines]
                .sort((a, b) => parseHmToMinutes(a.time) - parseHmToMinutes(b.time))
                .map((r) => {
                  const isMissed =
                    (r.status === 'pending' || r.status === 'postponed') &&
                    parseHmToMinutes(r.time) < nowMinutes - 15;
                  return (
                    <div key={r.id} className="py-3 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="time"
                            value={r.time}
                            onChange={(e) => updateRoutine(r.id, { time: e.target.value })}
                            className="font-mono-num text-xs font-semibold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 shrink-0"
                            title="Reschedule time"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-sm font-medium ${
                                  r.status === 'completed'
                                    ? 'line-through text-slate-400'
                                    : r.status === 'skipped'
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {r.title}
                              </span>
                              {isMissed && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                                  Missed
                                </span>
                              )}
                              {r.status === 'postponed' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                  Postponed
                                </span>
                              )}
                              {r.status === 'skipped' && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                                  Skipped
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          <select
                            value={r.repeat}
                            onChange={(e) =>
                              updateRoutine(r.id, { repeat: e.target.value as 'daily' | 'weekly' | 'monthly' })
                            }
                            className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                            aria-label="Repeat frequency"
                          >
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateRoutine(r.id, { status: r.status === 'completed' ? 'pending' : 'completed' })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              r.status === 'completed'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                          >
                            <Check className="w-3 h-3" /> {r.status === 'completed' ? 'Done' : 'Complete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => postponeRoutine30m(r)}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
                          >
                            +30m
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRoutine(r.id, { status: 'skipped' })}
                            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <SkipForward className="w-3 h-3" /> Skip
                          </button>
                        </div>
                      </div>
                      <input
                        value={r.notes || ''}
                        onChange={(e) => updateRoutine(r.id, { notes: e.target.value })}
                        placeholder="Add optional note..."
                        className="w-full sm:max-w-md px-2.5 py-1 rounded-lg bg-slate-50/70 dark:bg-slate-900/50 border border-transparent focus:border-slate-200 dark:focus:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 outline-none"
                      />
                    </div>
                  );
                })}
            </div>
          </CalmCard>
        </motion.div>
      )}

      {subTab === 'trips' && (
        <motion.div
          key="plans-trips"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {calm.trips.map((tr) => (
            <CalmCard key={tr.id}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <MapPin className="w-3.5 h-3.5" /> {tr.location}
                  </span>
                  <h3 className="font-serif-editorial text-2xl font-medium text-slate-900 dark:text-white mt-1">
                    {tr.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">{tr.date}</p>
                </div>
              </div>
              {tr.note && <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">{tr.note}</p>}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {tr.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateCalm((c) => ({
                        ...c,
                        trips: c.trips.map((x) =>
                          x.id !== tr.id
                            ? x
                            : {
                                ...x,
                                checklist: x.checklist.map((ci) =>
                                  ci.id === item.id ? { ...ci, done: !ci.done } : ci
                                ),
                              }
                        ),
                      }))
                    }
                    className="w-full py-2 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        item.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`text-sm ${item.done ? 'line-through text-slate-400' : ''}`}>{item.label}</span>
                  </button>
                ))}
              </div>
            </CalmCard>
          ))}
        </motion.div>
      )}

      {subTab === 'review' && (
        <motion.div
          key="plans-review"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
        <CalmCard>
          <h2 className="font-serif-editorial text-2xl font-medium text-slate-900 dark:text-white mb-2">
            Weekly reflection
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
            A calm 5-minute check-in on what worked this week and what matters next.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-4">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Goal progress</div>
              <div className="font-mono-num text-3xl font-bold mt-1">
                <AnimatedNumber value={overallPct} format={(n) => `${Math.round(n)}%`} />
              </div>
              <div className="text-xs text-slate-500 mt-1">Across {calm.goals.length} active goals</div>
            </div>
            <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 p-4">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">Focus sessions</div>
              <div className="font-mono-num text-3xl font-bold mt-1">
                <AnimatedNumber value={calm.weekFocusCounts.reduce((s, n) => s + n, 0)} />
              </div>
              <div className="text-xs text-slate-500 mt-1">Logged this week</div>
            </div>
            <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/30 p-4">
              <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">Tasks completed</div>
              <div className="font-mono-num text-3xl font-bold mt-1">
                {calm.tasks.filter((t) => t.done).length}/{calm.tasks.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">On today&apos;s list</div>
            </div>
          </div>
        </CalmCard>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
