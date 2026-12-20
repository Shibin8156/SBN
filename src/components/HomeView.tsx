import React from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Droplets,
  FileHeart,
  HeartPulse,
  LayoutDashboard,
  LineChart,
  Pill,
  ShieldAlert,
  Sparkles,
  StickyNote,
  Waves,
} from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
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
import { DisclaimerBanner, LifeCareLogo } from './UiPrimitives';

export type ScreenRoute =
  | 'home'
  | 'dashboard'
  | 'report'
  | 'settings'
  | 'section-water'
  | 'section-urine'
  | 'section-medicine'
  | 'section-leak'
  | 'section-bowel'
  | 'bladder-reports'
  | 'patterns'
  | 'diary-history'
  | 'insights'
  | 'records'
  | 'reminders'
  | 'notes'
  | 'bible'
  | 'health-charts'
  | 'emergency';

interface HomeViewProps {
  store: LifeCareStore;
  selectedDate: string;
  onChangeDate: (d: string) => void;
  onNavigate: (route: ScreenRoute) => void;
}

export function HomeView({ store, selectedDate, onChangeDate, onNavigate }: HomeViewProps) {
  const now = nowInKolkata();
  const isToday = selectedDate === now.date;
  const caths = getSortedCatheterisations(store);
  const stats = getDayStats(store, selectedDate, caths);

  // Latest catheterisation at or before selectedDate (or current time if today)
  const cutoffWhen = isToday ? now.when : `${selectedDate}T23:59`;
  const relevantCaths = caths.filter((c) => c.when <= cutoffWhen);
  const lastCath = relevantCaths.length > 0 ? relevantCaths[relevantCaths.length - 1] : null;
  let elapsedMin: number | null = null;
  if (lastCath) {
    const lastM = parseWhenToMinutes(lastCath.when);
    const refM = parseWhenToMinutes(isToday ? now.when : `${selectedDate}T23:59`);
    if (lastM !== null && refM !== null && refM >= lastM) {
      elapsedMin = refM - lastM;
    }
  }
  const targetH = store.settings.targetH || 4;
  const overTarget = elapsedMin !== null && elapsedMin > targetH * 60;

  return (
    <div className="space-y-4">
      {/* Top logo & title (Desktop) + Today button (Mobile & Desktop) */}
      <header className={`${isToday ? 'hidden md:flex' : 'flex'} items-center justify-between gap-3 pt-1`}>
        <div className="hidden md:flex items-center gap-2.5">
          <LifeCareLogo size={30} />
          <h1 className="font-display text-2xl font-bold tracking-tight">LifeCare</h1>
        </div>
        {!isToday && (
          <button
            type="button"
            onClick={() => onChangeDate(now.date)}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold ml-auto"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)', backgroundColor: 'var(--card)' }}
          >
            Jump to Today
          </button>
        )}
      </header>

      <DisclaimerBanner compact />

      {/* Date selector */}
      <div
        className="flex items-center justify-between rounded-2xl border px-2 py-1"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => onChangeDate(addDays(selectedDate, -1))}
          aria-label="Previous day"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
          style={{ color: 'var(--text)' }}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="relative flex items-center justify-center min-h-[44px] px-3 rounded-xl">
          <span className="text-sm font-semibold tabular-nums">
            {formatDateShort(selectedDate)}{isToday ? ' · Today' : ` ${selectedDate.slice(0, 4)}`}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            aria-label="Choose diary date"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
        <button
          type="button"
          onClick={() => onChangeDate(addDays(selectedDate, 1))}
          aria-label="Next day"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
          style={{ color: 'var(--text)' }}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Hero: Last Catheterisation Card */}
      <section
        className="rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        aria-label="Last catheterisation summary"
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
            {isToday ? 'Time since last catheterisation' : `Last catheterisation up to ${formatDateShort(selectedDate)}`}
          </span>
          {overTarget && (
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Over {targetH} h
            </span>
          )}
        </div>

        {lastCath ? (
          <div>
            <div className="font-display text-3xl font-bold tabular-nums tracking-tight my-1">
              {isToday && elapsedMin !== null ? `${formatDurationMin(elapsedMin)} ago` : formatTime12(lastCath.when)}
            </div>
            <p className="text-sm tabular-nums" style={{ color: 'var(--muted)' }}>
              {formatDateShort(lastCath.when.slice(0, 10))} · {formatTime12(lastCath.when)}
              {typeof lastCath.ml === 'number' ? ` · ${lastCath.ml} ml` : ''}
              {lastCath.cls === 'routine' ? ' · Scheduled' : lastCath.cls === 'extra' ? ' · Extra' : ''}
            </p>
          </div>
        ) : (
          <div>
            <div className="font-display text-2xl font-semibold my-1" style={{ color: 'var(--muted)' }}>
              No entry
            </div>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Tap + below to record your first catheterisation.
            </p>
          </div>
        )}
      </section>

      {/* Four KPI tiles */}
      <section className="grid grid-cols-2 gap-3" aria-label="Daily totals">
        <button
          type="button"
          onClick={() => onNavigate('section-urine')}
          className="text-left rounded-2xl border p-3.5 min-h-[88px] transition-colors"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span className="block text-xs font-medium mb-1" style={{ color: 'var(--urine)' }}>
            Catheterisations
          </span>
          <span className="block font-display text-lg font-bold tabular-nums">
            {stats.count > 0 ? `${stats.count} · ${stats.totalMl} ml` : 'No entry'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('section-water')}
          className="text-left rounded-2xl border p-3.5 min-h-[88px] transition-colors"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span className="block text-xs font-medium mb-1" style={{ color: 'var(--water)' }}>
            Fluids
          </span>
          <span className="block font-display text-lg font-bold tabular-nums">
            {stats.drinks.count > 0 ? `${stats.drinks.totalMl} / ${store.settings.waterGoal} ml` : 'No entry'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('section-leak')}
          className="text-left rounded-2xl border p-3.5 min-h-[88px] transition-colors"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span className="block text-xs font-medium mb-1" style={{ color: 'var(--leak)' }}>
            Leaks
          </span>
          <span className="block font-display text-lg font-bold tabular-nums">
            {stats.leaks.length > 0 ? `${stats.leaks.length} logged` : 'No entry'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('section-medicine')}
          className="text-left rounded-2xl border p-3.5 min-h-[88px] transition-colors"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span className="block text-xs font-medium mb-1" style={{ color: 'var(--dose)' }}>
            Medicine doses
          </span>
          <span className="block font-display text-lg font-bold tabular-nums">
            {stats.doses.length > 0 ? `${stats.doses.length} taken` : 'No entry'}
          </span>
        </button>
      </section>

      {/* Five round shortcut buttons -> open section report & list */}
      <section aria-label="Section reports">
        <div className="grid grid-cols-5 gap-2">
          {[
            { label: 'Water', route: 'section-water' as ScreenRoute, color: 'var(--water)', Icon: Droplets },
            { label: 'Urine', route: 'section-urine' as ScreenRoute, color: 'var(--urine)', Icon: Activity },
            { label: 'Medicine', route: 'section-medicine' as ScreenRoute, color: 'var(--dose)', Icon: Pill },
            { label: 'Leak', route: 'section-leak' as ScreenRoute, color: 'var(--leak)', Icon: Waves },
            { label: 'Bowel', route: 'section-bowel' as ScreenRoute, color: 'var(--bowel)', Icon: HeartPulse },
          ].map(({ label, route, color, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(route)}
              className="flex flex-col items-center gap-1.5 py-1 min-h-[68px]"
            >
              <span
                className="w-12 h-12 rounded-full border flex items-center justify-center"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color }}
              >
                <Icon className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Primary navigation rows */}
      <section
        className="rounded-2xl border divide-y overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        aria-label="Main sections"
      >
        {[
          { label: 'Full dashboard', sub: 'Day breakdown & 7-day usual comparison', route: 'dashboard' as ScreenRoute, Icon: LayoutDashboard },
          { label: 'Insights', sub: 'Charts, patterns & Ask AI', route: 'insights' as ScreenRoute, Icon: Sparkles },
          { label: 'Health records', sub: 'Scans, labs, prescriptions & basics', route: 'records' as ScreenRoute, Icon: FileHeart },
        ].map(({ label, sub, route, Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(route)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0">
                <div className="text-sm font-semibold">{label}</div>
                <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>{sub}</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </button>
        ))}
      </section>

      {/* Always-open More list */}
      <section aria-label="More tools">
        <h2 className="text-xs font-semibold mb-2 px-1" style={{ color: 'var(--muted)' }}>
          More
        </h2>
        <div
          className="rounded-2xl border divide-y overflow-hidden"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {[
            { label: 'Reminders', route: 'reminders' as ScreenRoute, Icon: Bell },
            { label: 'Quick notes', route: 'notes' as ScreenRoute, Icon: StickyNote },
            { label: 'Bible reading', route: 'bible' as ScreenRoute, Icon: BookOpen },
            { label: 'Health charts', route: 'health-charts' as ScreenRoute, Icon: LineChart },
            { label: 'Emergency card', route: 'emergency' as ScreenRoute, Icon: ShieldAlert },
          ].map(({ label, route, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(route)}
              className="w-full min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-3 text-left"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                <span className="text-sm font-medium">{label}</span>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
