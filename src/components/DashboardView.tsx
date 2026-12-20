import React from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { CHECKIN_TAGS, type LifeCareStore, type TableName } from '../lib/types';
import {
  addDays,
  formatDateShort,
  formatDurationMin,
  formatTime12,
  getDayStats,
  getDaysSinceLastBowel,
  getSortedCatheterisations,
  getUsualStats,
} from '../lib/calculations';
import { DisclaimerBanner } from './UiPrimitives';
import type { EntryKind } from './EntryForms';

interface DashboardViewProps {
  store: LifeCareStore;
  selectedDate: string;
  onChangeDate: (d: string) => void;
  onEdit: (kind: EntryKind, id?: string) => void;
  onDelete: (table: TableName, id: string, label: string) => void;
}

export function DashboardView({
  store,
  selectedDate,
  onChangeDate,
  onEdit,
  onDelete,
}: DashboardViewProps) {
  const caths = getSortedCatheterisations(store);
  const stats = getDayStats(store, selectedDate, caths);
  const usual = getUsualStats(store, selectedDate);
  const bowelSince = getDaysSinceLastBowel(store, selectedDate);
  const targetH = store.settings.targetH || 4;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-1 rounded-xl border px-1" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={() => onChangeDate(addDays(selectedDate, -1))}
            aria-label="Previous day"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold tabular-nums px-1">{formatDateShort(selectedDate)}</span>
          <button
            type="button"
            onClick={() => onChangeDate(addDays(selectedDate, 1))}
            aria-label="Next day"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <DisclaimerBanner compact />

      {!stats.hasAnyEntry && (
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <p className="text-sm font-semibold">No entry on {formatDateShort(selectedDate)}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            A day with no entries is unknown — never zero and never leak-free.
          </p>
        </div>
      )}

      {/* 7-day Usual comparison */}
      <section
        className="rounded-2xl border p-4 space-y-2"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Day vs Usual</h2>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            {usual.daysCount > 0 ? `Usual = prev ${usual.daysCount} logged days` : 'No prior logged days'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Catheterisations</span>
            <div className="font-semibold mt-0.5">
              {stats.hasAnyEntry ? `${stats.count} (${stats.totalMl} ml)` : 'No entry'}
              {usual.avgCaths !== null ? ` · Usual ${usual.avgCaths} (${usual.avgUrineMl} ml)` : ''}
            </div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Fluids</span>
            <div className="font-semibold mt-0.5">
              {stats.drinks.count > 0 ? `${stats.drinks.totalMl} ml` : 'No entry'}
              {usual.avgFluidsMl !== null ? ` · Usual ${usual.avgFluidsMl} ml` : ''}
            </div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Average gap</span>
            <div className="font-semibold mt-0.5">
              {stats.avgGap !== null ? formatDurationMin(stats.avgGap) : 'Not recorded'}
              {usual.avgGapMin !== null ? ` · Usual ${formatDurationMin(usual.avgGapMin)}` : ''}
            </div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Leaks</span>
            <div className="font-semibold mt-0.5">
              {stats.hasAnyEntry ? `${stats.leaks.length}` : 'No entry'}
              {usual.avgLeaks !== null ? ` · Usual ${usual.avgLeaks}` : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Catheterisations */}
      <section className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--urine)' }}>
            Catheterisations ({stats.count > 0 ? `${stats.count} · ${stats.totalMl} ml` : 'No entry'})
          </h2>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Target ≤ {targetH}h</span>
        </div>
        {stats.events.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry for this date.</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {stats.events.map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-start justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <div className="text-sm font-semibold tabular-nums">
                    {formatTime12(ev.when)} · {typeof ev.ml === 'number' ? `${ev.ml} ml` : 'Amount not recorded'}
                  </div>
                  <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                    {ev.cls === 'routine' ? 'Scheduled' : ev.cls === 'extra' ? 'Extra' : 'Unclassified'}
                    {ev.gapMin !== null
                      ? ` · Gap ${formatDurationMin(ev.gapMin)}${ev.overnight ? ' (overnight)' : ''}${ev.overTarget ? ` · Over ${targetH}h` : ''}`
                      : ''}
                    {ev.delay ? ` · Delay: ${ev.delay}` : ''}
                  </div>
                  {(ev.color || ev.clarity || ev.note) && (
                    <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                      {[ev.color, ev.clarity, ev.note].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEdit('urine', ev.id)}
                    aria-label={`Edit catheterisation at ${formatTime12(ev.when)}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete('urine', ev.id, 'Catheterisation deleted')}
                    aria-label={`Delete catheterisation at ${formatTime12(ev.when)}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Fluids */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--water)' }}>
          Fluids ({stats.drinks.count > 0 ? `${stats.drinks.totalMl} ml` : 'No entry'})
        </h2>
        {stats.drinks.count === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry for this date.</p>
        ) : (
          <>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {Object.entries(stats.drinks.perKind).map(([k, v]) => `${k}: ${v} ml`).join(' · ')}
            </p>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {stats.drinks.rows.map((w) => (
                <div key={w.id} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                  <div className="text-sm tabular-nums">
                    {formatTime12(w.when)} · {w.ml} ml · {w.kind}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => onEdit('water', w.id)} aria-label="Edit drink" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => onDelete('water', w.id, 'Drink deleted')} aria-label="Delete drink" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Leaks */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--leak)' }}>
          Leaks ({stats.leaks.length > 0 ? stats.leaks.length : 'No entry'})
        </h2>
        {stats.leaks.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry for this date.</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {stats.leaks.map((l) => (
              <div key={l.id} className="py-2 flex items-start justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="text-sm font-semibold tabular-nums">
                    {formatTime12(l.when)} · {l.level}
                  </div>
                  <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                    {l.sincePrevMin !== null && l.prevCathWhen
                      ? `${formatDurationMin(l.sincePrevMin)} after prev catheterisation (${formatTime12(l.prevCathWhen)})`
                      : 'No prior catheterisation recorded'}
                    {l.trigger ? ` · ${l.trigger}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit('leak', l.id)} aria-label="Edit leak" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => onDelete('leak', l.id, 'Leak deleted')} aria-label="Delete leak" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Medicine & Bowel & Check-in */}
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--dose)' }}>
          Medicines ({stats.doses.length > 0 ? stats.doses.length : 'No entry'})
        </h2>
        {stats.doses.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry for this date.</p>
        ) : (
          stats.doses.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="tabular-nums">{formatTime12(d.when)} · {d.name}{d.dose ? ` (${d.dose})` : ''}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => onEdit('dose', d.id)} aria-label="Edit dose" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => onDelete('dose', d.id, 'Dose deleted')} aria-label="Delete dose" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}

        <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--bowel)' }}>
              Bowel ({stats.bowels.length > 0 ? stats.bowels.length : 'No entry'})
            </h2>
            <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
              {bowelSince ? `${bowelSince.days}d since last entry` : 'No prior bowel entry'}
            </span>
          </div>
          {stats.bowels.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-2 text-sm mt-1">
              <span className="tabular-nums">{formatTime12(b.when)} · {[b.type, b.amt, b.how].filter(Boolean).join(' · ')}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => onEdit('bowel', b.id)} aria-label="Edit bowel entry" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => onDelete('bowel', b.id, 'Bowel entry deleted')} aria-label="Delete bowel entry" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Day check-in</h2>
            <button
              type="button"
              onClick={() => onEdit('checkin')}
              className="min-h-[40px] px-3 rounded-lg border text-xs font-medium"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              {stats.checkin ? 'Edit check-in' : 'Add check-in'}
            </button>
          </div>
          {stats.checkin ? (
            <div className="mt-1.5 space-y-1 text-xs">
              <div className="font-semibold">
                {stats.tempNum !== null ? `Temp: ${stats.tempNum} °C` : 'Temp: Not recorded'}
                {stats.highFever ? ' · HIGH FEVER' : stats.fever ? ' · Fever day' : ''}
                {stats.checkin.spasm ? ` · Spasms: ${stats.checkin.spasm}` : ''}
              </div>
              {stats.checkin.tags.length > 0 && (
                <div style={{ color: 'var(--muted)' }}>
                  {stats.checkin.tags
                    .map((id) => CHECKIN_TAGS.find((t) => t.id === id)?.label || id)
                    .join(' · ')}
                </div>
              )}
              {stats.checkin.note && <p style={{ color: 'var(--muted)' }}>{stats.checkin.note}</p>}
            </div>
          ) : (
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>No entry for this date.</p>
          )}
        </div>
      </section>
    </div>
  );
}
