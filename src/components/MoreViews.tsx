import React, { useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import type { BibleRow, LifeCareStore, NoteRow, SedimentRow, TableName } from '../lib/types';
import { rows, uid } from '../lib/store';
import { formatDateShort, formatTime12, getDayStats, getSortedCatheterisations, nowInKolkata } from '../lib/calculations';
import { DisclaimerBanner } from './UiPrimitives';
import { DragClockPicker } from './DragClockPicker';

export function RemindersView({ store, selectedDate, onBack }: { store: LifeCareStore; selectedDate: string; onBack: () => void }) {
  const caths = getSortedCatheterisations(store);
  const stats = getDayStats(store, selectedDate, caths);
  const meds = rows(store, 'mymeds');

  return (
    <div className="space-y-4">
      <HeaderBar title="Reminders" onBack={onBack} />
      <DisclaimerBanner compact />
      <section className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Catheterisation schedule ({formatDateShort(selectedDate)})</h2>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {store.settings.routine.map((hm, idx) => {
            const done = stats.events.find((e) => e.cls === 'routine' && e.slot === idx);
            return (
              <div key={hm + idx} className="py-2.5 flex items-center justify-between text-sm" style={{ borderColor: 'var(--border)' }}>
                <span className="tabular-nums font-medium">{formatTime12(hm)}</span>
                <span className="text-xs font-semibold" style={{ color: done ? 'var(--dose)' : 'var(--muted)' }}>
                  {done ? `Logged at ${formatTime12(done.when)}` : 'Not logged'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Daily medicines target</h2>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Target: {store.settings.dosesPerDay} doses/day · Logged on {formatDateShort(selectedDate)}: {stats.doses.length}
        </p>
        {meds.map((m) => (
          <div key={m.id} className="text-xs py-1 flex justify-between">
            <span>{m.name}</span>
            <span style={{ color: 'var(--muted)' }}>{m.dose}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

export function NotesView({
  store,
  onBack,
  onSaveNote,
  onDelete,
}: {
  store: LifeCareStore;
  onBack: () => void;
  onSaveNote: (n: NoteRow) => void;
  onDelete: (table: TableName, id: string, label: string) => void;
}) {
  const notes = rows(store, 'notes').slice().reverse();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  return (
    <div className="space-y-4">
      <HeaderBar title="Quick Notes" onBack={onBack} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSaveNote({
            id: uid(),
            created: new Date().toISOString(),
            date: nowInKolkata().date,
            title: title.trim(),
            text: text.trim(),
          });
          setTitle('');
          setText('');
        }}
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a quick note..."
          className="w-full p-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <button type="submit" className="w-full min-h-[44px] rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
          <Plus className="w-4 h-4" />
          Save note
        </button>
      </form>

      <div className="space-y-2">
        {notes.length === 0 ? (
          <p className="text-xs px-1" style={{ color: 'var(--muted)' }}>No quick notes yet.</p>
        ) : (
          notes.map((n) => (
            <div key={n.id} className="rounded-2xl border p-3.5 flex items-start justify-between gap-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div>
                <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>{formatDateShort(n.date)}</div>
                {n.title && <div className="text-sm font-semibold">{n.title}</div>}
                <p className="text-sm mt-0.5 whitespace-pre-wrap">{n.text}</p>
              </div>
              <button type="button" onClick={() => onDelete('notes', n.id, 'Note deleted')} aria-label="Delete note" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function BibleView({
  store,
  onBack,
  onSaveBible,
  onDelete,
}: {
  store: LifeCareStore;
  onBack: () => void;
  onSaveBible: (b: BibleRow) => void;
  onDelete: (table: TableName, id: string, label: string) => void;
}) {
  const list = rows(store, 'bible').slice().reverse();
  const [passage, setPassage] = useState('');
  const [note, setNote] = useState('');

  return (
    <div className="space-y-4">
      <HeaderBar title="Bible Reading" onBack={onBack} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!passage.trim()) return;
          onSaveBible({
            id: uid(),
            created: new Date().toISOString(),
            date: nowInKolkata().date,
            passage: passage.trim(),
            note: note.trim(),
          });
          setPassage('');
          setNote('');
        }}
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <input
          type="text"
          value={passage}
          onChange={(e) => setPassage(e.target.value)}
          placeholder="Passage (e.g. Psalm 121)"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Reflection or prayer note"
          className="w-full p-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <button type="submit" className="w-full min-h-[44px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
          Save reading
        </button>
      </form>

      <div className="space-y-2">
        {list.length === 0 ? (
          <p className="text-xs px-1" style={{ color: 'var(--muted)' }}>No readings recorded yet.</p>
        ) : (
          list.map((b) => (
            <div key={b.id} className="rounded-2xl border p-3.5 flex items-start justify-between gap-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>{formatDateShort(b.date)}</div>
                <div className="text-sm font-semibold">{b.passage}</div>
                {b.note && <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{b.note}</p>}
              </div>
              <button type="button" onClick={() => onDelete('bible', b.id, 'Reading deleted')} aria-label="Delete reading" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function HealthChartsView({
  store,
  initialDate,
  onBack,
  onSaveSediment,
  onDelete,
}: {
  store: LifeCareStore;
  initialDate?: string;
  onBack: () => void;
  onSaveSediment: (s: SedimentRow) => void;
  onDelete: (table: TableName, id: string, label: string) => void;
}) {
  const now = nowInKolkata();
  const [date, setDate] = useState(initialDate || now.date);
  const [hm, setHm] = useState(now.hm);
  const [amount, setAmount] = useState('Small');
  const [color, setColor] = useState('White flakes');
  const [look, setLook] = useState('Cloudy');
  const [note, setNote] = useState('');

  const temps = rows(store, 'checkin')
    .filter((c) => c.temp && !Number.isNaN(Number(c.temp)))
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-14);
  const sediments = rows(store, 'sediment').slice().reverse();

  return (
    <div className="space-y-4">
      <HeaderBar title="Health Charts & Sediment" onBack={onBack} />
      <DisclaimerBanner compact />

      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Recorded temperatures (37.8 °C fever line)</h2>
        {temps.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>No temperatures recorded in daily check-ins yet.</p>
        ) : (
          <div className="space-y-1.5 text-xs tabular-nums">
            {temps.map((t) => {
              const val = Number(t.temp);
              return (
                <div key={t.id} className="flex items-center justify-between py-1 border-b" style={{ borderColor: 'var(--border)' }}>
                  <span>{formatDateShort(t.date)}</span>
                  <span className="font-semibold" style={{ color: val >= 39 ? 'var(--leak)' : val >= 37.8 ? 'var(--accent)' : 'var(--text)' }}>
                    {val.toFixed(1)} °C {val >= 39 ? '· High fever' : val >= 37.8 ? '· Fever' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Log urine sediment</h2>
        <div className="grid grid-cols-3 gap-2">
          <select value={amount} onChange={(e) => setAmount(e.target.value)} className="min-h-[42px] px-2 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Small</option><option>Moderate</option><option>Heavy</option>
          </select>
          <select value={color} onChange={(e) => setColor(e.target.value)} className="min-h-[42px] px-2 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>White flakes</option><option>Mucus</option><option>Dark grit</option><option>Pinkish</option>
          </select>
          <select value={look} onChange={(e) => setLook(e.target.value)} className="min-h-[42px] px-2 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Cloudy</option><option>Slightly cloudy</option><option>Clear</option>
          </select>
        </div>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-h-[42px] px-3 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <DragClockPicker value={hm} onChange={setHm} label="Time seen" />
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" className="w-full min-h-[42px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <button
          type="button"
          onClick={() => {
            onSaveSediment({
              id: uid(),
              created: new Date().toISOString(),
              when: `${date}T${hm}`,
              amount,
              color,
              look,
              note: note.trim(),
            });
            setNote('');
          }}
          className="w-full min-h-[44px] rounded-xl text-sm font-semibold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          Save sediment entry
        </button>
      </section>

      {sediments.length > 0 && (
        <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-semibold">Sediment history</h2>
          {sediments.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <span className="tabular-nums">{formatDateShort(s.when.slice(0, 10))} {formatTime12(s.when)} · {s.amount} · {s.color} · {s.look}</span>
              <button type="button" onClick={() => onDelete('sediment', s.id, 'Sediment deleted')} aria-label="Delete sediment" className="min-h-[36px] min-w-[36px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function EmergencyCardView({ store, onBack }: { store: LifeCareStore; onBack: () => void }) {
  const b = store.settings.basics;
  return (
    <div className="space-y-4">
      <HeaderBar title="Emergency Card" onBack={onBack} />
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--leak)' }}>
        <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--leak)' }}>
          Medical Summary Card
        </div>
        <div className="font-display text-xl font-bold">{store.settings.name || 'Patient'}</div>
        <div className="space-y-2 text-sm">
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Condition</span>{b.condition || 'T7 paraplegia'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Bladder management</span>{b.catheterType || 'Clean intermittent catheterisation'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Blood group</span>{b.bloodGroup || 'Not recorded'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Allergies</span>{b.allergies || 'Not recorded'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Regular medicines</span>{b.medicines || 'Not recorded'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Doctors</span>{b.doctors || 'Not recorded'}</div>
          <div><span className="text-xs block" style={{ color: 'var(--muted)' }}>Emergency contact</span>{b.emergencyContact || 'Not recorded'}</div>
        </div>
        <p className="text-xs pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
          Edit these details anytime in Health records → Health basics.
        </p>
      </section>
    </div>
  );
}

function HeaderBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
      <h1 className="font-display text-lg font-bold truncate">{title}</h1>
      <div className="w-16" />
    </div>
  );
}
