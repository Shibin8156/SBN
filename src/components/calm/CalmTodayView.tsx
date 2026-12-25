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
  ListChecks, MapPin, CalendarDays, ChartPie, VolumeX, Flower2, Box, ArrowUpRight, X,
  Timer,
  Volume2,
  Wallet,
  Wind,
} from 'lucide-react';
import type { CalmDayBlock, CalmLifeState, CalmTabKey, DashboardSectionKey, MoodLevel } from '../../lib/calmLifeTypes';
import { computeDashboardCompletion } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, ConfettiBurst, ProgressRing, formatHourLabel } from './CalmPrimitives';
import { LakeScene } from './LakeScene';
import { MetricArt } from './MetricArt';
import './LifeToday.css';

function jumpTo(id: string) {
  const target = document.getElementById(id);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  target?.querySelector('button')?.focus({ preventScroll: true });
}

function Breeze({ toast }: Pick<Props, 'toast'>) {
  const audio = React.useRef<AudioContext | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => { void audio.current?.close(); }, []);

  const toggleBreeze = async () => {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
      setPlaying(false);
      return;
    }
    try {
      const context = new AudioContext();
      audio.current = context;
      await context.resume();
      if (audio.current !== context) return;
      // Filter white noise to create a gentle wind, without any audio downloads.
      const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() - 0.5) * (0.65 + 0.25 * Math.sin(i * Math.PI * 2 / data.length));
      }
      const wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 580;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, context.currentTime + 1);
      wind.connect(filter).connect(gain).connect(context.destination);
      wind.start();
      setPlaying(true);
    } catch {
      void audio.current?.close();
      audio.current = null;
      toast('Ambient sound is unavailable in this browser.');
    }
  };

  return (
    <button type="button" onClick={toggleBreeze} aria-label="Ambient sound" aria-pressed={playing}
      title={playing ? 'Mute breeze' : 'Play a gentle breeze'}>
      {playing ? <Volume2 /> : <VolumeX />}
    </button>
  );
}

function Metric({ kind, label, value, goal, onClick, hint, children }: {
  kind: React.ComponentProps<typeof MetricArt>['kind'];
  label: string;
  value: number;
  goal: number;
  onClick: () => void;
  hint: string;
  children?: React.ReactNode;
}) {
  const money = kind === 'budget';
  const percent = goal > 0 ? Math.min(100, Math.max(0, 100 * value / goal)) : 0;
  return (
    <button type="button" className={`life-metric life-${kind}`} onClick={onClick} title={hint}
      aria-label={`${label}, ${value} of ${goal}. ${hint}`}>
      {children}
      <span className="life-art"><MetricArt kind={kind} /></span>
      <span className="life-metric-info">
        <span>{label}</span>
        <span className="life-figures">
          <b>{money && '$'}<AnimatedNumber value={value} format={v => Math.round(v).toLocaleString('en-US')} /></b>
          <span>/ {money && '$'}{goal.toLocaleString('en-US')}</span>
        </span>
      </span>
      <span className="life-metric-icon">{kind === 'water' ? <Plus /> : <ArrowUpRight />}</span>
      <span className="life-meter"><span style={{ width: `${percent}%` }} /></span>
    </button>
  );
}

