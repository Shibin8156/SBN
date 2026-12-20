import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import { buildLifeCalendarEvents, type LifeCalendarEvent } from '../lib/agenda';
import { formatDateShort, nowInKolkata } from '../lib/calculations';

const KIND_META: Record<LifeCalendarEvent['kind'], { label: string; color: string }> = {
  care: { label: 'LifeCare', color: 'var(--urine)' },
  bill: { label: 'Bill', color: 'var(--finance)' },
  vaccine: { label: 'Vaccine', color: 'var(--family)' },
  task: { label: 'Task', color: 'var(--dose)' },
};

export function CalendarView({
  lifecare,
  lifehub,
}: {
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
}) {
  const today = nowInKolkata().date;
  const [month, setMonth] = useState(() => {
    const [y, m] = today.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1, 12);
  });
  const [dir, setDir] = useState(1);
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekStart, setWeekStart] = useState<0 | 1>(1);
  const [mobileMonthOpen, setMobileMonthOpen] = useState(false);

  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const events = useMemo(
    () => buildLifeCalendarEvents(lifecare, lifehub, monthKey),
    [lifecare, lifehub, monthKey]
  );

  const byDay = useMemo(() => {
    const map = new Map<string, LifeCalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const lead = (month.getDay() - weekStart + 7) % 7;
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const totalCells = Math.ceil((lead + dim) / 7) * 7;
  const cells = Array.from(
    { length: totalCells },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i, 12)
  );
  const dowLabels = weekStart === 1 ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Active 7-day week strip around selectedDate for native mobile week scroller
  const weekDays = useMemo(() => {
    const [sy, sm, sd] = selectedDate.split('-').map(Number);
    const base = new Date(sy, (sm || 1) - 1, sd || 1, 12);
    const offset = (base.getDay() - weekStart + 7) % 7;
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() - offset + i);
      return d;
    });
  }, [selectedDate, weekStart]);

  const stepWeek = (deltaWeeks: number) => {
    const [sy, sm, sd] = selectedDate.split('-').map(Number);
    const next = new Date(sy, (sm || 1) - 1, (sd || 1) + deltaWeeks * 7, 12);
    const nextKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
    setSelectedDate(nextKey);
    setMonth(new Date(next.getFullYear(), next.getMonth(), 1, 12));
  };

  const stepMonth = (delta: number) => {
    setDir(delta);
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1, 12);
    setMonth(next);
  };

  const agenda = byDay.get(selectedDate) || [];
  const upcoming = events.filter((e) => e.date >= today).slice(0, 6);

  return (
    <div className="space-y-4 sm:space-y-5 animate-view">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="hidden md:block">
          <h1 className="font-display text-2xl font-bold tracking-tight">Calendar</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            LifeCare logs, monthly bill due days, family vaccine dates, and tasks with due dates
          </p>
        </div>

        <div className="flex items-center justify-between w-full md:w-auto gap-2">
          <button
            type="button"
            onClick={() => setWeekStart((w) => (w === 1 ? 0 : 1))}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-medium"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            Start: {weekStart === 1 ? 'Mon' : 'Sun'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMonthOpen((v) => !v)}
              className="md:hidden min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: mobileMonthOpen ? 'var(--accent-soft)' : 'var(--card)',
                borderColor: mobileMonthOpen ? 'var(--accent)' : 'var(--border)',
                color: mobileMonthOpen ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {mobileMonthOpen ? 'Week strip' : 'Full month'}
            </button>
            <button
              type="button"
              onClick={() => {
                const [y, m] = today.split('-').map(Number);
                setMonth(new Date(y, (m || 1) - 1, 1, 12));
                setSelectedDate(today);
              }}
              className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              <CalendarDays className="w-4 h-4" />
              Today
            </button>
          </div>
        </div>
      </div>

      {/* Native Mobile 7-Day Week Scroller (hidden when expanded to Full Month or on Desktop) */}
      {!mobileMonthOpen && (
        <section
          aria-label="Mobile week strip"
          className="md:hidden rounded-2xl border p-3.5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-base font-bold">{monthLabel}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => stepWeek(-1)}
                className="min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center active:scale-95"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => stepWeek(1)}
                className="min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center active:scale-95"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((d, idx) => {
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              const isToday = key === today;
              const isSel = key === selectedDate;
              const dayEvents = byDay.get(key) || [];
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => setSelectedDate(key)}
                  className="min-h-[64px] py-2 px-1 rounded-2xl border flex flex-col items-center justify-between transition-colors active:scale-95"
                  style={{
                    backgroundColor: isSel ? 'var(--accent)' : 'var(--card-elevated)',
                    borderColor: isSel ? 'var(--accent)' : isToday ? 'var(--accent)' : 'var(--border)',
                    color: isSel ? 'var(--accent-fg)' : 'var(--text)',
                  }}
                >
                  <span className="text-[10px] font-semibold opacity-80">{dowLabels[idx]?.slice(0, 2)}</span>
                  <span className="font-mono-num text-sm font-bold">{d.getDate()}</span>
                  <div className="flex gap-0.5 h-1.5 items-center">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: isSel ? 'var(--accent-fg)' : KIND_META[ev.kind].color }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          className={`${mobileMonthOpen ? 'block' : 'hidden md:block'} lg:col-span-8 rounded-2xl border p-4 sm:p-5 space-y-4 overflow-hidden`}
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
                className="min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center active:scale-95"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center active:scale-95"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {dowLabels.map((d) => (
              <div key={d} className="text-[11px] font-semibold pb-1" style={{ color: 'var(--muted)' }}>
                {d}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: dir * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -dir * 18 }}
              transition={{ duration: 0.22 }}
              className="grid grid-cols-7 gap-1 sm:gap-1.5"
            >
              {cells.map((cell) => {
                const key = `${cell.getFullYear()}-${String(cell.getMonth() + 1).padStart(2, '0')}-${String(cell.getDate()).padStart(2, '0')}`;
                const inMonth = cell.getMonth() === month.getMonth();
                const isToday = key === today;
                const isSel = key === selectedDate;
                const dayEvents = byDay.get(key) || [];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isSel}
                    onClick={() => setSelectedDate(key)}
                    className="min-h-[56px] sm:min-h-[78px] p-1.5 rounded-xl border flex flex-col items-start gap-1 text-left transition-colors active:scale-95"
                    style={{
                      backgroundColor: isSel
                        ? 'var(--accent-soft)'
                        : inMonth
                        ? 'var(--card-elevated)'
                        : 'transparent',
                      borderColor: isSel ? 'var(--accent)' : 'var(--border)',
                      opacity: inMonth ? 1 : 0.45,
                    }}
                  >
                    <span
                      className="text-xs font-semibold tabular-nums w-6 h-6 rounded-full flex items-center justify-center"
                      style={{
                        backgroundColor: isToday ? 'var(--accent)' : 'transparent',
                        color: isToday ? 'var(--accent-fg)' : 'var(--text)',
                      }}
                    >
                      {cell.getDate()}
                    </span>
                    <div className="hidden sm:flex flex-col gap-0.5 w-full min-w-0">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <span
                          key={ev.id}
                          className="text-[10px] font-medium truncate w-full"
                          style={{ color: KIND_META[ev.kind].color }}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </div>
                    <div className="flex sm:hidden gap-1 flex-wrap">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: KIND_META[ev.kind].color }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t text-xs" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
            {(Object.keys(KIND_META) as LifeCalendarEvent['kind'][]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: KIND_META[k].color }} />
                {KIND_META[k].label}
              </span>
            ))}
          </div>
        </section>

        <div className="lg:col-span-4 space-y-4">
          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              {selectedDate === today ? 'Selected · Today' : 'Selected day'}
            </div>
            <h2 className="font-display text-xl font-bold">{formatDateShort(selectedDate)}</h2>
            {agenda.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                No entries recorded on this day. Days without entries stay unknown — not zero.
              </p>
            ) : (
              <div className="space-y-2">
                {agenda.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-xl border space-y-0.5"
                    style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: KIND_META[ev.kind].color }}>
                        {KIND_META[ev.kind].label}
                      </span>
                      {ev.detail && (
                        <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          {ev.detail}
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-semibold">{ev.title}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h2 className="font-display text-base font-bold">Coming Up</h2>
            {upcoming.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                No upcoming bills, vaccines, or dated tasks this month.
              </p>
            ) : (
              <div className="space-y-2">
                {upcoming.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedDate(ev.date)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left"
                    style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{ev.title}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {KIND_META[ev.kind].label}{ev.detail ? ` · ${ev.detail}` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-semibold shrink-0" style={{ color: 'var(--accent)' }}>
                      {formatDateShort(ev.date)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
