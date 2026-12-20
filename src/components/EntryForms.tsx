import React, { useState } from 'react';
import {
  CHECKIN_TAGS,
  type BowelRow,
  type CheckinRow,
  type DoseRow,
  type LeakRow,
  type LifeCareStore,
  type UrineRow,
  type WaterRow,
} from '../lib/types';
import { findSlotConflict, rows, uid } from '../lib/store';
import { formatDateShort, formatTime12, nowInKolkata } from '../lib/calculations';
import { DragClockPicker } from './DragClockPicker';
import { SheetModal } from './UiPrimitives';

export type EntryKind = 'urine' | 'leak' | 'bowel' | 'dose' | 'water' | 'checkin';

export interface EntryModalState {
  kind: EntryKind;
  editId?: string;
  defaultDate?: string;
  returnTo?: string;
}

interface EntryFormsProps {
  modal: EntryModalState | null;
  store: LifeCareStore;
  onClose: () => void;
  onSaveRow: (
    kind: EntryKind,
    row: UrineRow | LeakRow | BowelRow | DoseRow | WaterRow | CheckinRow,
    extra?: { unclassifyUrineId?: string; markMedTaken?: { medId: string; date: string } }
  ) => void;
}

export function EntryFormModal({ modal, store, onClose, onSaveRow }: EntryFormsProps) {
  if (!modal) return null;

  const titles: Record<EntryKind, string> = {
    urine: modal.editId ? 'Edit catheterisation' : 'Log catheterisation',
    leak: modal.editId ? 'Edit leak' : 'Log urine leak',
    bowel: modal.editId ? 'Edit bowel movement' : 'Log bowel movement',
    dose: modal.editId ? 'Edit medicine dose' : 'Log medicine dose',
    water: modal.editId ? 'Edit drink' : 'Log drink',
    checkin: 'Daily check-in',
  };

  return (
    <SheetModal open={true} title={titles[modal.kind]} onClose={onClose}>
      {modal.kind === 'urine' && (
        <UrineForm store={store} editId={modal.editId} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
      {modal.kind === 'leak' && (
        <LeakForm store={store} editId={modal.editId} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
      {modal.kind === 'water' && (
        <WaterForm store={store} editId={modal.editId} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
      {modal.kind === 'dose' && (
        <DoseForm store={store} editId={modal.editId} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
      {modal.kind === 'bowel' && (
        <BowelForm store={store} editId={modal.editId} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
      {modal.kind === 'checkin' && (
        <CheckinForm store={store} defaultDate={modal.defaultDate} onClose={onClose} onSave={onSaveRow} />
      )}
    </SheetModal>
  );
}

function DateField({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
        Date ({formatDateShort(date)})
      </label>
      <input
        type="date"
        value={date}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
        style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
      />
    </div>
  );
}

function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(active ? '' : opt)}
              className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                color: active ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UrineForm({
  store,
  editId,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  editId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const existing = editId ? rows(store, 'urine').find((r) => r.id === editId) : undefined;
  const now = nowInKolkata();
  const [date, setDate] = useState(existing?.when.slice(0, 10) || defaultDate || now.date);
  const [hm, setHm] = useState(existing?.when.slice(11, 16) || now.hm);
  const [ml, setMl] = useState(existing?.ml !== undefined && existing?.ml !== '' ? String(existing.ml) : '');
  const [cls, setCls] = useState<'routine' | 'extra'>(existing?.cls === 'extra' ? 'extra' : 'routine');
  const [slot, setSlot] = useState<number>(existing?.slot ?? 0);
  const [showDetails, setShowDetails] = useState(Boolean(existing?.color || existing?.clarity || existing?.urg || existing?.note));
  const [color, setColor] = useState(existing?.color || '');
  const [clarity, setClarity] = useState(existing?.clarity || '');
  const [urg, setUrg] = useState(existing?.urg || '');
  const [note, setNote] = useState(existing?.note || '');
  const [delay, setDelay] = useState(existing?.delay || '');
  const [conflictRow, setConflictRow] = useState<UrineRow | null>(null);
  const [error, setError] = useState('');

  const routine = store.settings.routine;

  const buildRow = (): UrineRow => ({
    id: existing?.id || uid(),
    created: existing?.created || new Date().toISOString(),
    when: `${date}T${hm}`,
    ml: ml.trim() === '' ? '' : Number(ml),
    cls,
    slot: cls === 'routine' ? slot : null,
    slotHM: cls === 'routine' ? routine[slot] || '' : '',
    delay: delay.trim(),
    color,
    clarity,
    urg,
    note: note.trim(),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !hm) {
      setError('Please pick a date and time.');
      return;
    }
    if (ml.trim() !== '' && (Number.isNaN(Number(ml)) || Number(ml) < 0)) {
      setError('Please enter a valid urine amount in ml.');
      return;
    }
    if (cls === 'routine') {
      const conflict = findSlotConflict(rows(store, 'urine'), date, slot, existing?.id);
      if (conflict) {
        setConflictRow(conflict);
        return;
      }
    }
    onSave('urine', buildRow());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p className="text-xs px-3 py-2 rounded-lg border" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </p>
      )}

      {/* 1. Amount */}
      <div>
        <label htmlFor="urine-ml" className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
          Amount (ml)
        </label>
        <input
          id="urine-ml"
          type="number"
          inputMode="numeric"
          min="0"
          max="2000"
          placeholder="e.g. 300"
          value={ml}
          onChange={(e) => setMl(e.target.value)}
          className="w-full min-h-[46px] px-3 rounded-xl border text-base font-semibold tabular-nums mb-2"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <div className="flex flex-wrap gap-2">
          {store.settings.quickVolumes.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setMl(String(v))}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
              style={{
                backgroundColor: ml === String(v) ? 'var(--urine-soft)' : 'var(--card-elevated)',
                borderColor: ml === String(v) ? 'var(--urine)' : 'var(--border)',
                color: ml === String(v) ? 'var(--urine)' : 'var(--text)',
              }}
            >
              {v} ml
            </button>
          ))}
        </div>
      </div>

      {/* 2. Scheduled or Extra + Routine Slot */}
      <div>
        <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
          Type &amp; Routine Slot
        </span>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button
            type="button"
            onClick={() => setCls('routine')}
            className="min-h-[44px] rounded-xl border text-sm font-semibold"
            style={{
              backgroundColor: cls === 'routine' ? 'var(--urine-soft)' : 'var(--card-elevated)',
              borderColor: cls === 'routine' ? 'var(--urine)' : 'var(--border)',
              color: cls === 'routine' ? 'var(--urine)' : 'var(--text)',
            }}
          >
            Scheduled
          </button>
          <button
            type="button"
            onClick={() => setCls('extra')}
            className="min-h-[44px] rounded-xl border text-sm font-semibold"
            style={{
              backgroundColor: cls === 'extra' ? 'var(--urine-soft)' : 'var(--card-elevated)',
              borderColor: cls === 'extra' ? 'var(--urine)' : 'var(--border)',
              color: cls === 'extra' ? 'var(--urine)' : 'var(--text)',
            }}
          >
            Extra
          </button>
        </div>

        {cls === 'routine' && (
          <div className="flex flex-wrap gap-2">
            {routine.map((rTime, idx) => (
              <button
                key={rTime + idx}
                type="button"
                onClick={() => setSlot(idx)}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-medium tabular-nums"
                style={{
                  backgroundColor: slot === idx ? 'var(--accent)' : 'var(--card-elevated)',
                  borderColor: slot === idx ? 'var(--accent)' : 'var(--border)',
                  color: slot === idx ? 'var(--accent-fg)' : 'var(--text)',
                }}
              >
                {formatTime12(rTime)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Date & Drag Clock Time */}
      <DateField date={date} onChange={setDate} />
      <DragClockPicker value={hm} onChange={setHm} label="Catheterisation time" />

      {/* 3. More details */}
      <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}>
        <button
          type="button"
          onClick={() => setShowDetails((s) => !s)}
          aria-expanded={showDetails}
          className="w-full min-h-[44px] flex items-center justify-between text-sm font-semibold"
        >
          <span>More details (colour, clarity, urgency, note)</span>
          <span style={{ color: 'var(--muted)' }}>{showDetails ? 'Hide' : 'Show'}</span>
        </button>
        {showDetails && (
          <div className="space-y-3 pt-3 mt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <ChipGroup label="Colour" options={['Pale yellow', 'Clear', 'Dark amber', 'Pink / Blood']} value={color} onChange={setColor} />
            <ChipGroup label="Clarity" options={['Clear', 'Slightly cloudy', 'Cloudy', 'Sediment']} value={clarity} onChange={setClarity} />
            <ChipGroup label="Urgency" options={['None', 'Mild', 'Moderate', 'Strong']} value={urg} onChange={setUrg} />
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
                Note
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any note for this catheterisation"
                className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. Delay / Reason at bottom */}
      <div>
        <label htmlFor="urine-delay" className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
          Delay / Reason (if late)
        </label>
        <input
          id="urine-delay"
          type="text"
          value={delay}
          onChange={(e) => setDelay(e.target.value)}
          placeholder="e.g. Out on travel, asleep, busy"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm mb-2"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <div className="flex flex-wrap gap-2">
          {['Out on travel', 'Asleep', 'Busy / delayed', 'No help available'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDelay(delay === d ? '' : d)}
              className="min-h-[40px] px-2.5 rounded-lg border text-xs"
              style={{
                borderColor: delay === d ? 'var(--accent)' : 'var(--border)',
                color: delay === d ? 'var(--accent)' : 'var(--muted)',
                backgroundColor: 'var(--card-elevated)',
              }}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {conflictRow && (
        <div
          className="rounded-xl border p-3 space-y-2"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          role="alert"
        >
          <p className="text-sm font-medium">
            The {formatTime12(routine[slot] || '')} slot on {formatDateShort(date)} already has an entry ({formatTime12(conflictRow.when)}
            {conflictRow.ml ? ` · ${conflictRow.ml} ml` : ''}).
          </p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            If you continue, that earlier entry becomes unclassified and nothing is deleted.
          </p>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConflictRow(null)}
              className="flex-1 min-h-[44px] rounded-xl border text-sm font-medium"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave('urine', buildRow(), { unclassifyUrineId: conflictRow.id })}
              className="flex-1 min-h-[44px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Continue &amp; Save
            </button>
          </div>
        </div>
      )}

      {!conflictRow && (
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Save catheterisation
          </button>
        </div>
      )}
    </form>
  );
}

function LeakForm({
  store,
  editId,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  editId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const existing = editId ? rows(store, 'leak').find((r) => r.id === editId) : undefined;
  const now = nowInKolkata();
  const [date, setDate] = useState(existing?.when.slice(0, 10) || defaultDate || now.date);
  const [hm, setHm] = useState(existing?.when.slice(11, 16) || now.hm);
  const [level, setLevel] = useState(existing?.level || 'Few drops');
  const [urg, setUrg] = useState(existing?.urg || '');
  const [felt, setFelt] = useState(existing?.felt || '');
  const [act, setAct] = useState(existing?.act || '');
  const [trigger, setTrigger] = useState(existing?.trigger || '');
  const [note, setNote] = useState(existing?.note || '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave('leak', {
      id: existing?.id || uid(),
      created: existing?.created || new Date().toISOString(),
      when: `${date}T${hm}`,
      level,
      urg,
      felt,
      act,
      trigger,
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ChipGroup label="Leak level" options={['Few drops', 'Moderate', 'Heavy']} value={level} onChange={(v) => setLevel(v || 'Few drops')} />
      <DateField date={date} onChange={setDate} />
      <DragClockPicker value={hm} onChange={setHm} label="Leak time" />
      <ChipGroup label="Urgency felt" options={['None', 'Mild', 'Moderate', 'Strong']} value={urg} onChange={setUrg} />
      <ChipGroup label="Did you feel it?" options={['Yes', 'Dampness noticed', 'No']} value={felt} onChange={setFelt} />
      <ChipGroup label="Activity at the time" options={['Sitting in wheelchair', 'Lying down', 'Transferring', 'Asleep']} value={act} onChange={setAct} />
      <ChipGroup label="Possible trigger" options={['Spasm', 'Transfer', 'Cough / Strain', 'Full bladder', 'Unknown']} value={trigger} onChange={setTrigger} />
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--border)' }}>
          Cancel
        </button>
        <button type="submit" className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--leak)', color: '#fff' }}>
          Save leak
        </button>
      </div>
    </form>
  );
}

function WaterForm({
  store,
  editId,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  editId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const existing = editId ? rows(store, 'water').find((r) => r.id === editId) : undefined;
  const now = nowInKolkata();
  const [date, setDate] = useState(existing?.when.slice(0, 10) || defaultDate || now.date);
  const [hm, setHm] = useState(existing?.when.slice(11, 16) || now.hm);
  const [ml, setMl] = useState(existing ? String(existing.ml) : '250');
  const [kind, setKind] = useState(existing?.kind || 'Water');
  const [note, setNote] = useState(existing?.note || '');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(ml);
    if (!num || num <= 0) {
      setError('Please enter drink amount in ml.');
      return;
    }
    onSave('water', {
      id: existing?.id || uid(),
      created: existing?.created || new Date().toISOString(),
      when: `${date}T${hm}`,
      ml: num,
      kind: kind || 'Water',
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <p className="text-xs" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div>
        <label htmlFor="water-ml" className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
          Amount (ml)
        </label>
        <input
          id="water-ml"
          type="number"
          inputMode="numeric"
          value={ml}
          onChange={(e) => setMl(e.target.value)}
          className="w-full min-h-[46px] px-3 rounded-xl border text-base font-semibold tabular-nums mb-2"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <div className="flex flex-wrap gap-2">
          {[150, 200, 250, 300, 500].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setMl(String(v))}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
              style={{
                backgroundColor: ml === String(v) ? 'var(--water-soft)' : 'var(--card-elevated)',
                borderColor: ml === String(v) ? 'var(--water)' : 'var(--border)',
                color: ml === String(v) ? 'var(--water)' : 'var(--text)',
              }}
            >
              {v} ml
            </button>
          ))}
        </div>
      </div>
      <ChipGroup label="Kind" options={['Water', 'Tea', 'Coffee', 'Juice', 'Coconut water', 'Milk', 'Other']} value={kind} onChange={(v) => setKind(v || 'Water')} />
      <DateField date={date} onChange={setDate} />
      <DragClockPicker value={hm} onChange={setHm} label="Drink time" />
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--border)' }}>
          Cancel
        </button>
        <button type="submit" className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--water)', color: '#0c1315' }}>
          Save drink
        </button>
      </div>
    </form>
  );
}

function DoseForm({
  store,
  editId,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  editId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const existing = editId ? rows(store, 'dose').find((r) => r.id === editId) : undefined;
  const now = nowInKolkata();
  const savedMeds = rows(store, 'mymeds');
  const [date, setDate] = useState(existing?.when.slice(0, 10) || defaultDate || now.date);
  const [hm, setHm] = useState(existing?.when.slice(11, 16) || now.hm);
  const [medId, setMedId] = useState(existing?.medId || '');
  const [name, setName] = useState(existing?.name || (savedMeds[0]?.name || ''));
  const [dose, setDose] = useState(existing?.dose || (savedMeds[0]?.dose || '1 tablet'));
  const [note, setNote] = useState(existing?.note || '');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter or select a medicine name.');
      return;
    }
    onSave(
      'dose',
      {
        id: existing?.id || uid(),
        created: existing?.created || new Date().toISOString(),
        when: `${date}T${hm}`,
        medId: medId || undefined,
        name: name.trim(),
        dose: dose.trim(),
        note: note.trim(),
      },
      medId ? { markMedTaken: { medId, date } } : undefined
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <p className="text-xs" style={{ color: 'var(--danger)' }}>{error}</p>}
      {savedMeds.length > 0 && (
        <div>
          <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
            Your saved medicines
          </span>
          <div className="flex flex-wrap gap-2">
            {savedMeds.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMedId(m.id);
                  setName(m.name);
                  if (m.dose) setDose(m.dose);
                }}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-medium"
                style={{
                  backgroundColor: name === m.name ? 'var(--dose-soft)' : 'var(--card-elevated)',
                  borderColor: name === m.name ? 'var(--dose)' : 'var(--border)',
                  color: name === m.name ? 'var(--dose)' : 'var(--text)',
                }}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Medicine name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setMedId('');
          }}
          placeholder="e.g. Solifenacin 5 mg"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Dose (one row per tablet taken)</label>
        <input
          type="text"
          value={dose}
          onChange={(e) => setDose(e.target.value)}
          placeholder="e.g. 1 tablet"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <DateField date={date} onChange={setDate} />
      <DragClockPicker value={hm} onChange={setHm} label="Dose time" />
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--border)' }}>
          Cancel
        </button>
        <button type="submit" className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--dose)', color: '#0c1315' }}>
          Save dose
        </button>
      </div>
    </form>
  );
}

function BowelForm({
  store,
  editId,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  editId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const existing = editId ? rows(store, 'bowel').find((r) => r.id === editId) : undefined;
  const now = nowInKolkata();
  const [date, setDate] = useState(existing?.when.slice(0, 10) || defaultDate || now.date);
  const [hm, setHm] = useState(existing?.when.slice(11, 16) || now.hm);
  const [type, setType] = useState(existing?.type || 'Type 4 (Smooth)');
  const [amt, setAmt] = useState(existing?.amt || 'Moderate');
  const [how, setHow] = useState(existing?.how || 'Suppository');
  const [wth, setWth] = useState(existing?.wth || 'Usual routine');
  const [note, setNote] = useState(existing?.note || '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave('bowel', {
      id: existing?.id || uid(),
      created: existing?.created || new Date().toISOString(),
      when: `${date}T${hm}`,
      type,
      amt,
      how,
      wth,
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ChipGroup
        label="Type"
        options={['Type 1-2 (Hard)', 'Type 3 (Firm)', 'Type 4 (Smooth)', 'Type 5 (Soft)', 'Type 6-7 (Loose)']}
        value={type}
        onChange={setType}
      />
      <ChipGroup label="Amount" options={['Small', 'Moderate', 'Large']} value={amt} onChange={setAmt} />
      <ChipGroup label="How" options={['Natural', 'Suppository', 'Enema', 'Digital stim']} value={how} onChange={setHow} />
      <ChipGroup label="With" options={['Usual routine', 'Needed help', 'Unplanned / Accident']} value={wth} onChange={setWth} />
      <DateField date={date} onChange={setDate} />
      <DragClockPicker value={hm} onChange={setHm} label="Bowel time" />
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--border)' }}>
          Cancel
        </button>
        <button type="submit" className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--bowel)', color: '#0c1315' }}>
          Save bowel entry
        </button>
      </div>
    </form>
  );
}

