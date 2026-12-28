import { choices, views } from './ViewChoices';
import React, { useMemo, useRef, useState } from 'react';
import './CalendarPolish.css';
import { CalendarArtwork } from './CalendarArtwork';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar as CalendarIcon, CalendarDays, Columns3, ListChecks, ChevronDown,
  LayoutGrid, BriefcaseBusiness, HeartPulse, Plane, Wallet, Users, Sprout,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { CalmEvent, CalmLifeState } from '../../lib/calmLifeTypes';
import {
  CALENDAR_CATEGORIES,
  buildMonthGrid,
  buildWeekGrid,
  computeHeatLevel,
  computeMonthStats,
  parseLocalIso,
  shiftIsoDay,
  toLocalIso,
} from '../../lib/calendarHelpers';
import {
  AnimatedNumber,
  CalmCard,
  ConfettiBurst,
  ProgressRing,
} from './CalmPrimitives';
import {
  CAT_CHIP_TEXT,
  CAT_COLORS,
  CalendarCategoryBar,
  CalendarMonthRhythm,
  CalendarOpenDayArt,
  CalendarSkyStrip,
  CalendarTodayTimeline,
} from './CalendarVisuals';

const categoryIcons = { All: LayoutGrid, Work: BriefcaseBusiness, Life: Sprout,
  Family: Users, Health: HeartPulse, Money: Wallet, Trips: Plane };

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 28 : -28,
    scale: 0.992,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -24 : 24,
    scale: 0.992,
  }),
};

const HEAT_CLASSES: Record<0 | 1 | 2 | 3, string> = {
  0: 'bg-white dark:bg-slate-900/60',
  1: 'bg-blue-50/45 dark:bg-blue-950/20',
  2: 'bg-indigo-50/70 dark:bg-indigo-950/30',
  3: 'bg-violet-50/85 dark:bg-violet-950/40',
};

