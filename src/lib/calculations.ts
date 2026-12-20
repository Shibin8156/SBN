import {
  CHECKIN_TAGS,
  type BowelRow,
  type CheckinRow,
  type DoseRow,
  type LeakRow,
  type LifeCareStore,
  type UrineRow,
  type WaterRow,
} from './types';
import { rows } from './store';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function nowInKolkata(): { date: string; hm: string; when: string; ms: number } {
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
    let hh = get('hour');
    if (hh === '24') hh = '00';
    const date = `${get('year')}-${get('month')}-${get('day')}`;
    const hm = `${hh}:${get('minute')}`;
    return { date, hm, when: `${date}T${hm}`, ms: now.getTime() };
  } catch {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return { date, hm, when: `${date}T${hm}`, ms: d.getTime() };
  }
}

export function parseWhenToMinutes(when: string): number | null {
  if (!when || when.length < 16) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(when);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  return Math.floor(Date.UTC(y, mo, d, h, min) / 60000);
}

export function formatDateShort(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return dateStr;
  const day = Number(m[3]);
  const mon = MONTHS_SHORT[Number(m[2]) - 1] || m[2];
  return `${day} ${mon}`;
}

export function formatDateWithYear(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return dateStr;
  const day = Number(m[3]);
  const mon = MONTHS_SHORT[Number(m[2]) - 1] || m[2];
  return `${day} ${mon} ${m[1]}`;
}

export function formatMonthYear(ym: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(ym);
  if (!m) return ym;
  const mon = MONTHS_SHORT[Number(m[2]) - 1] || m[2];
  return `${mon} ${m[1]}`;
}

