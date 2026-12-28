import { choices, views } from './ViewChoices';
import React, { useMemo, useRef, useState } from 'react';
import {
  Download, Feather, Lightbulb, ShoppingBag, Bell, Layers, PenLine, Sparkles,
  Lock,
  Mic,
  MicOff,
  Pin,
  Plus,
  Search,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { CalmLifeState, VaultNote, VaultNoteType } from '../../lib/calmLifeTypes';
import './Notes.css';
import { CalmCard } from './CalmPrimitives';

const NOTE_TYPES: VaultNoteType[] = [
  'Quick note',
  'Voice note',
  'Photo note',
  'Diary entry',
  'Idea',
  'Memory',
  'Important conversation',
  'Shopping list',
  'Future plan',
  'Gratitude note',
  'Personal reflection',
  'Health observation',
];

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function CalmNotesVaultView({
  calm,
  onChange,
}: {
  calm: CalmLifeState;
  onChange: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
}) {
  const notes = calm.notesVault || [];
  const [groupRaw,setGroup] = useState('All');
  const groupOpts=choices(calm,"notes");
  const group=groupOpts.pick(groupRaw);
  const [language,setLanguage] = useState('en-IN');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  // Composer state
  const [noteType, setNoteType] = useState<VaultNoteType>('Quick note');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [locked, setLocked] = useState(false);
  const [pinned, setPinned] = useState(false);

  const recRef = useRef<SpeechRecInstance | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return ['All', ...Array.from(set)];
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .sort((a, b) => (a.pinned === b.pinned ? b.createdAt.localeCompare(a.createdAt) : a.pinned ? -1 : 1))
      .filter((n) => {
        if (group==='Pinned' && !n.pinned || group==='Locked' && !n.locked || group==='Dates' && !n.reminderDate) return false;
        if (typeFilter !== 'All' && n.type !== typeFilter) return false;
        if (tagFilter !== 'All' && !n.tags.includes(tagFilter)) return false;
        if (!q) return true;
        const searchable = `${n.title} ${n.type} ${n.tags.join(' ')} ${
          n.locked && !unlockedIds[n.id] ? '' : n.body
        }`.toLowerCase();
        return searchable.includes(q);
      });
  }, [notes, group, search, typeFilter, tagFilter, unlockedIds]);

  const toggleVoiceDictation = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMsg('Voice-to-text is not supported in this browser — you can type directly instead.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = language;
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const idx = ev.results.length - 1;
        const transcript = ev.results[idx]?.[0]?.transcript || '';
        if (transcript) {
          setBody((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setNoteType('Voice note');
          setStatusMsg('Transcribed using your browser’s free voice-to-text.');
        }
      };
      rec.onerror = () => {
        setListening(false);
        setStatusMsg('Microphone unavailable or permission denied.');
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setStatusMsg('Could not start voice dictation.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    const tags = tagsRaw
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    const note: VaultNote = {
      id: `nv-${Date.now()}`,
      type: noteType,
      title: title.trim() || `${noteType} (${new Date().toLocaleDateString()})`,
      body: body.trim(),
      tags,
      pinned,
      locked,
      reminderDate: reminderDate || undefined,
      attachmentName: attachmentName.trim() || undefined,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onChange((prev) => ({ ...prev, notesVault: [note, ...(prev.notesVault || [])] }));
    setGroup('All'); setSearch(''); setTypeFilter('All'); setTagFilter('All'); setTitle('');
    setBody('');
    setTagsRaw('');
    setReminderDate('');
    setAttachmentName('');
    setLocked(false);
    setPinned(false);
    setShowAdd(false);
    setStatusMsg(`Saved "${note.title}".`);
  };

  const handleBackup = () => {
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notes-memory-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported free JSON backup of your notes.');
  };

  const handleRestoreFile = async (file?: File | null) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('Invalid format');
      const clean = parsed.filter((x) => x && typeof x.id === 'string' && typeof x.title === 'string') as VaultNote[];
      onChange((prev) => {
        const existingIds = new Set((prev.notesVault || []).map((n) => n.id));
        const merged = [...clean.filter((n) => !existingIds.has(n.id)), ...(prev.notesVault || [])];
        return { ...prev, notesVault: merged };
      });
      setStatusMsg(`Restored ${clean.length} note record(s) from backup.`);
    } catch {
      setStatusMsg('Could not read backup file — please choose a valid JSON notes backup.');
    }
  };

  function compose(type:VaultNoteType){
    setNoteType(type); setShowAdd(true);
    requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.ink form input')?.focus());
  }
  React.useEffect(()=>{
    if(showAdd) return ()=>{
      const rec=recRef.current;
      if(rec){rec.onresult=rec.onerror=rec.onend=null;try{rec.stop()}catch{}}
    };
    setListening(false);
  },[showAdd]);
  return (
    <div className="ink space-y-4">
      <div className="ink-cover">
        <div className="ink-art" aria-hidden><div><Feather/><i/></div><b/><Sparkles/></div>
        <small>PERSONAL COLLECTION</small>
        <h2>My notebook</h2>
        <p>{notes.length} {notes.length===1?'note':'notes'} · {notes.filter(n=>n.pinned).length} pinned</p>
        <button onClick={()=>showAdd?setShowAdd(false):compose('Quick note')}><PenLine/>{showAdd?'Close draft':'New note'}</button>
      </div>
      <div className="ink-actions">
        {([{type:'Voice note',Icon:Mic,label:'Voice'},{type:'Idea',Icon:Lightbulb,label:'Idea'},{type:'Shopping list',Icon:ShoppingBag,label:'Shopping'},{type:'Diary entry',Icon:Feather,label:'Diary'}] as const).map(({type,Icon,label})=>
          <button key={type} onClick={()=>compose(type)}><span><Icon/></span>{label}</button>)}
      </div>
      {statusMsg && (
        <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {showAdd && (
        <CalmCard>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <select aria-label="Dictation language" value={language} disabled={listening} onChange={e=>setLanguage(e.target.value)}><option value="en-IN">English</option><option value="ml-IN">മലയാളം</option></select>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Create Note or Memory</h2>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                  listening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {listening ? 'Stop Listening' : 'Dictate'}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <select
                value={noteType}
                onChange={(e) => setNoteType(e.target.value as VaultNoteType)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {NOTE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
              <input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="Tags (e.g. #health #idea)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your note, memory, observation, or use Voice-to-Text..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-1.5">
                  Reminder:
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </label>
                <input
                  type="file"
                  className="text-xs max-w-[190px]"
                  onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                  title="Attach photo/file metadata"
                />
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                  Pin
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} />
                  Lock private
                </label>
              </div>
              <div className="flex items-center gap-2 justify-end">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-500">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                  Save Note
                </button>
              </div>
            </div>
          </form>
        </CalmCard>
      )}

      <div className="ink-tabs">
        {['All','Pinned','Dates','Locked'].map((label,i)=>{
          const Icon=[Layers,Pin,Bell,Lock][i];
          if(!groupOpts.has(label))return null; return <button key={label} aria-pressed={group===label} onClick={()=>setGroup(label)}><Icon/>{label}</button>
        })}
      </div>
      <CalmCard className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, text, tags..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
          >
            <option value="All">All 12 note types</option>
            {NOTE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        {allTags.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  tagFilter === tag
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </CalmCard>

      {/* Notes grid */}
      <div className="ink-grid grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <CalmCard className="sm:col-span-2 lg:col-span-3 text-center py-10">
            <p className="text-sm text-slate-500">{notes.length?'No matching notes.':'Your first note starts here.'}</p>
          </CalmCard>
        ) : (
          filtered.map((n, idx) => {
            const hidden = n.locked && !unlockedIds[n.id];
            return (
              <CalmCard key={n.id} delay={Math.min(idx,8) * 25} className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {n.type}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">{n.title}</h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            notesVault: (prev.notesVault || []).map((x) =>
                              x.id === n.id ? { ...x, pinned: !x.pinned } : x
                            ),
                          }))
                        }
                        className={`p-1 rounded-lg ${n.pinned ? 'text-amber-500' : 'text-slate-300 hover:text-slate-500'}`}
                        title={n.pinned ? 'Unpin' : 'Pin note'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      {n.locked && (
                        <button
                          type="button"
                          onClick={() => setUnlockedIds((prev) => ({ ...prev, [n.id]: !prev[n.id] }))}
                          className="p-1 rounded-lg text-amber-600"
                          title={hidden ? 'Unlock private note' : 'Lock note'}
                        >
                          {hidden ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {hidden ? (
                    <p className="text-xs italic text-slate-400">Private note is locked — tap the lock icon to view.</p>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {n.body}
                    </p>
                  )}

                  {n.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {n.tags.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  {(n.reminderDate || n.attachmentName) && (
                    <div className="text-[11px] text-slate-400 space-y-0.5">
                      {n.reminderDate && <p>Reminder: {n.reminderDate}</p>}
                      {n.attachmentName && <p>Attachment: {n.attachmentName}</p>}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{n.createdAt}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        notesVault: (prev.notesVault || []).filter((x) => x.id !== n.id),
                      }))
                    }
                    className="hover:text-rose-600 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </CalmCard>
            );
          })
        )}
      </div>
      <div className="flex gap-2 justify-center">
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleRestoreFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={handleBackup}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Backup
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Restore
            </button>
      </div>
    </div>
  );
}