export function CalmCalendarView({ calm, onUpdateCalm, toast }: Props) {
  const reduce = useReducedMotion();
  const todayIso = useMemo(() => toLocalIso(new Date()), []);
  const [viewModeRaw, setViewMode] = useState<'month' | 'week' | 'today'>('month');
  const viewModeOpts=choices(calm,"calendar");
  const viewMode=viewModeOpts.pick(viewModeRaw);
  const [monthOffset, setMonthOffset] = useState(0);
  const [direction, setDirection] = useState(1);
  const [selectedDay, setSelectedDay] = useState(todayIso);
  const [activeCat, setActiveCat] = useState<CalmEvent['category'] | 'All'>('All');
  const [addKind, setAddKind] = useState<'event' | 'task'>('event');
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('10:00');
  const [newCat, setNewCat] = useState<CalmEvent['category']>('Life');
  const [celebrating, setCelebrating] = useState<{ id: string; tick: number } | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const baseDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const activeYear = baseDate.getFullYear();
  const activeMonth = baseDate.getMonth();
  const monthTitle = baseDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const gridDays = useMemo(
    () => buildMonthGrid(activeYear, activeMonth),
    [activeYear, activeMonth]
  );

  const weekDays = useMemo(() => buildWeekGrid(selectedDay), [selectedDay]);

  const filteredEvents = useMemo(
    () => calm.events.filter((e) => activeCat === 'All' || e.category === activeCat),
    [calm.events, activeCat]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalmEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    }
    return map;
  }, [filteredEvents]);

  const selectedDayEvents = eventsByDate.get(selectedDay) ?? [];
  const selectedDayDone = selectedDayEvents.filter((e) => e.done).length;
  const unscheduled = calm.tasks.filter((t) => !t.done);

  const monthStats = useMemo(
    () => computeMonthStats(filteredEvents, activeYear, activeMonth),
    [filteredEvents, activeYear, activeMonth]
  );

  const upcomingEvents = useMemo(
    () =>
      [...filteredEvents]
        .filter((e) => e.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
        .slice(0, 5),
    [filteredEvents, todayIso]
  );

  const isOffToday = monthOffset !== 0 || selectedDay !== todayIso;

  const headingLabel = useMemo(() => {
    if (viewMode === 'month') return monthTitle;
    if (viewMode === 'week') {
      const first = parseLocalIso(weekDays[0].iso);
      const last = parseLocalIso(weekDays[6].iso);
      const fText = first.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const lText = last.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return `${fText} – ${lText}`;
    }
    return parseLocalIso(selectedDay).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, [viewMode, monthTitle, weekDays, selectedDay]);

  const syncMonthOffsetToIso = (iso: string) => {
    const now = new Date();
    const target = parseLocalIso(iso);
    const diff = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
    setMonthOffset(diff);
  };

  const handleStep = (delta: -1 | 1) => {
    setDirection(delta);
    if (viewMode === 'month') {
      const next = new Date(activeYear, activeMonth + delta, 1);
      const last = new Date(activeYear, activeMonth + delta + 1, 0).getDate();
      next.setDate(Math.min(parseLocalIso(selectedDay).getDate(), last));
      setSelectedDay(toLocalIso(next));
      setMonthOffset(o => o + delta);
    } else if (viewMode === 'week') {
      const nextIso = shiftIsoDay(selectedDay, delta * 7);
      setSelectedDay(nextIso);
      syncMonthOffsetToIso(nextIso);
    } else {
      const nextIso = shiftIsoDay(selectedDay, delta);
      setSelectedDay(nextIso);
      syncMonthOffsetToIso(nextIso);
    }
  };

  const handleJumpToday = () => {
    setDirection(selectedDay > todayIso || monthOffset > 0 ? -1 : 1);
    setMonthOffset(0);
    setSelectedDay(todayIso);
  };

  const handleSelectDay = (iso: string) => {
    setDirection(iso >= selectedDay ? 1 : -1);
    setSelectedDay(iso);
    syncMonthOffsetToIso(iso);
  };

  const handleToggleDone = (ev: CalmEvent) => {
    const nextDone = !ev.done;
    onUpdateCalm((c) => ({
      ...c,
      events: c.events.map((x) => (x.id === ev.id ? { ...x, done: nextDone } : x)),
    }));
    if (nextDone) {
      setCelebrating({ id: ev.id, tick: Date.now() });
      toast(`Completed "${ev.title}"`);
    }
  };

  const handleDeleteEvent = (ev: CalmEvent) => {
    onUpdateCalm((c) => ({
      ...c,
      events: c.events.filter((x) => x.id !== ev.id),
    }));
    toast(`Removed "${ev.title}"`);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    if (addKind === 'event') {
      onUpdateCalm((c) => ({
        ...c,
        events: [
          ...c.events,
          {
            id: `ev-${Date.now()}`,
            title,
            date: selectedDay,
            time: newTime,
            category: newCat,
            source: 'Calendar',
          },
        ],
      }));
      if (activeCat !== 'All' && activeCat !== newCat) setActiveCat('All');
      toast(`Event added to ${selectedDay}`);
    } else {
      onUpdateCalm((c) => ({
        ...c,
        tasks: [
          {
            id: `t-${Date.now()}`,
            title,
            category: newCat === 'Trips' ? 'Life' : newCat,
            durationLabel: '30m',
            topThree: false,
            done: false,
            dueDate: selectedDay,
          },
          ...c.tasks,
        ],
      }));
      toast('Task added to list');
    }
    setNewTitle('');
  };

  const handlePickHour = (hourLabel: string) => {
    setAddKind('event');
    setNewTime(hourLabel);
    titleInputRef.current?.focus({ preventScroll: true });
    titleInputRef.current?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'center' });
  };

  const slideKey =
    viewMode === 'month'
      ? `month-${monthOffset}`
      : viewMode === 'week'
      ? `week-${weekDays[0].iso}`
      : `today-${selectedDay}`;

  const picked = parseLocalIso(selectedDay);
  const dateLabel = picked.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const shortDate = picked.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const stepUnit = viewMode === 'today' ? 'day' : viewMode;
  const showSchedule = (iso: string) => {
    handleSelectDay(iso);
    document.getElementById('agenda-schedule')?.scrollIntoView({ block:'start', behavior:reduce ? 'instant' : 'smooth' });
  };

  return (
    <div className="agenda space-y-5 pb-10">
      <section className="agenda-banner">
        <CalendarArtwork date={picked} />
        <div className="agenda-intro">
          <h1>Calendar</h1>
          <button type="button" className="agenda-summary" onClick={() => showSchedule(selectedDay)} aria-label={`See schedule for ${dateLabel}`}>
            {dateLabel} <span>·</span> {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
            <ChevronRight size={15} />
          </button>
        </div>
        <div className="agenda-modes">
          <div role="group" aria-label="Calendar view mode" className="agenda-switch">
            {(['month','week','today'] as const).filter(mode=>viewModeOpts.has(mode)).map(mode => {
              const Icon = mode === 'month' ? CalendarDays : mode === 'week' ? Columns3 : ListChecks;
              const active = mode === viewMode;
              return (
                <button key={mode} type="button" aria-pressed={active} onClick={() => setViewMode(mode)}>
                  {active && <motion.span className="agenda-pill" layoutId={reduce ? undefined : 'calViewTab'}
                    transition={{ type:'spring', stiffness:420, damping:34 }} />}
                  <Icon size={16} />
                  <span>{mode === 'today' ? 'Day' : mode === 'week' ? 'Week' : 'Month'}</span>
                </button>
              );
            })}
          </div>
          {isOffToday && (
            <button className="agenda-reset" type="button" onClick={handleJumpToday} aria-label="Jump to today">
              <RotateCcw size={14} />Today
            </button>
          )}
        </div>
      </section>

      <CalmCard className="agenda-board">
        <div className="agenda-toolbar">
          <div className="agenda-step">
            <button type="button" onClick={() => handleStep(-1)} aria-label={`Previous ${stepUnit}`}><ChevronLeft /></button>
            <h2 aria-live="polite"><span key={headingLabel}>{headingLabel}</span></h2>
            <button type="button" onClick={() => handleStep(1)} aria-label={`Next ${stepUnit}`}><ChevronRight /></button>
          </div>
          <button className="agenda-create" type="button" aria-label={`Add event on ${dateLabel}`} onClick={() => {
            if (activeCat !== 'All') setNewCat(activeCat);
            handlePickHour(newTime);
          }}>
            <Plus size={17} /><span>Add event</span>
          </button>
        </div>
        <div className="agenda-filters" role="group" aria-label="Filter by category">
          {(['All', ...CALENDAR_CATEGORIES] as const).map(category => {
            const Icon = categoryIcons[category];
            return (
              <button key={category} type="button" aria-pressed={activeCat === category}
                style={{ '--cat-color': category === 'All' ? '#3263e9' : CAT_COLORS[category] } as React.CSSProperties}
                onClick={() => setActiveCat(category)}>
                <Icon size={15} />{category}
              </button>
            );
          })}
        </div>
        {unscheduled.length > 0 && (
          <details className="agenda-tray">
            <summary>
              <ListChecks size={17} />
              <strong>Open tasks</strong><span>{unscheduled.length}</span>
              <small>Schedule for {shortDate}</small><ChevronDown size={16} />
            </summary>
            <p>Choose a task to add it at 11:00 on {shortDate}.</p>
            <div className="flex flex-wrap gap-2">
              {unscheduled.map((t) => (
                <motion.button
                  key={t.id}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    onUpdateCalm((c) => ({
                      ...c,
                      events: [
                        ...c.events,
                        {
                          id: `ev-${Date.now()}`,
                          title: t.title,
                          date: selectedDay,
                          time: '11:00',
                          category: t.category === 'Home' ? 'Life' : t.category,
                          source: 'Scheduled',
                        },
                      ],
                    }));
                    setActiveCat('All');
                    toast(`Scheduled "${t.title}" on ${selectedDay}`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer transition-colors"
                >
                  + {t.title}
                </motion.button>
              ))}
            </div>
          </details>
        )}

        {/* Month rhythm sparkbars */}
        {viewMode === 'month' && (
          <CalendarMonthRhythm
            year={activeYear}
            month={activeMonth}
            daysInMonth={monthStats.daysInMonth}
            eventsByDate={eventsByDate}
            selectedDay={selectedDay}
            todayIso={todayIso}
            onSelectDay={handleSelectDay}
          />
        )}

        {/* Animated view switcher: Month / Week / Today */}
        <AnimatePresence mode="wait" custom={direction}>
          {viewMode === 'month' && (
            <motion.div
              key={slideKey}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="agenda-sheet"
            >
              <div className="agenda-month">
                <div className="grid grid-cols-7 gap-1.5 text-[11px] font-semibold text-slate-400 mb-2 text-center">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {gridDays.map((cell, idx) => {
                    const dayEvents = eventsByDate.get(cell.iso) ?? [];
                    const heat = computeHeatLevel(dayEvents.length);
                    const isToday = cell.iso === todayIso;
                    const isSel = cell.iso === selectedDay;
                    return (
                      <motion.button
                        key={cell.iso}
                        type="button"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: reduce ? 0 : Math.min(idx * 0.004, 0.14),
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        aria-pressed={isSel} aria-current={isToday ? 'date' : undefined}
                        onClick={() => handleSelectDay(cell.iso)}
                        aria-label={`${cell.iso}, ${dayEvents.length} events`}
                        className={`relative min-h-[86px] rounded-2xl p-2 text-left border transition-colors flex flex-col cursor-pointer ${
                          isToday
                            ? 'border-sky-400 bg-sky-50/60 dark:bg-sky-950/30 shadow-[0_0_0_2px_rgba(56,189,248,0.18)]'
                            : `border-slate-100 dark:border-slate-800 ${HEAT_CLASSES[heat]} hover:border-slate-300 dark:hover:border-slate-600`
                        } ${!cell.inMonth ? 'opacity-40' : ''}`}
                      >
                        {isSel && (
                          <motion.span
                            layoutId="calDayRing"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-blue-500 bg-blue-500/[0.06] ring-4 ring-blue-500/10"
                          />
                        )}
                        <div className="relative z-10 flex items-center justify-between w-full">
                          <span
                            className={`font-mono-num text-xs font-bold inline-flex items-center justify-center ${
                              isToday
                                ? 'w-6 h-6 rounded-full bg-blue-600 text-white shadow-sm'
                                : cell.isWeekend
                                ? 'text-slate-500 dark:text-slate-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {dayEvents.length > 0 && (
                            <span className="flex items-center gap-0.5" aria-hidden="true">
                              {dayEvents.slice(0, 3).map((ev) => (
                                <span
                                  key={ev.id}
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: CAT_COLORS[ev.category] }}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                        <div className="agenda-items relative z-10 mt-1 space-y-1 flex-1 overflow-hidden">
                          {dayEvents.slice(0, 2).map((ev, eIdx) => (
                            <div
                              key={ev.id}
                              className={`animate-chip-in text-[10px] font-medium px-1.5 py-0.5 rounded-md truncate ${
                                CAT_CHIP_TEXT[ev.category]
                              } ${ev.done ? 'line-through opacity-55' : ''}`}
                              style={{
                                backgroundColor: `${CAT_COLORS[ev.category]}24`,
                                animationDelay: `${eIdx * 45}ms`,
                              }}
                            >
                              {ev.time ? `${ev.time} ` : ''}
                              {ev.title}
                            </div>
                          ))}
                          {dayEvents.length > 2 && (
                            <div className="text-[10px] text-slate-400 font-semibold px-1 tabular-nums">
                              +{dayEvents.length - 2} more
                            </div>
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {viewMode === 'week' && (
            <motion.div
              key={slideKey}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="agenda-sheet"
            >
              <div className="agenda-week grid grid-cols-7 gap-2">
                {weekDays.map((cell, idx) => {
                  const dayEvents = eventsByDate.get(cell.iso) ?? [];
                  const isToday = cell.iso === todayIso;
                  const isSel = cell.iso === selectedDay;
                  const loadPct = Math.min(100, dayEvents.length * 25);
                  const weekdayName = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][idx];
                  return (
                    <motion.button
                      key={cell.iso}
                      type="button"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: reduce ? 0 : idx * 0.025, ease: [0.22, 1, 0.36, 1] }}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.98 }}
                      aria-pressed={isSel} aria-current={isToday ? 'date' : undefined}
                        onClick={() => handleSelectDay(cell.iso)}
                      aria-label={`${cell.iso}, ${dayEvents.length} events`}
                      className={`relative min-h-[210px] rounded-2xl p-3 text-left border flex flex-col cursor-pointer transition-colors ${
                        isToday
                          ? 'border-sky-400 bg-sky-50/50 dark:bg-sky-950/25'
                          : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300'
                      }`}
                    >
                      {isSel && (
                        <motion.span
                          layoutId="calDayRing"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-blue-500 bg-blue-500/[0.05] ring-4 ring-blue-500/10"
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-400">{weekdayName}</span>
                        <span
                          className={`font-mono-num text-xs font-bold inline-flex items-center justify-center ${
                            isToday ? 'w-6 h-6 rounded-full bg-blue-600 text-white' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {cell.day}
                        </span>
                      </div>

                      <div className="relative z-10 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-2.5">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: loadPct / 100 }}
                          transition={{ duration: 0.5, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                          style={{ transformOrigin: 'left center' }}
                          className="h-full w-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                        />
                      </div>

                      <span className="agenda-event-count">{dayEvents.length || '–'}</span>
                      <div className="agenda-items relative z-10 space-y-1.5 flex-1">
                        {dayEvents.length === 0 ? (
                          <span className="text-[11px] text-slate-400">Open</span>
                        ) : (
                          dayEvents.map((ev, eIdx) => (
                            <div
                              key={ev.id}
                              className={`animate-chip-in rounded-lg px-2 py-1 text-[10px] font-medium ${
                                CAT_CHIP_TEXT[ev.category]
                              } ${ev.done ? 'line-through opacity-55' : ''}`}
                              style={{
                                backgroundColor: `${CAT_COLORS[ev.category]}24`,
                                animationDelay: `${eIdx * 40}ms`,
                              }}
                            >
                              {ev.time && <div className="font-mono-num opacity-80">{ev.time}</div>}
                              <div className="truncate">{ev.title}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {viewMode === 'today' && (
            <motion.div
              key={slideKey}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <CalendarSkyStrip
                dateLabel={headingLabel}
                eventCount={selectedDayEvents.length}
                doneCount={selectedDayDone}
                isToday={selectedDay === todayIso}
              />
              <CalendarTodayTimeline
                events={selectedDayEvents}
                isToday={selectedDay === todayIso}
                celebratingId={celebrating}
                onToggleDone={handleToggleDone}
                onDelete={handleDeleteEvent}
                onPickHour={handlePickHour}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {viewMode !== 'today' && (
          <button className="agenda-peek" type="button" onClick={() => showSchedule(selectedDay)}>
            <CalendarDays size={18} />
            <strong>{dateLabel}</strong>
            <span>{selectedDayEvents.length === 0 ? 'No events' : selectedDayEvents.length === 1 ? selectedDayEvents[0].title : `${selectedDayEvents.length} events`}</span>
            <ChevronRight size={16} />
          </button>
        )}
      </CalmCard>

      {/* Selected Day Schedule + Add + Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CalmCard id="agenda-schedule">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-blue-500" />
                {selectedDay === todayIso ? 'Today' : dateLabel}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedDayEvents.length} scheduled · {selectedDayDone} completed
              </p>
            </div>
            {selectedDayEvents.length > 0 && (
              <ProgressRing
                value={selectedDayDone}
                max={selectedDayEvents.length}
                size={42}
                stroke={4}
                color="#10b981"
              >
                <span className="font-mono-num text-[10px] font-bold text-slate-700 dark:text-slate-200">
                  {Math.round((selectedDayDone / selectedDayEvents.length) * 100)}%
                </span>
              </ProgressRing>
            )}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDay}
              initial={{ opacity: 0, x: direction >= 0 ? 10 : -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction >= 0 ? -10 : 10 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {selectedDayEvents.length === 0 ? (
                <CalendarOpenDayArt />
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {selectedDayEvents.map((ev) => (
                      <motion.div
                        key={ev.id}
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -16, scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="group flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
                      >
                        <span className="font-mono-num text-xs font-bold text-slate-500 w-12 shrink-0">
                          {ev.time || 'All day'}
                        </span>
                        <span
                          className="w-1.5 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: CAT_COLORS[ev.category] }}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-semibold truncate ${
                              ev.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {ev.title}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                            {ev.location && (
                              <>
                                <MapPin className="w-3 h-3 shrink-0" />
                                {ev.location} ·
                              </>
                            )}
                            {ev.category}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev)}
                          aria-label={`Delete '${ev.title}'`}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => handleToggleDone(ev)}
                            aria-label={ev.done ? `Mark '${ev.title}' incomplete` : `Mark '${ev.title}' complete`}
                            className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-all ${
                              ev.done
                                ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                                : 'border-slate-300 dark:border-slate-600 hover:scale-110 hover:border-emerald-400'
                            }`}
                          >
                            {ev.done && <Check className="w-3.5 h-3.5" />}
                          </button>
                          {celebrating && celebrating.id === ev.id && (
                            <ConfettiBurst trigger={celebrating.tick} count={12} radius={38} />
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </CalmCard>

        <div className="space-y-5">
          <CalmCard>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-3">
              Add to {selectedDay === todayIso ? 'today' : dateLabel}
            </h2>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-3">
              {(['event', 'task'] as const).map((k) => {
                const active = addKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAddKind(k)}
                    className={`relative py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      active ? 'text-slate-900 dark:text-white' : 'text-slate-500'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="calAddKind"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-slate-700 shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{k}</span>
                  </button>
                );
              })}
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <input
                ref={titleInputRef} aria-label={`${addKind} title`}
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={`Add ${addKind} title...`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as CalmEvent['category'])}
                  aria-label="Category"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium"
                >
                  {CALENDAR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {addKind === 'event' && (
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    aria-label="Event time"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-mono-num"
                  />
                )}
              </div>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add {addKind}
              </motion.button>
            </form>
          </CalmCard>

          <CalmCard>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-3">
              Coming up
            </h2>
            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-slate-400">No upcoming events scheduled.</p>
            ) : (
              <div className="space-y-1.5">
                {upcomingEvents.map((ev, idx) => (
                  <motion.button
                    key={ev.id}
                    type="button"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.04 }}
                    whileHover={{ x: 3 }}
                    onClick={() => showSchedule(ev.date)}
                    className="w-full flex items-center gap-3 text-left rounded-xl p-2 -mx-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CAT_COLORS[ev.category] }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {ev.title}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {ev.date === todayIso ? 'Today' : ev.date}
                        {ev.time ? ` · ${ev.time}` : ''} · {ev.category}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </CalmCard>

          <CalmCard>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Month at a glance
                </div>
                {monthStats.busiestDay && (
                  <button
                    type="button"
                    onClick={() => showSchedule(monthStats.busiestDay!.iso)}
                    className="mt-0.5 text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer tabular-nums"
                  >
                    Busiest: {monthStats.busiestDay.iso} ({monthStats.busiestDay.count})
                  </button>
                )}
              </div>
              <ProgressRing
                value={monthStats.completedEvents}
                max={Math.max(1, monthStats.totalEvents)}
                size={52}
                stroke={5}
                color="#2563eb"
              >
                <span className="font-mono-num text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {monthStats.completionPct}%
                </span>
              </ProgressRing>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={monthStats.totalEvents} />
                </div>
                <div className="text-[11px] text-slate-500">Events</div>
              </div>
              <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={monthStats.bookedDays} />
                </div>
                <div className="text-[11px] text-slate-500">Booked</div>
              </div>
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={monthStats.freeDays} />
                </div>
                <div className="text-[11px] text-slate-500">Free days</div>
              </div>
            </div>
            <CalendarCategoryBar breakdown={monthStats.categoryBreakdown} />
          </CalmCard>
        </div>
      </div>
    </div>
  );
}
