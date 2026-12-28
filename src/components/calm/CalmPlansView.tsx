import { Route, ChevronRight, Sparkle } from 'lucide-react';
import { choices, views } from './ViewChoices';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import "./Plans.css";
import { Plane, ChartNoAxesCombined, Check, Clock, Flag, MapPin, Plus, SkipForward } from 'lucide-react';
import type { CalmLifeState, DailyRoutineItem } from '../../lib/calmLifeTypes';
import { getNextRoutineSuggestion, parseHmToMinutes } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

export function CalmPlansView({ calm, onUpdateCalm, toast }: Props) {
  const [subTabRaw, setSubTab] = useState<'goals' | 'routine' | 'trips' | 'review'>('goals');
  const subTabOpts=choices(calm,"plans");
  const subTab=subTabOpts.pick(subTabRaw);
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

  const [tripForm,setTripForm] = useState(false);
  const steps = calm.goals.flatMap(g=>g.milestones);
  const tabs = [
    {key:'goals',icon:Flag,label:'Goals',title:'Your next peak',detail:steps.filter(m=>m.done).length+' of '+steps.length+' milestones',pct:Math.round(100*steps.filter(m=>m.done).length/Math.max(1,steps.length))},
    {key:'routine',icon:Clock,label:'Routine',title:'Daily rhythm',detail:routineDoneCount+' of '+routines.length+' blocks done',pct:routinePct},
    {key:'trips',icon:Plane,label:'Trips',title:'On the horizon',detail:calm.trips.length+' saved trips'},
    {key:'review',icon:ChartNoAxesCombined,label:'Review',title:'Week in view',detail:calm.weekFocusCounts.reduce((a,b)=>a+b,0)+' focus sessions'}
  ] as const;
  const nextGoal=calm.goals.find(g=>g.milestones.some(m=>!m.done));
  const current=tabs.find(t=>t.key===subTab)!;
  return (
    <div className="summit space-y-4 pb-10" data-page={subTab}>
      <div className="summit-scene">
        <svg aria-hidden="true" viewBox="0 0 440 240" preserveAspectRatio="xMaxYMax slice">
          <defs>
            <linearGradient id="peakSky" x2="0" y2="1"><stop stopColor="#4858bc"/><stop offset=".42" stopColor="#f79795"/><stop offset=".65" stopColor="#ffce88"/></linearGradient>
            <path id="pine" d="M0 0l-5 13h3l-6 10h4l-7 12h22L4 23h4L2 13h3Z"/>
          </defs>
          <path fill="url(#peakSky)" d="M0 0H440V240H0Z"/>
          <g className="summit-stars" fill="#fff">{Array.from({length:22},(_,i)=><circle key={i} cx={i*73%440} cy={i*31%98} r={i%3*.65+.5}/>)}</g>
          <circle cx="333" cy="106" r="64" fill="#fff2a423"/><circle cx="333" cy="106" r="47" fill="#fff2a443"/><circle cx="333" cy="106" r="34" fill="#fff2b0"/>
          <path fill="#c26786" d="M0 160L135 87 224 153 289 90 350 149 440 76V240H0"/>
          <path fill="#73508e" d="M0 185L190 145 257 111 313 155 381 76 440 127V240H0"/>
          <path fill="#483977" d="M381 76L357 145 393 125 440 161V127Z"/>
          <path fill="#ffe4cd" d="M347 116L381 76 417 107 391 98 383 107 378 93 368 107 365 102Z"/>
          <path fill="#343064" d="M0 110L111 161 215 127 319 184 440 132V240H0"/>
          <path fill="#161d46" d="M0 187Q129 123 251 199T440 161V240H0"/>
          <g fill="#151c43">{[0,1,2,3,4,5,6,7,8].map(i=><use key={i} href="#pine" transform={`translate(${314+i*16} ${208-i*i*.86-(i%3)*12}) scale(${1+i*.11})`}/>)}</g>
          <path d="M190 241Q314 190 277 175T348 146L382 80" stroke="#ffdc91" strokeWidth="2" fill="none" strokeDasharray="5 6" className="peak-trail"/>
          <path d="M381 77V44" stroke="white" strokeWidth="2"/><path fill="#ff594f" d="M382 44L409 51 382 60Z"/>
          <g className="peak-balloon" transform="translate(267 50)">
            <path fill="#ffba61" d="M-4 17C-44-28 44-28 4 17Z"/><path fill="#f65365" d="M-2 17C-20-28 20-28 2 17Z"/><rect x="-4" y="20" width="8" height="6" rx="2" fill="#492852"/>
          </g>
        </svg>
        <div key={subTab}>
          <small>MY PLANS</small><h2>{current.title}</h2><p>{current.detail}</p>
          {'pct' in current && <div className="peak-track"><i style={{width:current.pct+'%'}}/><strong>{current.pct}%</strong></div>}
        </div>
      </div>
      <nav aria-label="Plan sections">{tabs.filter(t=>subTabOpts.has(t.key)).map(t=><button key={t.key} aria-pressed={subTab===t.key} onClick={()=>setSubTab(t.key)}><span><t.icon/></span>{t.label}</button>)}</nav>

      {subTab==='goals'&&nextGoal&&Reflect.get(calm.dashboardSections||{},'planNext')!==false&&
      <button className="route-next" onClick={()=>{setActiveGoalId(nextGoal.id);requestAnimationFrame(()=>document.getElementById('goal-detail')?.scrollIntoView({block:'center'}))}}>
        <Route/><span><small>NEXT MILESTONE · {nextGoal.title}</small>{nextGoal.milestones.find(m=>!m.done)?.title}</span><ChevronRight/>
      </button>}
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
          {/* Goal Switcher + Milestones */}
          <CalmCard>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Flag className="w-4 h-4 text-blue-600" />
                  My goals
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {calm.goals.length} goals · choose one to update milestones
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
                    <h3 id="goal-detail" className="text-base font-bold text-slate-900 dark:text-white">{activeGoal.title}</h3>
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
          <div className="md:col-span-2">
            <button className="peak-add" onClick={()=>setTripForm(!tripForm)}><Plus/>{tripForm?'Close form':'Plan a trip'}</button>
            {tripForm && <form className="peak-form" onSubmit={e=>{
              e.preventDefault();
              const data=new FormData(e.currentTarget);
              const location=String(data.get('location')).trim();
              if(!location)return;
              const trip={id:'trip-'+Date.now(),location,title:String(data.get('title')).trim()||location,date:String(data.get('date')),checklist:['Book travel','Confirm stay','Pack essentials'].map(label=>({id:label,label,done:false}))};
              onUpdateCalm(c=>({...c,trips:[trip,...c.trips]}));
              setTripForm(false);
            }}>
              <input name="location" placeholder="Destination" required/>
              <input name="title" placeholder="Trip name (optional)"/>
              <input type="date" aria-label="Departure date" name="date" required/>
              <button className="peak-add">Save trip</button>
            </form>}
          </div>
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