export function formatTime12(input: string): string {
  if (!input) return '';
  const hm = input.includes('T') ? input.slice(11, 16) : input.slice(0, 5);
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm);
  if (!m) return input;
  const h24 = Number(m[1]);
  const min = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${suffix}`;
}

export function formatDurationMin(totalMin: number | null): string {
  if (totalMin === null || !Number.isFinite(totalMin) || totalMin < 0) return 'Not recorded';
  const h = Math.floor(totalMin / 60);
  const m = Math.round(totalMin % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function addDays(dateKey: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const res: string[] = [];
  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard < 400) {
    res.push(cur);
    cur = addDays(cur, 1);
    guard += 1;
  }
  return res;
}

export function isNightWhen(when: string): boolean {
  const hm = when.slice(11, 16);
  const m = /^(\d{2}):(\d{2})$/.exec(hm);
  if (!m) return false;
  const mins = Number(m[1]) * 60 + Number(m[2]);
  return mins >= 22 * 60 || mins < 6 * 60;
}

export interface EnrichedUrineEvent extends UrineRow {
  gapMin: number | null;
  prevWhen: string | null;
  overnight: boolean;
  overTarget: boolean;
  isNight: boolean;
}

export interface EnrichedLeak extends LeakRow {
  sincePrevMin: number | null;
  prevCathWhen: string | null;
  prevCathMl: number | null;
}

export function getSortedCatheterisations(store: LifeCareStore): EnrichedUrineEvent[] {
  const targetMin = (store.settings.targetH || 4) * 60;
  const raw = rows(store, 'urine')
    .filter((r) => Boolean(r.when) && !r.total)
    .slice()
    .sort((a, b) => {
      if (a.when !== b.when) return a.when < b.when ? -1 : 1;
      return (a.created || '') < (b.created || '') ? -1 : 1;
    });

  return raw.map((ev, idx) => {
    const prev = idx > 0 ? raw[idx - 1] : null;
    const curM = parseWhenToMinutes(ev.when);
    const prevM = prev ? parseWhenToMinutes(prev.when) : null;
    let gapMin: number | null = null;
    let overnight = false;
    if (curM !== null && prevM !== null && prev) {
      const diff = curM - prevM;
      if (diff >= 0 && diff <= 1440) {
        gapMin = diff;
        overnight = prev.when.slice(0, 10) !== ev.when.slice(0, 10);
      }
    }
    return {
      ...ev,
      gapMin,
      prevWhen: prev ? prev.when : null,
      overnight,
      overTarget: gapMin !== null && gapMin > targetMin,
      isNight: isNightWhen(ev.when),
    };
  });
}

export function getLeakTimeSincePrevCath(
  leakWhen: string,
  sortedCaths: EnrichedUrineEvent[]
): { minutes: number | null; prevWhen: string | null; prevMl: number | null } {
  const leakM = parseWhenToMinutes(leakWhen);
  if (leakM === null) return { minutes: null, prevWhen: null, prevMl: null };
  let latest: EnrichedUrineEvent | null = null;
  for (const ev of sortedCaths) {
    if (ev.when <= leakWhen) {
      latest = ev;
    } else {
      break;
    }
  }
  if (!latest) return { minutes: null, prevWhen: null, prevMl: null };
  const prevM = parseWhenToMinutes(latest.when);
  if (prevM === null) return { minutes: null, prevWhen: null, prevMl: null };
  const diff = leakM - prevM;
  return {
    minutes: diff >= 0 ? diff : null,
    prevWhen: latest.when,
    prevMl: typeof latest.ml === 'number' ? latest.ml : null,
  };
}

export function isFeverCheckin(c: CheckinRow | null | undefined): { fever: boolean; high: boolean; tempNum: number | null } {
  if (!c) return { fever: false, high: false, tempNum: null };
  const tempNum = c.temp && !Number.isNaN(Number(c.temp)) ? Number(c.temp) : null;
  const hasFeverTag = Array.isArray(c.tags) && c.tags.some((t) => {
    const def = CHECKIN_TAGS.find((d) => d.id === t);
    return Boolean(def?.isFever) || /fever/i.test(t);
  });
  const high = tempNum !== null && tempNum >= 39;
  const fever = (tempNum !== null && tempNum >= 37.8) || hasFeverTag;
  return { fever, high, tempNum };
}

export interface DayStats {
  date: string;
  hasAnyEntry: boolean;
  events: EnrichedUrineEvent[];
  count: number;
  totalMl: number;
  gaps: number[];
  longestGap: number | null;
  avgGap: number | null;
  overTargetCount: number;
  nightCount: number;
  leaks: EnrichedLeak[];
  drinks: {
    count: number;
    totalMl: number;
    perKind: Record<string, number>;
    rows: WaterRow[];
  };
  doses: DoseRow[];
  bowels: BowelRow[];
  checkin: CheckinRow | null;
  fever: boolean;
  highFever: boolean;
  tempNum: number | null;
}

export function getDayStats(
  store: LifeCareStore,
  dateKey: string,
  precomputedCaths?: EnrichedUrineEvent[]
): DayStats {
  const caths = precomputedCaths ?? getSortedCatheterisations(store);
  const events = caths.filter((e) => e.when.slice(0, 10) === dateKey);
  const totalMl = events.reduce((acc, e) => acc + (typeof e.ml === 'number' ? e.ml : 0), 0);
  const gaps = events.map((e) => e.gapMin).filter((g): g is number => g !== null);
  const longestGap = gaps.length > 0 ? Math.max(...gaps) : null;
  const avgGap = gaps.length > 0 ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const overTargetCount = events.filter((e) => e.overTarget).length;
  const nightCount = events.filter((e) => e.isNight).length;

  const leakRows = rows(store, 'leak')
    .filter((l) => l.when.slice(0, 10) === dateKey)
    .slice()
    .sort((a, b) => (a.when < b.when ? -1 : 1));
  const leaks: EnrichedLeak[] = leakRows.map((l) => {
    const info = getLeakTimeSincePrevCath(l.when, caths);
    return {
      ...l,
      sincePrevMin: info.minutes,
      prevCathWhen: info.prevWhen,
      prevCathMl: info.prevMl,
    };
  });

  const drinkRows = rows(store, 'water')
    .filter((w) => w.when.slice(0, 10) === dateKey)
    .slice()
    .sort((a, b) => (a.when < b.when ? -1 : 1));
  const perKind: Record<string, number> = {};
  let drinkMl = 0;
  for (const w of drinkRows) {
    const kind = w.kind || 'Water';
    const ml = Number(w.ml) || 0;
    drinkMl += ml;
    perKind[kind] = (perKind[kind] || 0) + ml;
  }

  const doses = rows(store, 'dose')
    .filter((d) => d.when.slice(0, 10) === dateKey)
    .slice()
    .sort((a, b) => (a.when < b.when ? -1 : 1));

  const bowels = rows(store, 'bowel')
    .filter((b) => b.when.slice(0, 10) === dateKey)
    .slice()
    .sort((a, b) => (a.when < b.when ? -1 : 1));

  const checkin = rows(store, 'checkin').find((c) => c.date === dateKey) ?? null;
  const feverState = isFeverCheckin(checkin);

  const hasAnyEntry =
    events.length > 0 ||
    leaks.length > 0 ||
    drinkRows.length > 0 ||
    doses.length > 0 ||
    bowels.length > 0 ||
    Boolean(checkin);

  return {
    date: dateKey,
    hasAnyEntry,
    events,
    count: events.length,
    totalMl,
    gaps,
    longestGap,
    avgGap,
    overTargetCount,
    nightCount,
    leaks,
    drinks: {
      count: drinkRows.length,
      totalMl: drinkMl,
      perKind,
      rows: drinkRows,
    },
    doses,
    bowels,
    checkin,
    fever: feverState.fever,
    highFever: feverState.high,
    tempNum: feverState.tempNum,
  };
}

export function getAllLoggedDates(store: LifeCareStore): string[] {
  const dates = new Set<string>();
  for (const u of rows(store, 'urine')) {
    if (!u.total && u.when) dates.add(u.when.slice(0, 10));
  }
  for (const w of rows(store, 'water')) if (w.when) dates.add(w.when.slice(0, 10));
  for (const l of rows(store, 'leak')) if (l.when) dates.add(l.when.slice(0, 10));
  for (const b of rows(store, 'bowel')) if (b.when) dates.add(b.when.slice(0, 10));
  for (const d of rows(store, 'dose')) if (d.when) dates.add(d.when.slice(0, 10));
  for (const c of rows(store, 'checkin')) if (c.date) dates.add(c.date);
  return Array.from(dates).sort();
}

export interface UsualStats {
  daysCount: number;
  avgCaths: number | null;
  avgUrineMl: number | null;
  avgFluidsMl: number | null;
  avgLeaks: number | null;
  avgDoses: number | null;
  avgGapMin: number | null;
}

export function getUsualStats(store: LifeCareStore, beforeDateKey: string): UsualStats {
  const caths = getSortedCatheterisations(store);
  const priorDates = getAllLoggedDates(store).filter((d) => d < beforeDateKey);
  const last7 = priorDates.slice(-7);
  if (last7.length === 0) {
    return {
      daysCount: 0,
      avgCaths: null,
      avgUrineMl: null,
      avgFluidsMl: null,
      avgLeaks: null,
      avgDoses: null,
      avgGapMin: null,
    };
  }
  const dayStats = last7.map((d) => getDayStats(store, d, caths));
  const n = dayStats.length;
  const allGaps = dayStats.flatMap((ds) => ds.gaps);
  return {
    daysCount: n,
    avgCaths: Number((dayStats.reduce((a, s) => a + s.count, 0) / n).toFixed(1)),
    avgUrineMl: Math.round(dayStats.reduce((a, s) => a + s.totalMl, 0) / n),
    avgFluidsMl: Math.round(dayStats.reduce((a, s) => a + s.drinks.totalMl, 0) / n),
    avgLeaks: Number((dayStats.reduce((a, s) => a + s.leaks.length, 0) / n).toFixed(1)),
    avgDoses: Number((dayStats.reduce((a, s) => a + s.doses.length, 0) / n).toFixed(1)),
    avgGapMin: allGaps.length > 0 ? Math.round(allGaps.reduce((a, b) => a + b, 0) / allGaps.length) : null,
  };
}

export function getDaysSinceLastBowel(store: LifeCareStore, asOfDate: string): { days: number; lastWhen: string } | null {
  const list = rows(store, 'bowel')
    .filter((b) => b.when && b.when.slice(0, 10) <= asOfDate)
    .slice()
    .sort((a, b) => (a.when < b.when ? -1 : 1));
  if (list.length === 0) return null;
  const last = list[list.length - 1];
  const lastD = last.when.slice(0, 10);
  const m1 = parseWhenToMinutes(`${lastD}T00:00`);
  const m2 = parseWhenToMinutes(`${asOfDate}T00:00`);
  if (m1 === null || m2 === null) return null;
  const days = Math.round((m2 - m1) / 1440);
  return { days: Math.max(0, days), lastWhen: last.when };
}

export function getLoggedMonths(store: LifeCareStore): string[] {
  const months = new Set<string>();
  for (const d of getAllLoggedDates(store)) {
    months.add(d.slice(0, 7));
  }
  return Array.from(months).sort().reverse();
}

export function toPdfSafeText(str: string): string {
  if (!str) return '';
  return str.replace(/[^\x20-\x7E]/g, '?');
}

export function getTimeOfDayBucket(when: string): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const h = Number(when.slice(11, 13));
  if (h >= 6 && h < 12) return 'Morning';
  if (h >= 12 && h < 17) return 'Afternoon';
  if (h >= 17 && h < 22) return 'Evening';
  return 'Night';
}
