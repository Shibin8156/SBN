import { choices, views } from './ViewChoices';
import './Documents.css';
import art from '../../assets/images/docs_vault_hero_1797851170696.jpg';
import { Files, CalendarClock, CalendarX2, FolderOpen, X, ChevronDown, FileJson, Printer, Table2 } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Download,
  LayoutGrid,
  List,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { CalmLifeState, DocumentCategory, OrganizedDocument } from '../../lib/calmLifeTypes';
import {
  buildFolderSummaries,
  computeDocsSummary,
  getCategoryTheme,
  getDocExpiryMeta,
} from '../../lib/docsHelpers';
import { exportCsvFile, printCleanReport } from '../../lib/calmTools';
import { CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';
import {
  DocCard3D,
  DocCategoryIcon,
  DocsCategoryBar,
  DocsEmpty3D,
  DocsVaultHeroBanner,
  Folder3DCarousel,
} from './DocsVisuals';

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

const BASE_FOLDERS = ['Personal', 'Medical', 'Insurance', 'Warranties', 'Family'];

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
  const [viewModeRaw, setViewMode] = useState<'3d' | 'list'>('3d');
  const viewModeOpts=choices(calm,"layout");
  const viewMode=viewModeOpts.pick(viewModeRaw);
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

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

  const folderSummaries = useMemo(
    () => buildFolderSummaries(docs, BASE_FOLDERS),
    [docs]
  );

  const summary = useMemo(
    () => computeDocsSummary(docs, Math.max(0, folderSummaries.length - 1)),
    [docs, folderSummaries.length]
  );
  const [scopeRaw,setScope]=useState('All');
  const scopeOpts=choices(calm,"docs");
  const scope=scopeOpts.pick(scopeRaw);
  const [order,setOrder]=useState('Default');
  const [foldersOpen,setFoldersOpen]=useState(false);
  function clearFilters(){
    setSearch('');setActiveCategory('All');setActiveFolder('All');setScope('All');setOrder('Default');
  }
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result=docs.filter(d=>{
      const status=getDocExpiryMeta(d.expiryDate)?.status;
      if(scope==='Locked'&&!d.locked)return false;
      if(scope==='Expired'&&status!=='expired')return false;
      if(scope==='Due soon'&&status!=='soon'&&status!=='upcoming')return false;
      if (activeCategory !== 'All' && d.category !== activeCategory) return false;
      if (activeFolder !== 'All' && d.folder !== activeFolder) return false;
      if (!q) return true;
      return `${d.title} ${d.category} ${d.folder} ${d.fileName || ''} ${
        d.locked && !unlockedIds[d.id] ? '' : d.notes || ''
      }`
        .toLowerCase()
        .includes(q);
    });
    if(order==='Name')result.sort((a,b)=>a.title.localeCompare(b.title));
    else if(order==='Expiry'||(order==='Default'&&['Due soon','Expired'].includes(scope)))
      result.sort((a,b)=>(a.expiryDate||'z').localeCompare(b.expiryDate||'z'));
    else if(order==='Newest')result.sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
    return result;
  }, [scope,order,docs,search,activeCategory,activeFolder,unlockedIds]);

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
    setConfettiKey((k) => k + 1);
    clearFilters();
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
    <div className="folio relative pb-24">
      <ConfettiBurst trigger={confettiKey} count={18} radius={95} />

      <section className="folio-cover">
        <img src={art} alt=""/>
        <div className="folio-spark" aria-hidden="true">✦</div>
        <div className="folio-copy">
          <small><FolderOpen/>Personal library</small>
          <h1>Documents</h1>
          <p>{docs.length} entries · {summary.expiringSoon-summary.expired} expiring in 45 days</p>
          <button aria-expanded={showAdd} onClick={()=>setShowAdd(!showAdd)}>{showAdd?<><X/>Close form</>:<><Plus/>Add entry</>}</button>
          <button aria-expanded={foldersOpen} onClick={()=>{setFoldersOpen(!foldersOpen);setShowAdd(false)}}><FolderOpen/>Folders</button>
        </div>
      </section>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible Animated Add Document Form */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          >
            <CalmCard>
              <form onSubmit={handleAdd} className="space-y-4">
                <p className="text-sm">Only file details and notes are saved. Keep the original file or photo separately. Leave out passwords, PINs and security codes.</p>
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
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> Pick File
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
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
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-5 cursor-pointer">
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
                    className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-cyan-500 text-white hover:brightness-105 cursor-pointer"
                  >
                    Save Document
                  </button>
                </div>
              </form>
            </CalmCard>
          </motion.div>
        )}
      </AnimatePresence>

      <nav aria-label="Document filters" className="folio-scopes">
        {([['All',Files,docs.length],['Due soon',CalendarClock,summary.expiringSoon-summary.expired],['Expired',CalendarX2,summary.expired],['Locked',Lock,docs.filter(d=>d.locked).length]] as const).filter(([k])=>scopeOpts.has(k)).map(([name,Icon,count])=>
          <button key={name} aria-pressed={scope===name} onClick={()=>{clearFilters();setScope(name)}}><Icon/><b>{count}</b><span>{name}</span></button>)}
      </nav>
      {foldersOpen && <div className="folio-drawer">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Vault Folders</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Choose a folder
          </span>
        </div>
        <Folder3DCarousel
          folders={folderSummaries}
          activeFolder={activeFolder}
          onSelect={name=>{setActiveFolder(name);setFoldersOpen(false)}}
        />
      </div>
        <DocsCategoryBar summary={summary}/>
      </div>}
      {/* Search + Category + View Mode Toolbar */}
      <div className="folio-tools">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search" aria-label="Search documents" value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents and notes"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
          />
        </div>
        <select
          value={activeCategory}
          onChange={(e) => setActiveCategory(e.target.value)}
          aria-label="Filter by document category"
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
        >
          <option value="All">All categories</option>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select aria-label="Sort documents" value={order} onChange={e=>setOrder(e.target.value)}>
          <option value="Default">Sort by</option><option value="Expiry">Expiry date</option><option value="Name">Name A–Z</option><option value="Newest">Newest first</option>
        </select>
        <div
          role="group"
          aria-label="Document view mode"
          className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700 shrink-0"
        >
          {(
            [
              { key: '3d', label: 'Grid', Icon: LayoutGrid },
              { key: 'list', label: 'List', Icon: List },
            ] as const
          ).filter(t=>viewModeOpts.has(t.key)).map(({ key, label, Icon }) => {
            const active = viewMode === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active} onClick={() => setViewMode(key)}
                className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="docsViewModePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 shadow-sm"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="folio-row">
        <strong>{filtered.length} {filtered.length===1?'entry':'entries'}{activeFolder!=='All'?' · '+activeFolder:''}</strong>
        {(scope!=='All'||activeFolder!=='All'||activeCategory!=='All'||search||order!=='Default')&&<button onClick={clearFilters}>Clear filters</button>}
        <details><summary><Download/>Export<ChevronDown/></summary>
          <div><b>All documents</b><button onClick={handleExportCsv}><Table2/>CSV</button><button onClick={handleExportPdf}><Printer/>Print PDF</button><button onClick={handleBackupJson}><FileJson/>JSON backup</button><p>JSON includes locked notes.</p></div>
        </details>
      </div>
      {/* Document Display: 3D Tilt/Flip Cards OR Compact List */}
      <AnimatePresence mode="wait">
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="calm-card"
          >
            <DocsEmpty3D text="No matching entries. Try another filter or add an entry." />
          </motion.div>
        ) : viewMode === '3d' ? (
          <motion.div
            key={`grid-${activeFolder}-${activeCategory}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24 }}
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            <AnimatePresence>
              {filtered.map((doc, idx) => (
                <DocCard3D
                  key={doc.id}
                  doc={doc}
                  idx={idx}
                  isHidden={Boolean(doc.locked && !unlockedIds[doc.id])}
                  onToggleUnlock={() =>
                    setUnlockedIds((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                  }
                  confirmDeleteId={confirmDeleteId}
                  onRequestDelete={() => setConfirmDeleteId(doc.id)}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => handleDelete(doc.id)}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            key={`list-${activeFolder}-${activeCategory}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="rounded-3xl bg-white dark:bg-[#131c31] border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden"
          >
            {filtered.map((doc) => {
              const theme = getCategoryTheme(doc.category);
              const exp = getDocExpiryMeta(doc.expiryDate);
              const isHidden = Boolean(doc.locked && !unlockedIds[doc.id]);
              return (
                <div
                  key={doc.id}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${theme.gradientClass} flex items-center justify-center shrink-0`}
                    >
                      <DocCategoryIcon kind={theme.kind} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {doc.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {theme.labelShort} · {doc.folder}
                        {doc.fileName ? ` · ${doc.fileName}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {exp && (
                      <div className="flex items-center gap-2">
                        <ProgressRing value={exp.ringPct} max={1} size={30} stroke={3.5} color={exp.colorHex}>
                          <span className="sr-only">{exp.label}</span>
                        </ProgressRing>
                        <span className={`text-xs font-medium tabular-nums whitespace-nowrap ${exp.textClass}`}>
                          {exp.label}
                        </span>
                      </div>
                    )}
                    {doc.locked && (
                      <button
                        type="button"
                        onClick={() =>
                          setUnlockedIds((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                        }
                        aria-label={isHidden ? 'Unlock private details' : 'Lock private details'}
                        className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                      >
                        {isHidden ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                    )}
                    {confirmDeleteId === doc.id ? (
                      <div className="flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
