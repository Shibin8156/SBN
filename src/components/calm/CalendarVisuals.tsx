import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Check, MapPin, Plus, Trash2 } from 'lucide-react';
import type { CalmEvent } from '../../lib/calmLifeTypes';
import type { MonthCategoryStat } from '../../lib/calendarHelpers';
import { parseEventHour } from '../../lib/calendarHelpers';
import { ConfettiBurst } from './CalmPrimitives';

export const CAT_COLORS: Record<CalmEvent['category'], string> = {
  Work: '#2563eb',
  Life: '#10b981',
  Family: '#8b5cf6',
  Health: '#06b6d4',
  Money: '#f59e0b',
  Trips: '#ec4899',
};

export const CAT_CHIP_TEXT: Record<CalmEvent['category'], string> = {
  Work: 'text-blue-700 dark:text-blue-300',
  Life: 'text-emerald-700 dark:text-emerald-300',
  Family: 'text-violet-700 dark:text-violet-300',
  Health: 'text-cyan-700 dark:text-cyan-300',
  Money: 'text-amber-700 dark:text-amber-300',
  Trips: 'text-pink-700 dark:text-pink-300',
};

/** Compact living sky header banner for Today view that responds to time of day. */
export function CalendarSkyStrip({
  dateLabel,
  eventCount,
  doneCount,
  isToday,
}: {
  dateLabel: string;
  eventCount: number;
  doneCount: number;
  isToday: boolean;
}) {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const dayPct = isToday ? Math.max(4, Math.min(98, (hour / 24) * 100)) : 50;
  const phase =
    hour >= 5 && hour < 12
      ? 'morning'
      : hour >= 12 && hour < 17
      ? 'afternoon'
      : hour >= 17 && hour < 20
      ? 'evening'
      : 'night';

  const gradientClass =
    phase === 'morning'
      ? 'from-amber-100 via-sky-100 to-blue-100 dark:from-indigo-950 dark:via-slate-900 dark:to-sky-950'
      : phase === 'afternoon'
      ? 'from-sky-100 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-blue-950 dark:to-indigo-950'
      : phase === 'evening'
      ? 'from-orange-100 via-rose-100 to-indigo-100 dark:from-slate-950 dark:via-indigo-950 dark:to-rose-950/70'
      : 'from-slate-900 via-indigo-950 to-slate-900 text-white';

  const isNight = phase === 'night';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-700/60 bg-gradient-to-r ${gradientClass} p-4 sm:p-5`}
    >
      {/* Horizon curve (safe to stretch) */}
      <svg
        viewBox="0 0 400 76"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      >
        <path
          d="M0 64 Q100 52 200 62 T400 56 L400 76 L0 76 Z"
          fill={isNight ? 'rgba(15,23,42,0.52)' : 'rgba(255,255,255,0.48)'}
        />
      </svg>

      {/* Non-stretched stars / drifting clouds + crisp celestial orb in the open center-right zone */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {isNight ? (
          <>
            <span className="animate-star absolute top-3.5 left-[44%] w-1 h-1 rounded-full bg-slate-200" />
            <span
              className="animate-star absolute top-6 left-[54%] w-1.5 h-1.5 rounded-full bg-indigo-100"
              style={{ animationDelay: '0.9s' }}
            />
            <span
              className="animate-star absolute top-3 left-[68%] w-1 h-1 rounded-full bg-white"
              style={{ animationDelay: '1.6s' }}
            />
            <span
              className="animate-star absolute top-8 left-[74%] w-1 h-1 rounded-full bg-sky-100"
              style={{ animationDelay: '0.4s' }}
            />
            <span className="animate-shooting-star absolute top-3 left-[46%] w-10 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-white/80 to-white rotate-[20deg]" />
            <div className="absolute top-3.5 right-[24%] hidden sm:flex items-center justify-center">
              <span className="animate-sun-halo absolute w-14 h-14 rounded-full bg-indigo-300/20 blur-md" />
              <span className="relative w-8 h-8 rounded-full bg-slate-100 shadow-[0_0_20px_rgba(224,231,255,0.55)] overflow-hidden">
                <span className="absolute -top-1 left-2.5 w-7 h-7 rounded-full bg-indigo-950/95" />
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="animate-cloud absolute top-4 left-[42%] opacity-70 flex items-end">
              <span className="w-10 h-3.5 rounded-full bg-white/90" />
              <span className="-ml-5 mb-1 w-6 h-5 rounded-full bg-white/90" />
            </div>
            <div
              className="animate-cloud absolute top-9 left-[62%] opacity-50 flex items-end"
              style={{ animationDelay: '-4s' }}
            >
              <span className="w-12 h-3.5 rounded-full bg-white/90" />
              <span className="-ml-6 mb-1 w-7 h-5 rounded-full bg-white/90" />
            </div>
            <div className="absolute top-3.5 right-[24%] hidden sm:flex items-center justify-center">
              <span className="animate-sun-halo absolute w-16 h-16 rounded-full bg-amber-300/35 blur-md" />
              <span
                className={`relative w-8 h-8 rounded-full shadow-[0_0_22px_rgba(251,191,36,0.6)] ${
                  phase === 'evening' ? 'bg-orange-400' : 'bg-amber-300'
                }`}
              />
            </div>
          </>
        )}
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div
            className={`text-[11px] font-semibold ${
              isNight ? 'text-indigo-200' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {isToday ? `Good ${phase}` : 'Day preview'}
          </div>
          <div
            className={`font-serif-editorial text-2xl font-medium ${
              isNight ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            {dateLabel}
          </div>
        </div>
        <div
          className={`flex items-center gap-3 text-xs font-medium tabular-nums ${
            isNight ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'
          }`}
        >
          <span>{eventCount} scheduled</span>
          <span aria-hidden="true">·</span>
          <span>{doneCount} done</span>
        </div>
      </div>

      {isToday && (
        <div className="relative z-10 mt-3.5">
          <div className="h-1.5 w-full rounded-full bg-slate-900/10 dark:bg-white/15 overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: dayPct / 100 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'left center' }}
              className={`h-full w-full rounded-full progress-shimmer ${
                isNight ? 'bg-indigo-300' : 'bg-gradient-to-r from-amber-400 via-sky-500 to-indigo-500'
              }`}
            />
          </div>
          <div
            className={`mt-1 flex justify-between text-[10px] font-mono-num ${
              isNight ? 'text-indigo-200/80' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span>00:00</span>
            <span>{String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')} now</span>
            <span>24:00</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Interactive day-by-day activity rhythm sparkbar for the visible month. */
export function CalendarMonthRhythm({
  year,
  month,
  daysInMonth,
  eventsByDate,
  selectedDay,
  todayIso,
  onSelectDay,
}: {
  year: number;
  month: number;
  daysInMonth: number;
  eventsByDate: Map<string, CalmEvent[]>;
  selectedDay: string;
  todayIso: string;
  onSelectDay: (iso: string) => void;
}) {
  const bars = useMemo(() => {
    const out: Array<{ iso: string; day: number; count: number; color: string }> = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const list = eventsByDate.get(iso) ?? [];
      out.push({
        iso,
        day: d,
        count: list.length,
        color: list.length > 0 ? CAT_COLORS[list[0].category] : '#cbd5e1',
      });
    }
    return out;
  }, [year, month, daysInMonth, eventsByDate]);

  const maxCount = Math.max(1, ...bars.map((b) => b.count));

  return (
    <div className="mb-4 px-1">
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
        <span>Month rhythm</span>
        <span className="tabular-nums">Tap a bar to jump</span>
      </div>
      <div className="flex items-end gap-[3px] h-10">
        {bars.map((b, idx) => {
          const hPct = b.count > 0 ? Math.max(26, (b.count / maxCount) * 100) : 12;
          const isSel = b.iso === selectedDay;
          const isToday = b.iso === todayIso;
          return (
            <button
              key={b.iso}
              type="button"
              onClick={() => onSelectDay(b.iso)}
              title={`${b.iso}: ${b.count} event${b.count === 1 ? '' : 's'}`}
              aria-label={`Jump to ${b.iso}, ${b.count} events`}
              className="group relative flex-1 h-full flex items-end justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-sm"
            >
              <span
                className={`animate-bar-rise w-full rounded-t-sm transition-transform duration-150 group-hover:scale-y-110 ${
                  isSel ? 'ring-1 ring-slate-900 dark:ring-white' : ''
                }`}
                style={{
                  height: `${hPct}%`,
                  backgroundColor:
                    b.count > 0
                      ? b.color
                      : isToday
                      ? '#38bdf8'
                      : 'rgba(148, 163, 184, 0.25)',
                  opacity: isSel || isToday || b.count > 0 ? 1 : 0.75,
                  animationDelay: `${idx * 12}ms`,
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Stacked category distribution bar inside Month at a glance. */
export function CalendarCategoryBar({ breakdown }: { breakdown: MonthCategoryStat[] }) {
  if (breakdown.length === 0) return null;
  return (
    <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5 p-0.5">
        {breakdown.map((item, idx) => (
          <motion.div
            key={item.category}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
            style={{
              width: `${Math.max(4, item.pct)}%`,
              backgroundColor: CAT_COLORS[item.category],
              transformOrigin: 'left center',
            }}
            className="h-full rounded-full"
            title={`${item.category}: ${item.count} (${item.pct}%)`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        {breakdown.map((item) => (
          <span key={item.category} className="inline-flex items-center gap-1.5 tabular-nums">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: CAT_COLORS[item.category] }}
            />
            {item.category}
            <span className="text-slate-400">{item.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Interactive hourly timeline for the Today view. */
export function CalendarTodayTimeline({
  events,
  isToday,
  celebratingId,
  onToggleDone,
  onDelete,
  onPickHour,
}: {
  events: CalmEvent[];
  isToday: boolean;
  celebratingId: { id: string; tick: number } | null;
  onToggleDone: (ev: CalmEvent) => void;
  onDelete: (ev: CalmEvent) => void;
  onPickHour: (hourLabel: string) => void;
}) {
  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const hours = useMemo(() => {
    const start = 6;
    const end = 22;
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, []);

  const allDayEvents = events.filter((e) => parseEventHour(e.time) === null);
  const timedByHour = useMemo(() => {
    const map = new Map<number, CalmEvent[]>();
    for (const ev of events) {
      const h = parseEventHour(ev.time);
      if (h === null) continue;
      const bucket = Math.min(22, Math.max(6, Math.floor(h)));
      const list = map.get(bucket) ?? [];
      list.push(ev);
      map.set(bucket, list);
    }
    return map;
  }, [events]);

  return (
    <div className="space-y-3">
      {allDayEvents.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-medium text-slate-400 mr-1">All day</span>
          {allDayEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-800/70"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: CAT_COLORS[ev.category] }}
              />
              <span className={ev.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}>
                {ev.title}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {hours.map((h, idx) => {
          const label = `${String(h).padStart(2, '0')}:00`;
          const items = timedByHour.get(h) ?? [];
          const isCurrentHour = isToday && Math.floor(currentHour) === h;
          const minutePct = isCurrentHour ? Math.max(0, Math.min(100, (currentHour - h) * 100)) : 0;

          return (
            <motion.div
              key={h}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.22, delay: Math.min(idx * 0.018, 0.28), ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex items-start gap-3 py-2 min-h-[44px]"
            >
              <span
                className={`font-mono-num text-[11px] w-12 pt-0.5 shrink-0 ${
                  isCurrentHour ? 'font-bold text-rose-500' : 'text-slate-400'
                }`}
              >
                {label}
              </span>

              <div className="relative flex-1 min-w-0 space-y-1.5">
                {isCurrentHour && (
                  <div
                    aria-hidden="true"
                    style={{ top: `${minutePct}%` }}
                    className="pointer-events-none absolute -left-2 right-0 z-10 flex items-center"
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-now-pulse shrink-0" />
                    <span className="h-[1.5px] flex-1 bg-rose-500/75" />
                  </div>
                )}

                {items.length > 0 ? (
                  items.map((ev) => (
                    <motion.div
                      key={ev.id}
                      layout
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="relative flex items-center gap-2.5 rounded-xl px-3 py-2 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800/70 hover:shadow-xs transition-shadow"
                    >
                      <span
                        className="w-1.5 h-6 rounded-full shrink-0"
                        style={{ backgroundColor: CAT_COLORS[ev.category] }}
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold truncate ${
                            ev.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {ev.title}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 truncate tabular-nums">
                          {ev.time}
                          {ev.location ? (
                            <>
                              <span>·</span>
                              <MapPin className="w-3 h-3 shrink-0" />
                              {ev.location}
                            </>
                          ) : null}
                          <span>·</span>
                          {ev.category}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDelete(ev)}
                        aria-label={`Delete '${ev.title}'`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => onToggleDone(ev)}
                          aria-label={ev.done ? `Mark '${ev.title}' incomplete` : `Mark '${ev.title}' complete`}
                          className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-all ${
                            ev.done
                              ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                              : 'border-slate-300 dark:border-slate-600 hover:border-emerald-400 hover:scale-110'
                          }`}
                        >
                          {ev.done && <Check className="w-3.5 h-3.5" />}
                        </button>
                        {celebratingId && celebratingId.id === ev.id && (
                          <ConfettiBurst trigger={celebratingId.tick} count={10} radius={34} />
                        )}
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={() => onPickHour(label)}
                    className="w-full h-7 rounded-lg text-left px-2 text-[11px] text-transparent group-hover:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center gap-1 cursor-pointer focus-visible:text-slate-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
                    aria-label={`Schedule at ${label}`}
                  >
                    <Plus className="w-3 h-3" />
                    Add at {label}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/** Gentle animated empty-day illustration. */
export function CalendarOpenDayArt() {
  return (
    <div className="py-6 text-center flex flex-col items-center gap-2">
      <svg viewBox="0 0 120 68" className="w-28 h-16" aria-hidden="true">
        <defs>
          <radialGradient id="openDayGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="36" r="24" fill="url(#openDayGlow)" className="animate-sun-halo" />
        <circle cx="60" cy="36" r="10" fill="#fde68a" className="animate-float-gentle" />
        <g className="animate-cloud" opacity="0.9">
          <ellipse cx="44" cy="40" rx="14" ry="5" fill="#e2e8f0" />
          <ellipse cx="52" cy="36" rx="8" ry="5" fill="#f1f5f9" />
        </g>
        <line x1="20" y1="54" x2="100" y2="54" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Open day — add an event or tap an unscheduled task above.
      </p>
    </div>
  );
}
