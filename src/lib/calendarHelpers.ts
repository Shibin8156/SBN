import type { CalmEvent } from './calmLifeTypes';

export interface CalendarCell {
  iso: string;
  day: number;
  inMonth: boolean;
  isWeekend: boolean;
}

export interface MonthCategoryStat {
  category: CalmEvent['category'];
  count: number;
  pct: number;
}

export interface MonthStats {
  daysInMonth: number;
  totalEvents: number;
  completedEvents: number;
  completionPct: number;
  bookedDays: number;
  freeDays: number;
  busiestDay: { iso: string; count: number } | null;
  categoryBreakdown: MonthCategoryStat[];
}

export const CALENDAR_CATEGORIES: CalmEvent['category'][] = [
  'Work',
  'Life',
  'Family',
  'Health',
  'Money',
  'Trips',
];

/** Formats a local Date into YYYY-MM-DD without UTC timezone drift. */
export function toLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parses YYYY-MM-DD into a local midnight Date. */
export function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

/** Shifts an ISO date string by `deltaDays` days. */
export function shiftIsoDay(iso: string, deltaDays: number): string {
  const d = parseLocalIso(iso);
  d.setDate(d.getDate() + deltaDays);
  return toLocalIso(d);
}

/** Builds a Monday-first month grid containing every day of the month (35 or 42 cells). */
export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(year, month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < startWeekday; i++) {
    const prev = new Date(year, month, -startWeekday + i + 1);
    const wd = (prev.getDay() + 6) % 7;
    cells.push({
      iso: toLocalIso(prev),
      day: prev.getDate(),
      inMonth: false,
      isWeekend: wd >= 5,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const cur = new Date(year, month, d);
    const wd = (cur.getDay() + 6) % 7;
    cells.push({
      iso: toLocalIso(cur),
      day: d,
      inMonth: true,
      isWeekend: wd >= 5,
    });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const next = new Date(year, month + 1, nextDay++);
    const wd = (next.getDay() + 6) % 7;
    cells.push({
      iso: toLocalIso(next),
      day: next.getDate(),
      inMonth: false,
      isWeekend: wd >= 5,
    });
  }

  return cells;
}

/** Builds the Monday-to-Sunday week containing `anchorIso`. */
export function buildWeekGrid(anchorIso: string): CalendarCell[] {
  const anchor = parseLocalIso(anchorIso);
  const wd = (anchor.getDay() + 6) % 7; // Mon=0
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - wd);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    cells.push({
      iso: toLocalIso(d),
      day: d.getDate(),
      inMonth: d.getMonth() === anchor.getMonth(),
      isWeekend: i >= 5,
    });
  }
  return cells;
}

/** Computes summary stats and category distribution for a given year/month. */
export function computeMonthStats(events: CalmEvent[], year: number, month: number): MonthStats {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const inMonth = events.filter((e) => e.date.startsWith(prefix));
  const completedEvents = inMonth.filter((e) => e.done).length;
  const byDay = new Map<string, number>();
  const byCat = new Map<CalmEvent['category'], number>();

  for (const ev of inMonth) {
    byDay.set(ev.date, (byDay.get(ev.date) ?? 0) + 1);
    byCat.set(ev.category, (byCat.get(ev.category) ?? 0) + 1);
  }

  let busiestDay: { iso: string; count: number } | null = null;
  for (const [iso, count] of byDay.entries()) {
    if (!busiestDay || count > busiestDay.count) {
      busiestDay = { iso, count };
    }
  }

  const totalEvents = inMonth.length;
  const bookedDays = byDay.size;
  const categoryBreakdown: MonthCategoryStat[] = CALENDAR_CATEGORIES.map((category) => {
    const count = byCat.get(category) ?? 0;
    return {
      category,
      count,
      pct: totalEvents > 0 ? Math.round((count / totalEvents) * 100) : 0,
    };
  }).filter((s) => s.count > 0);

  return {
    daysInMonth,
    totalEvents,
    completedEvents,
    completionPct: totalEvents > 0 ? Math.round((completedEvents / totalEvents) * 100) : 0,
    bookedDays,
    freeDays: Math.max(0, daysInMonth - bookedDays),
    busiestDay,
    categoryBreakdown,
  };
}

/** Maps a day's event count to a heat level 0..3 for subtle calendar cell tinting. */
export function computeHeatLevel(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  return 3;
}

/** Parses an event's HH:MM time into fractional hours (0..24), or null if all-day/invalid. */
export function parseEventHour(time?: string): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h + m / 60;
}