function CheckinForm({
  store,
  defaultDate,
  onClose,
  onSave,
}: {
  store: LifeCareStore;
  defaultDate?: string;
  onClose: () => void;
  onSave: EntryFormsProps['onSaveRow'];
}) {
  const now = nowInKolkata();
  const [date, setDate] = useState(defaultDate || now.date);
  const existing = rows(store, 'checkin').find((c) => c.date === date);
  const [temp, setTemp] = useState(existing?.temp || '');
  const [tags, setTags] = useState<string[]>(existing?.tags || []);
  const [spasm, setSpasm] = useState(existing?.spasm || 'Usual');
  const [note, setNote] = useState(existing?.note || '');

  const onDateChange = (nextDate: string) => {
    setDate(nextDate);
    const found = rows(store, 'checkin').find((c) => c.date === nextDate);
    setTemp(found?.temp || '');
    setTags(found?.tags || []);
    setSpasm(found?.spasm || 'Usual');
    setNote(found?.note || '');
  };

  const toggleTag = (id: string) => {
    setTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const tempNum = temp && !Number.isNaN(Number(temp)) ? Number(temp) : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentExisting = rows(store, 'checkin').find((c) => c.date === date);
    onSave('checkin', {
      id: currentExisting?.id || uid(),
      created: currentExisting?.created || new Date().toISOString(),
      date,
      temp: temp.trim(),
      tags,
      spasm,
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DateField date={date} onChange={onDateChange} />
      <div>
        <label htmlFor="checkin-temp" className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
          Temperature (°C)
        </label>
        <input
          id="checkin-temp"
          type="number"
          step="0.1"
          min="34"
          max="43"
          placeholder="e.g. 38.2"
          value={temp}
          onChange={(e) => setTemp(e.target.value)}
          className="w-full min-h-[46px] px-3 rounded-xl border text-base font-semibold tabular-nums"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        {tempNum !== null && tempNum >= 39 && (
          <p className="text-xs font-semibold mt-1" style={{ color: 'var(--leak)' }}>
            High fever recorded (39.0 °C or above). Please contact your doctor if unwell.
          </p>
        )}
        {tempNum !== null && tempNum >= 37.8 && tempNum < 39 && (
          <p className="text-xs font-medium mt-1" style={{ color: 'var(--accent)' }}>
            Fever recorded (37.8 °C or above).
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
          How did you feel? (Diary record only, not a diagnosis)
        </span>
        <div className="flex flex-col gap-2">
          {CHECKIN_TAGS.map((t) => {
            const active = tags.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTag(t.id)}
                className="min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--text)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <ChipGroup label="Spasms today" options={['Less than usual', 'Usual', 'More than usual', 'Severe']} value={spasm} onChange={setSpasm} />

      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>Note</label>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Write anything else you noticed today"
          className="w-full p-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 min-h-[48px] rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--border)' }}>
          Cancel
        </button>
        <button type="submit" className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
          Save check-in
        </button>
      </div>
    </form>
  );
}
