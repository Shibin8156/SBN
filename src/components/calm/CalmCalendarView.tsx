import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar as CalendarIcon, Check, ChevronLeft, ChevronRight, MapPin, Plus } from 'lucide-react';
import type { CalmEvent, CalmLifeState } from '../../lib/calmLifeTypes';
import { AnimatedNumber, CalmCard, CalmSectionHeader } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

const CAT_COLORS: Record<CalmEvent['category'], string> = {
  Work: '#2563eb',
  Life: '#10b981',
  Family: '#8b5cf6',
  Health: '#06b6d4',
  Money: '#f59e0b',
  Trips: '#ec4899',
};

const CATEGORIES: CalmEvent['category'][] = ['Work', 'Life', 'Family', 'Health', 'Money', 'Trips'];

export function CalmCalendarView({ calm, onUpdateCalm, toast }: Props) {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'today'>('month');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [activeCat, setActiveCat] = useState<CalmEvent['category'] | 'All'>('All');
  const [addKind, setAddKind] = useState<'event' | 'task'>('event');
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('10:00');
  const [newCat, setNewCat] = useState<CalmEvent['category']>('Life');

  const baseDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const monthTitle = baseDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const todayIso = new Date().toISOString().slice(0, 10);

  const gridDays = useMemo(() => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < startWeekday; i++) {
      const prev = new Date(year, month, -startWeekday + i + 1);
      cells.push({ iso: prev.toISOString().slice(0, 10), day: prev.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cur = new Date(year, month, d);
      cells.push({ iso: cur.toISOString().slice(0, 10), day: d, inMonth: true });
    }
    while (cells.length < 35) {
      const next = new Date(year, month + 1, cells.length - (startWeekday + daysInMonth) + 1);
      cells.push({ iso: next.toISOString().slice(0, 10), day: next.getDate(), inMonth: false });
    }
    return cells;
  }, [baseDate]);

  const filteredEvents = calm.events.filter((e) => activeCat === 'All' || e.category === activeCat);
  const selectedDayEvents = filteredEvents
    .filter((e) => e.date === selectedDay)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const unscheduled = calm.tasks.filter((t) => !t.done);
  const bookedDaysCount = new Set(calm.events.map((e) => e.date)).size;
  const freeDays = Math.max(0, 31 - bookedDaysCount);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    if (addKind === 'event') {
      onUpdateCalm((c) => ({
        ...c,
        events: [
          ...c.events,
          { id: `ev-${Date.now()}`, title, date: selectedDay, time: newTime, category: newCat, source: 'Calendar' },
        ],
      }));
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

  return (
    <div className="space-y-5 pb-10">
      <CalmSectionHeader
        title="Every date, one place."
        subtitle="Your tasks, trips, appointments, birthdays and bills on one calm calendar."
        right={
          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {(['month', 'week', 'today'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setViewMode(m);
                    if (m === 'today') setSelectedDay(todayIso);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    viewMode === m
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {/* Month header + category chips */}
      <CalmCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMonthOffset((o) => o - 1)}
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white min-w-[160px] text-center">
              {monthTitle}
            </h2>
            <button
              type="button"
              onClick={() => setMonthOffset((o) => o + 1)}
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveCat('All')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                activeCat === 'All'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setActiveCat(c)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-opacity ${
                  activeCat === c ? 'ring-2 ring-offset-1 ring-slate-400' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: `${CAT_COLORS[c]}18`, color: CAT_COLORS[c] }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: CAT_COLORS[c] }} />
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Unscheduled tray */}
        {unscheduled.length > 0 && (
          <div className="mb-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              No schedule · tap to place on {selectedDay}
            </div>
            <div className="flex flex-wrap gap-2">
              {unscheduled.slice(0, 6).map((t) => (
                <button
                  key={t.id}
                  type="button"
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
                    toast(`Scheduled "${t.title}" on ${selectedDay}`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
                >
                  + {t.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Month / Week grid with smooth view transitions */}
        <AnimatePresence mode="wait">
          {viewMode !== 'today' && (
            <motion.div
              key={`${viewMode}-${monthOffset}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-x-auto no-scrollbar"
            >
              <div className="min-w-[540px]">
                <div className="grid grid-cols-7 gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 text-center">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {(viewMode === 'week' ? gridDays.slice(14, 21) : gridDays).map((cell) => {
                    const dayEvents = filteredEvents.filter((e) => e.date === cell.iso);
                    const isToday = cell.iso === todayIso;
                    const isSel = cell.iso === selectedDay;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => setSelectedDay(cell.iso)}
                        className={`min-h-[82px] rounded-2xl p-2 text-left border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm flex flex-col cursor-pointer ${
                          isSel
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20'
                            : isToday
                            ? 'border-sky-400 bg-sky-50/50 dark:bg-sky-950/25 shadow-[0_0_0_3px_rgba(56,189,248,0.16)]'
                            : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300'
                        } ${!cell.inMonth ? 'opacity-40' : ''}`}
                      >
                        <span
                          className={`font-mono-num text-xs font-bold inline-flex items-center justify-center ${
                            isToday
                              ? 'w-6 h-6 rounded-full bg-blue-600 text-white shadow-sm'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cell.day}
                        </span>
                        <div className="mt-1 space-y-1 flex-1 overflow-hidden">
                          {dayEvents.slice(0, 2).map((ev, idx) => (
                            <div
                              key={ev.id}
                              className="animate-chip-in text-[10px] font-medium px-1.5 py-0.5 rounded-md truncate"
                              style={{
                                backgroundColor: `${CAT_COLORS[ev.category]}1a`,
                                color: CAT_COLORS[ev.category],
                                animationDelay: `${idx * 45}ms`,
                              }}
                            >
                              {ev.time ? `${ev.time} ` : ''}
                              {ev.title}
                            </div>
                          ))}
                          {dayEvents.length > 2 && (
                            <div className="text-[10px] text-slate-400 font-semibold px-1">
                              +{dayEvents.length - 2} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CalmCard>

      {/* Selected Day Schedule + Add inline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CalmCard>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-blue-500" />
                {selectedDay === todayIso ? 'Today' : selectedDay}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDayEvents.length} scheduled items
              </p>
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDay}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {selectedDayEvents.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Open day — add an event or tap an unscheduled task above.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 transition-transform hover:translate-x-0.5"
                    >
                      <span className="font-mono-num text-xs font-bold text-slate-500 w-12 shrink-0">
                        {ev.time || 'All day'}
                      </span>
                      <span
                        className="w-1.5 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: CAT_COLORS[ev.category] }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`text-sm font-semibold truncate ${ev.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>{ev.title}</div>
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
                        onClick={() =>
                          onUpdateCalm((c) => ({
                            ...c,
                            events: c.events.map((x) => (x.id === ev.id ? { ...x, done: !x.done } : x)),
                          }))
                        }
                        className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-all ${
                          ev.done
                            ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                            : 'border-slate-300 dark:border-slate-600 hover:scale-110'
                        }`}
                      >
                        {ev.done && <Check className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </CalmCard>

        <div className="space-y-5">
          <CalmCard>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-3">
              Add to {selectedDay === todayIso ? 'today' : selectedDay}
            </h2>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-3">
              <button
                type="button"
                onClick={() => setAddKind('event')}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  addKind === 'event' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Event
              </button>
              <button
                type="button"
                onClick={() => setAddKind('task')}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  addKind === 'task' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Task
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <input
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
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {addKind === 'event' && (
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-mono-num"
                  />
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add {addKind}
              </button>
            </form>
          </CalmCard>

          <CalmCard>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-3">
              Coming up
            </h2>
            {(() => {
              const upcoming = [...filteredEvents]
                .filter((e) => e.date >= todayIso)
                .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
                .slice(0, 5);
              if (upcoming.length === 0) {
                return <p className="text-xs text-slate-400">No upcoming events scheduled.</p>;
              }
              return (
                <div className="space-y-2.5">
                  {upcoming.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedDay(ev.date)}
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
                          {ev.time ? ` · ${ev.time}` : ''}
                        </div>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                        style={{ backgroundColor: `${CAT_COLORS[ev.category]}18`, color: CAT_COLORS[ev.category] }}
                      >
                        {ev.category}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </CalmCard>

          <CalmCard>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Month at a glance
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={calm.events.length} />
                </div>
                <div className="text-[11px] text-slate-500">Events</div>
              </div>
              <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={bookedDaysCount} />
                </div>
                <div className="text-[11px] text-slate-500">Booked</div>
              </div>
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={freeDays} />
                </div>
                <div className="text-[11px] text-slate-500">Free days</div>
              </div>
            </div>
          </CalmCard>
        </div>
      </div>
    </div>
  );
}
