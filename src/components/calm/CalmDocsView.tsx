import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FileText,
  Folder,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { CalmLifeState, DocumentCategory, OrganizedDocument } from '../../lib/calmLifeTypes';
import { CalmCard, CalmSectionHeader } from './CalmPrimitives';
import { exportCsvFile, printCleanReport } from '../../lib/calmTools';

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Identity documents',
  'Medical documents',
  'Bank documents',
  'Credit-card documents',
  'Insurance documents',
  'Vehicle documents',
  'Laptop and phone invoices',
  'Warranty cards',
  'Educational certificates',
  'Church or family documents',
  'Important letters',
  'Receipts',
];

function daysUntil(dateIso?: string): number | null {
  if (!dateIso) return null;
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function CalmDocsView({
  calm,
  onChange,
}: {
  calm: CalmLifeState;
  onChange: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
}) {
  const docs = calm.documents || [];
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeFolder, setActiveFolder] = useState<string>('All');
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form state (metadata only — never stores raw binary blobs in Firestore)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Identity documents');
  const [folder, setFolder] = useState('Personal');
  const [expiryDate, setExpiryDate] = useState('');
  const [renewalReminder, setRenewalReminder] = useState('');
  const [notes, setNotes] = useState('');
  const [locked, setLocked] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [fileSizeKb, setFileSizeKb] = useState<number | undefined>(undefined);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const folders = useMemo(() => {
    const set = new Set<string>(['Personal', 'Medical', 'Insurance', 'Warranties', 'Family']);
    docs.forEach((d) => {
      if (d.folder.trim()) set.add(d.folder.trim());
    });
    return ['All', ...Array.from(set)];
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (activeCategory !== 'All' && d.category !== activeCategory) return false;
      if (activeFolder !== 'All' && d.folder !== activeFolder) return false;
      if (!q) return true;
      return `${d.title} ${d.category} ${d.folder} ${d.fileName || ''} ${
        d.locked && !unlockedIds[d.id] ? '' : d.notes || ''
      }`
        .toLowerCase()
        .includes(q);
    });
  }, [docs, search, activeCategory, activeFolder, unlockedIds]);

  const expiringSoonCount = useMemo(
    () =>
      docs.filter((d) => {
        const diff = daysUntil(d.expiryDate);
        return diff !== null && diff <= 45;
      }).length,
    [docs]
  );

  const handlePickedFile = (file?: File | null) => {
    if (!file) return;
    setFileName(file.name);
    setFileType(file.type || 'document');
    setFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    setFeedback(`Attached metadata for "${file.name}" (stored locally without uploading binaries).`);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: OrganizedDocument = {
      id: `doc-${Date.now()}`,
      title: title.trim(),
      category,
      folder: folder.trim() || 'Personal',
      expiryDate: expiryDate || undefined,
      renewalReminder: renewalReminder || undefined,
      notes: notes.trim() || undefined,
      locked,
      fileName: fileName || undefined,
      fileType: fileType || undefined,
      fileSizeKb,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onChange((prev) => ({
      ...prev,
      documents: [item, ...(prev.documents || [])],
    }));
    setTitle('');
    setNotes('');
    setExpiryDate('');
    setRenewalReminder('');
    setFileName('');
    setFileType('');
    setFileSizeKb(undefined);
    setLocked(false);
    setShowAdd(false);
    setFeedback(`Saved "${item.title}" to ${item.folder}.`);
  };

  const handleDelete = (id: string) => {
    onChange((prev) => ({
      ...prev,
      documents: (prev.documents || []).filter((d) => d.id !== id),
    }));
    setConfirmDeleteId(null);
    setFeedback('Document entry removed.');
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(docs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `document-organizer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded free JSON backup to your device.');
  };

  const handleExportCsv = () => {
    exportCsvFile(
      'document-organizer.csv',
      ['Title', 'Category', 'Folder', 'Expiry Date', 'Renewal Reminder', 'Locked', 'File Name', 'Notes'],
      docs.map((d) => [
        d.title,
        d.category,
        d.folder,
        d.expiryDate || '',
        d.renewalReminder || '',
        d.locked ? 'Yes' : 'No',
        d.fileName || '',
        d.locked ? '(Locked)' : d.notes || '',
      ])
    );
  };

  const handleExportPdf = () => {
    printCleanReport('Document Organizer Index', `${docs.length} organized records (metadata only)`, [
      {
        heading: 'Stored Documents',
        lines:
          docs.length > 0
            ? docs.map(
                (d) =>
                  `${d.title} [${d.category}] · Folder: ${d.folder}${
                    d.expiryDate ? ` · Expires ${d.expiryDate}` : ''
                  }${d.locked ? ' (Private / Locked)' : ''}`
              )
            : ['No documents recorded yet.'],
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <CalmSectionHeader
        title="Document Organizer"
        subtitle="Folders, renewal reminders, camera scan metadata, and private locked entries — 100% free and stored on your account without Email."
        right={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleBackupJson}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> Backup JSON
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
            >
              Print PDF
            </button>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 inline-flex items-center gap-1.5 hover:opacity-90 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Document
            </button>
          </div>
        }
      />

      {/* Safety Banner */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 dark:border-amber-900/60 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <strong>Safety notice:</strong> Never store banking passwords, ATM PINs, CVV numbers, or login credentials in
          this organizer. To stay fast and free, file uploads &amp; camera scans save document metadata only (keep
          original files in your device or personal Google Drive backup folder).
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 dark:text-emerald-300 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <CalmCard className="!p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Total Records</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">{docs.length}</p>
        </CalmCard>
        <CalmCard className="!p-4" delay={40}>
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Expiring ≤ 45d</p>
          <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-1">{expiringSoonCount}</p>
        </CalmCard>
        <CalmCard className="!p-4" delay={80}>
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Locked Private</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">
            {docs.filter((d) => d.locked).length}
          </p>
        </CalmCard>
        <CalmCard className="!p-4" delay={120}>
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Folders</p>
          <p className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1">{folders.length - 1}</p>
        </CalmCard>
      </div>

      {/* Add Document Form */}
      {showAdd && (
        <CalmCard>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Add Document Entry</h2>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,image/*,.doc,.docx,.txt"
                  className="hidden"
                  onChange={(e) => handlePickedFile(e.target.files?.[0])}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handlePickedFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" /> Pick File
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" /> Scan Camera
                </button>
              </div>
            </div>

            {fileName && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selected file: <strong className="text-slate-800 dark:text-slate-200">{fileName}</strong>
                {fileSizeKb ? ` (${fileSizeKb} KB)` : ''}
              </p>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title (e.g. Health Insurance 2026)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="Folder name (e.g. Medical)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
              <label className="text-xs text-slate-500 flex flex-col gap-1">
                Expiry date
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="text-xs text-slate-500 flex flex-col gap-1">
                Renewal reminder
                <input
                  type="date"
                  value={renewalReminder}
                  onChange={(e) => setRenewalReminder(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-5">
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(e) => setLocked(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Lock private notes &amp; details
              </label>
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Personal notes (location of physical copy, renewal steps — NO passwords/PINs/CVV)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
              >
                Save Document
              </button>
            </div>
          </form>
        </CalmCard>
      )}

      {/* Search + Folder + Category filter */}
      <CalmCard className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, folder, or notes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
          >
            <option value="All">All 12 categories</option>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFolder(f)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition ${
                activeFolder === f
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Folder className="w-3 h-3" /> {f}
            </button>
          ))}
        </div>
      </CalmCard>

      {/* Document Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <CalmCard className="sm:col-span-2 lg:col-span-3 text-center py-10">
            <p className="text-sm text-slate-500">No documents match this filter yet.</p>
          </CalmCard>
        ) : (
          filtered.map((doc, idx) => {
            const isHidden = doc.locked && !unlockedIds[doc.id];
            const expDays = daysUntil(doc.expiryDate);
            return (
              <CalmCard key={doc.id} delay={idx * 25} className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{doc.title}</h3>
                        <p className="text-[11px] text-slate-500 truncate">{doc.category}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setUnlockedIds((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                      }
                      title={doc.locked ? (isHidden ? 'Unlock private details' : 'Lock again') : 'Not locked'}
                      className={`p-1.5 rounded-lg transition ${
                        doc.locked
                          ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                          : 'text-slate-300'
                      }`}
                      disabled={!doc.locked}
                    >
                      {isHidden ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {doc.folder}
                    </span>
                    {doc.expiryDate && (
                      <span
                        className={`px-2 py-0.5 rounded-md font-medium ${
                          expDays !== null && expDays <= 30
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }`}
                      >
                        Exp: {doc.expiryDate}
                        {expDays !== null ? ` (${expDays}d)` : ''}
                      </span>
                    )}
                    {doc.renewalReminder && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                        Renew: {doc.renewalReminder}
                      </span>
                    )}
                  </div>

                  {isHidden ? (
                    <p className="text-xs italic text-slate-400">Private entry locked — tap the lock icon to view notes.</p>
                  ) : (
                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {doc.notes && <p className="leading-relaxed">{doc.notes}</p>}
                      {doc.fileName && (
                        <p className="text-[11px] text-slate-400">
                          File: {doc.fileName}
                          {doc.fileSizeKb ? ` (${doc.fileSizeKb} KB)` : ''}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400">Added {doc.createdAt}</span>
                  {confirmDeleteId === doc.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white font-medium"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(doc.id)}
                      className="text-slate-400 hover:text-rose-600 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  )}
                </div>
              </CalmCard>
            );
          })
        )}
      </div>
    </div>
  );
}