function Schedule({ blocks, onCalendar, nowHour }: {
  blocks: CalmDayBlock[];
  onCalendar: () => void;
  nowHour: number;
}) {
  const [activeId, setActiveId] = useState('');
  const [dial, setDial] = useState(false);
  const sorted = [...blocks].sort((a, b) => a.startHour - b.startHour);
  const current = sorted.find(b => !b.done && nowHour < b.startHour + b.durationHours);
  const selected = sorted.find(b => b.id === activeId) ?? current ?? sorted[0];
  const planned = sorted.reduce((time, b) => time + b.durationHours, 0);
  const finished = sorted.filter(b => b.done || b.startHour + b.durationHours <= nowHour);
  const elapsed = finished.reduce((time, b) => time + b.durationHours, 0);
  const duration = (hours: number) => {
    const minutes = Math.round(hours * 60);
    return [minutes >= 60 && `${Math.floor(minutes / 60)}h`, minutes % 60 > 0 && `${minutes % 60}m`].filter(Boolean).join(' ') || '0m';
  };

  return (
    <CalmCard className="life-schedule">
      <div className="life-section-heading">
        <h2><CalendarDays /> Schedule</h2>
        <div className="life-controls">
          <button type="button" aria-label="Day dial" title="Day dial" aria-pressed={dial} onClick={() => setDial(v => !v)}><ChartPie /></button>
          <button type="button" onClick={onCalendar}>Calendar <ArrowUpRight /></button>
        </div>
      </div>
      {!sorted.length && <p className="life-empty">No time blocks planned today.</p>}
      {dial && selected && (
        <div className="life-dial">
          <svg viewBox="0 0 180 180" aria-label="24-hour schedule">
            <circle cx="90" cy="90" r="74" stroke="var(--life-border)" strokeWidth="11" fill="none" />
            {sorted.map(b => (
              <circle key={b.id} fill="none" r="74" cx="90" cy="90" pathLength={24}
                stroke={b.color} strokeWidth={b === selected ? 17 : 11}
                strokeDasharray={`${b.durationHours} 24`}
                transform={`rotate(${b.startHour * 15 - 90} 90 90)`}
                role="button" tabIndex={0} aria-pressed={b === selected} aria-label={b.title}
                onClick={() => setActiveId(b.id)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveId(b.id);
                  }
                }} />
            ))}
            <text x="90" y="88" textAnchor="middle">{duration(planned)}</text>
            <text x="90" y="109" textAnchor="middle" fontSize="12">planned</text>
          </svg>
          <div>
            <strong>{selected.title}</strong>
            <p>{formatHourLabel(selected.startHour)} – {formatHourLabel(selected.startHour + selected.durationHours)}</p>
            <p>{duration(elapsed)} finished</p>
            <p>{duration(Math.max(0, 16 - planned))} free in a 16h day</p>
          </div>
        </div>
      )}
      <div className="life-blocks">
        {sorted.map(b => (
          <button type="button" key={b.id} aria-pressed={selected === b}
            onClick={() => setActiveId(b.id)} style={{ '--block-color': b.color } as React.CSSProperties}>
            <span className="life-clock">{formatHourLabel(b.startHour)}</span>
            <span className="life-dot" />
            <span className="life-event">
              <span><b>{b.title}</b>
                <small>{b.category}{b.location && ' · ' + b.location}
                  {selected === b && ' · Until ' + formatHourLabel(b.startHour + b.durationHours)}
                </small>
              </span>
              <span>{b.done ? <CheckCircle2 size={17} /> : duration(b.durationHours)}</span>
            </span>
          </button>
        ))}
      </div>
      {sorted.length > 0 && <p className="life-tally">{duration(planned)} planned · {sorted.length - finished.length} blocks left</p>}
    </CalmCard>
  );
}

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

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [focusMode, setFocusMode] = useState<25 | 50>(25);
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [doneAttention, setDoneAttention] = useState<Record<string, boolean>>({});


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

  const todayIso = new Date().toISOString().slice(0,10);
  const [paused,setPaused]=useState(false);
  const [taskFilter,setTaskFilter]=useState<'All'|'Open'|'Done'>('All');
  const [addingTask,setAddingTask]=useState(false);
  const [clock,setClock]=useState(()=>new Date());
  useEffect(()=>{
    const id=window.setInterval(()=>setClock(new Date()),60000);
    return ()=>window.clearInterval(id);
  },[]);
  const greeting=clock.getHours()<12?'Good morning':clock.getHours()<18?'Good afternoon':'Good evening';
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

  const topThree = calm.tasks.filter((t) => t.topThree);
  const laterToday = calm.tasks.filter((t) => !t.topThree);
  const doneCount = calm.tasks.filter((t) => t.done).length;

  const topLeft = topThree.filter((t) => !t.done).length;
  const habitsDoneToday = calm.habits.filter((h) => h.weekDone[6]).length;

  const spentToday = calm.receipts.reduce((s, r) => s + r.amount, 0);
  const leftToday = Math.max(0, calm.dailyBudget - spentToday);

  const currentBook = calm.books.find((b) => b.status === 'reading') || calm.books[0];
  const bookPct = currentBook ? Math.round((currentBook.currentPage / Math.max(1, currentBook.pages)) * 100) : 0;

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
    setNewTaskTitle(''); setTaskFilter('All'); setAddingTask(false);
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





  const attentionItems = [
    { id: 'att1', label: 'Water Minty', meta: '1 day late', action: 'Watered', color: '#10b981' },
    { id: 'att2', label: 'Water Fernanda', meta: '1 day late', action: 'Watered', color: '#10b981' },
    { id: 'att3', label: `Phone · $${calm.bills.find((b) => !b.paid)?.amount ?? 28}`, meta: 'Due in 2 days', action: 'Mark as paid', color: '#f59e0b' },
    { id: 'att4', label: 'Book the boiler service', meta: 'House', action: 'Done', color: '#3b82f6' },
    { id: 'att5', label: 'Call Leo', meta: '7 days since you spoke', action: 'Called', color: '#ec4899' },
  ];

  const daysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const outstanding = calm.tasks.length - doneCount;
  const firstName = calm.profileName.trim().split(/\s+/)[0];
  const upcomingTrip = calm.trips.filter(t => t.date >= todayIso).sort((a, b) => a.date.localeCompare(b.date))[0];
  const unpaid = calm.bills.filter(b => !b.paid);
  const shownTasks = [...topThree, ...laterToday].filter(t =>
    taskFilter === 'All' || (taskFilter === 'Open' ? !t.done : t.done)
  );

  return (
    <div className="life-today">
      <section className={`life-hero${paused ? ' is-still' : ''}`}>
        <LakeScene />
        <div className="life-welcome">
          {sectionOn('completionPct') && (
            <button type="button" className="life-completion" onClick={() => jumpTo('life-habits')}
              title={`${completion.done} of ${completion.total} tasks, habits and routine items done. View habits`}>
              <ProgressRing value={completion.pct} max={100} size={23} stroke={3}
                color="#ffdb88" trackColor="rgba(255,255,255,.25)" />
              <span>{completion.pct}% complete</span>
              <span className="life-hero-rule" />
              <span>{habitsDoneToday}/{calm.habits.length} habits</span>
            </button>
          )}
          <h1>{greeting}{firstName && <>, <em>{firstName}</em></>}</h1>
          {sectionOn('tasks') && (
            <p>{outstanding
              ? `You have ${outstanding} ${outstanding === 1 ? 'task' : 'tasks'} left${topLeft ? `, including ${topLeft} ${topLeft === 1 ? 'priority' : 'priorities'}` : ' for today'}.`
              : calm.tasks.length ? 'All your tasks are done for today.' : 'Your task list is clear for today.'}</p>
          )}
          <div className="life-intents">
            <button type="button" onClick={() => {
              if (!focusRunning) setFocusRunning(true);
              jumpTo('life-focus');
            }}>
              {focusRunning ? <Timer /> : <Play fill="currentColor" />}
              {focusRunning ? `${focusMm}:${focusSs}` : focusSeconds < focusTotal ? 'Resume focus' : 'Start focus'}
            </button>
            <button type="button" onClick={() => onNavigateTab('plans')}><ListChecks /> Daily routine</button>
          </div>
        </div>
        <div className="life-ambience">
          <button type="button" className="life-motion-toggle" onClick={() => setPaused(v => !v)}
            aria-label={paused ? 'Play animation' : 'Pause animation'} title={paused ? 'Play animation' : 'Pause animation'}>
            {paused ? <Play /> : <Pause />}
          </button>
          <Breeze toast={toast} />
          <button type="button" onClick={() => onNavigateTab('journal')} aria-label="Focus garden" title="Focus garden"><Flower2 /></button>
          {onOpen3DWorld && (
            <button type="button" onClick={onOpen3DWorld} aria-label="Open 3D World" title="Open 3D World"><Box /></button>
          )}
        </div>
      </section>

      <div className="life-overview">
        <h2>Daily overview</h2>
        <button type="button" onClick={() => setShowCustomize(v => !v)} aria-expanded={showCustomize}>
          <SlidersHorizontal /> Customize
        </button>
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
                  key={item.key} aria-pressed={on}
                  type="button"
                  onClick={() => toggleSection(item.key)}
                  className={`px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                    on
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                      : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-900 dark:border-slate-800'
                  }`}
                >
                  <span className="break-words">{item.label}</span>
                  <span className="text-[10px] font-bold">{on ? 'ON' : 'OFF'}</span>
                </button>
              );
            })}
          </div>
        </CalmCard>
      )}

      <div className="life-metrics">
        {sectionOn('waterStatus') && (
          <Metric kind="water" value={calm.waterGlasses} goal={calm.waterGoalGlasses} label="Water"
            hint="Add a glass of water" onClick={() => { onAddWaterGlass(); setWaterBurst(b => b + 1); }}>
            <ConfettiBurst trigger={waterBurst} count={12} radius={41} />
          </Metric>
        )}
        <Metric kind="steps" value={calm.stepsToday} goal={calm.stepsGoal} label="Steps"
          hint="View wellness" onClick={() => onNavigateTab('health', 'wellness')} />
        <Metric kind="reading" value={currentBook?.currentPage ?? 0} goal={currentBook?.pages ?? 0} label="Reading"
          hint={currentBook ? `${currentBook.title} · ${bookPct}% read` : 'Open reading'} onClick={() => onNavigateTab('reading')} />
        {sectionOn('upcomingBills') && (
          <Metric kind="budget" value={Math.round(leftToday)} goal={calm.dailyBudget} label="Budget left"
            hint="View money and bills" onClick={() => onNavigateTab('money')} />
        )}
      </div>

      {(sectionOn('tasks') || sectionOn('schedule')) && (
        <div className="life-columns">
          {sectionOn('tasks') && (
            <CalmCard id="life-tasks">
              <div className="life-section-heading">
                <h2><ListChecks /> My tasks</h2>
                <button type="button" className="life-add" aria-label="Add task" aria-expanded={addingTask}
                  onClick={() => setAddingTask(v => !v)}>{addingTask ? <X /> : <Plus />}</button>
              </div>
              <div className="life-task-tools">
                <div className="life-filters" role="group" aria-label="Filter tasks">
                  {(['All', 'Open', 'Done'] as const).map(filter => (
                    <button key={filter} type="button" aria-pressed={taskFilter === filter}
                      onClick={() => setTaskFilter(filter)}>{filter}</button>
                  ))}
                </div>
                <span className="life-tally">{doneCount}/{calm.tasks.length} done</span>
              </div>
              {addingTask && (
                <form onSubmit={addTask} className="life-add-form">
                  <input type="text" autoFocus required value={newTaskTitle}
                    onKeyDown={e => { if (e.key === 'Escape') setAddingTask(false); }}
                    onChange={e => setNewTaskTitle(e.target.value)} aria-label="New task" placeholder="What needs doing?" />
                  <button type="submit" disabled={!newTaskTitle.trim()}>Add</button>
                </form>
              )}
              <div className="life-task-list">
                <ConfettiBurst trigger={topBurst} count={14} radius={54} />
                {shownTasks.map(task => (
                  <button key={task.id} type="button" role="checkbox" aria-checked={task.done}
                    onClick={() => toggleTask(task.id)}>
                    <span className="life-check">{task.done && <Check />}</span>
                    <span className="life-task-name">{task.title}</span>
                    {task.topThree && <Star fill="currentColor" aria-label="Priority" />}
                    <span className="life-duration">{task.durationLabel}</span>
                    <span className="life-category" data-category={task.category}>{task.category}</span>
                  </button>
                ))}
                {!shownTasks.length && (
                  <p className="life-empty">{taskFilter === 'Done' ? 'No completed tasks yet.' : 'Your list is clear.'}</p>
                )}
              </div>
            </CalmCard>
          )}
          {sectionOn('schedule') && (
            <Schedule blocks={calm.dayBlocks} onCalendar={() => onNavigateTab('calendar')}
              nowHour={clock.getHours() + clock.getMinutes() / 60} />
          )}
        </div>
      )}

      <div className="life-links">
        <button type="button" onClick={() => onNavigateTab('health','lifecare')}>
          <HeartPulse /><span>Health diary<small>Open LifeCare</small></span><ArrowUpRight />
        </button>
        {sectionOn('upcomingBills') && (
          <button type="button" onClick={() => onNavigateTab('money')}>
            <Wallet /><span>Upcoming bills<small>{unpaid.length ? `${unpaid.length} unpaid · $${unpaid[0].amount} next` : 'All paid'}</small></span><ArrowUpRight />
          </button>
        )}
        <button type="button" onClick={() => onNavigateTab('plans')}>
          <MapPin /><span>{upcomingTrip ? upcomingTrip.location : 'Trips'}<small>{upcomingTrip
            ? `In ${Math.round((Date.parse(upcomingTrip.date) - Date.parse(todayIso)) / 86400000)} days`
            : 'View plans'}</small></span><ArrowUpRight />
        </button>
      </div>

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
      {/* ===== 5. Needs Attention & Habits ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CalmCard id="life-focus" className="flex flex-col justify-between">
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
        <CalmCard id="life-habits">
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
</div>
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
  );
}
