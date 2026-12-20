import React, { useState } from 'react';
import { ArrowLeft, Download, FileText, Pencil, Sparkles, Trash2, Upload } from 'lucide-react';
import type { BasicsInfo, LifeCareStore, RecordRow } from '../lib/types';
import { rows, uid } from '../lib/store';
import { deleteAsset, getAsset, saveAsset } from '../lib/assetsDb';
import { formatDateShort, nowInKolkata } from '../lib/calculations';
import { DisclaimerBanner, SheetModal } from './UiPrimitives';

export function RecordsView({
  store,
  onBack,
  onSaveRecord,
  onDeleteRecord,
  onSaveBasics,
  onToast,
}: {
  store: LifeCareStore;
  onBack: () => void;
  onSaveRecord: (r: RecordRow) => void;
  onDeleteRecord: (id: string) => void;
  onSaveBasics: (b: BasicsInfo) => void;
  onToast: (msg: string) => void;
}) {
  const records = rows(store, 'records').slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const [title, setTitle] = useState('');
  const [type, setType] = useState('Lab Report');
  const [date, setDate] = useState(nowInKolkata().date);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [aiResult, setAiResult] = useState<{ title: string; text: string } | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);
  const [basicsOpen, setBasicsOpen] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !file) {
      onToast('Please give the record a title or pick a file.');
      return;
    }
    setUploading(true);
    try {
      let assetId: string | undefined;
      let mime = '';
      let size = 0;
      let fname = '';
      if (file) {
        assetId = uid();
        mime = file.type || (file.name.endsWith('.dcm') ? 'application/dicom' : 'application/octet-stream');
        size = file.size;
        fname = file.name;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        await saveAsset({ id: assetId, dataUrl, mime, fname, size });
      }
      onSaveRecord({
        id: uid(),
        created: new Date().toISOString(),
        title: title.trim() || file?.name || 'Health record',
        type,
        date,
        note: note.trim(),
        assetId,
        mime,
        size,
        fname,
      });
      setTitle('');
      setNote('');
      setFile(null);
      onToast('Health record saved');
    } catch {
      onToast('Could not read file for storage.');
    } finally {
      setUploading(false);
    }
  };

  const handleAiRead = async (rec: RecordRow, mode: 'explain' | 'extract') => {
    if (!rec.assetId) {
      onToast('Attach an image or document first.');
      return;
    }
    setAiBusyId(rec.id);
    try {
      const asset = await getAsset(rec.assetId);
      if (!asset) {
        onToast('File not found in local storage.');
        return;
      }
      const base64Data = asset.dataUrl.includes(',') ? asset.dataUrl.split(',')[1] : asset.dataUrl;
      const res = await fetch('/api/ai/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          title: rec.title || rec.fname,
          mimeType: asset.mime || rec.mime || 'image/jpeg',
          base64Data,
          note: rec.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data?.error || 'Could not read record.');
      } else {
        setAiResult({ title: `${mode === 'explain' ? 'Explain' : 'Extract'}: ${rec.title}`, text: data.answer || '' });
      }
    } catch {
      onToast('Error reading record with AI.');
    } finally {
      setAiBusyId(null);
    }
  };

  const handleDownloadAsset = async (rec: RecordRow) => {
    if (!rec.assetId) return;
    const asset = await getAsset(rec.assetId);
    if (!asset) {
      onToast('File not found.');
      return;
    }
    const a = document.createElement('a');
    a.href = asset.dataUrl;
    a.download = asset.fname || rec.title || 'record';
    a.click();
  };

  const b = store.settings.basics;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold">Health Records</h1>
        <div className="w-16" />
      </div>

      <DisclaimerBanner compact />

      {/* Basics card */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Health basics</h2>
          <button
            type="button"
            onClick={() => setBasicsOpen(true)}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-xs">
          <div><span style={{ color: 'var(--muted)' }}>Condition: </span>{b.condition || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Date of injury: </span>{b.injuryDate || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Blood group: </span>{b.bloodGroup || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Allergies: </span>{b.allergies || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Regular medicines: </span>{b.medicines || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Doctors: </span>{b.doctors || 'Not recorded'}</div>
          <div><span style={{ color: 'var(--muted)' }}>Catheter type: </span>{b.catheterType || 'Not recorded'}</div>
        </div>
      </section>

      {/* Upload record form */}
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Add scan, lab report, or prescription</h2>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Files stay private on your device. PDFs may not be readable by AI. MRI or CT films and DICOM (.dcm) files can be stored safely, but cannot be interpreted by AI.
        </p>
        <form onSubmit={handleUpload} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <option>Lab Report</option>
                <option>Prescription</option>
                <option>MRI / Scan</option>
                <option>Photo</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Urine culture Oct)"
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Short note (optional)"
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <label className="min-h-[46px] px-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-medium cursor-pointer" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
            <Upload className="w-4 h-4" />
            <span>{file ? file.name : 'Choose image, PDF, or scan file'}</span>
            <input type="file" className="hidden" accept="image/*,.pdf,.dcm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <button
            type="submit"
            disabled={uploading}
            className="w-full min-h-[46px] rounded-xl text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {uploading ? 'Saving...' : 'Save record'}
          </button>
        </form>
      </section>

      {/* Records list */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold px-1">Saved records ({records.length})</h2>
        {records.length === 0 ? (
          <div className="rounded-2xl border p-4 text-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--muted)' }}>
            No records saved yet.
          </div>
        ) : (
          records.map((rec) => {
            const isDicom = rec.mime === 'application/dicom' || /\.dcm$/i.test(rec.fname || '');
            return (
              <div key={rec.id} className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-1.5">
                      <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      {rec.title}
                    </div>
                    <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                      {rec.type} · {formatDateShort(rec.date)}
                      {rec.fname ? ` · ${rec.fname}` : ''}
                    </div>
                    {rec.note && <p className="text-xs mt-1">{rec.note}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    {rec.assetId && (
                      <button type="button" onClick={() => handleDownloadAsset(rec)} aria-label="Download file" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (rec.assetId) await deleteAsset(rec.assetId);
                        onDeleteRecord(rec.id);
                      }}
                      aria-label="Delete record"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {rec.assetId && !isDicom && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={aiBusyId === rec.id}
                      onClick={() => handleAiRead(rec, 'explain')}
                      className="flex-1 min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiBusyId === rec.id ? 'Reading...' : 'Explain'}
                    </button>
                    <button
                      type="button"
                      disabled={aiBusyId === rec.id}
                      onClick={() => handleAiRead(rec, 'extract')}
                      className="flex-1 min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                      style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      Extract
                    </button>
                  </div>
                )}
                {isDicom && (
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    DICOM / scan file stored for your doctor. Cannot be interpreted by AI.
                  </p>
                )}
              </div>
            );
          })
        )}
      </section>

      <SheetModal open={Boolean(aiResult)} title={aiResult?.title || 'AI Reading'} onClose={() => setAiResult(null)}>
        <div className="space-y-3">
          <DisclaimerBanner />
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{aiResult?.text}</div>
        </div>
      </SheetModal>

      <BasicsModal
        open={basicsOpen}
        basics={b}
        onClose={() => setBasicsOpen(false)}
        onSave={(next) => {
          onSaveBasics(next);
          setBasicsOpen(false);
          onToast('Health basics updated');
        }}
      />
    </div>
  );
}

function BasicsModal({
  open,
  basics,
  onClose,
  onSave,
}: {
  open: boolean;
  basics: BasicsInfo;
  onClose: () => void;
  onSave: (b: BasicsInfo) => void;
}) {
  const [form, setForm] = useState<BasicsInfo>(basics);
  React.useEffect(() => {
    setForm(basics);
  }, [basics, open]);
  if (!open) return null;

  const field = (label: string, key: keyof BasicsInfo, placeholder = '') => (
    <div key={key}>
      <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>{label}</label>
      <input
        type="text"
        value={form[key] || ''}
        placeholder={placeholder}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
        style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
      />
    </div>
  );

  return (
    <SheetModal open={open} title="Edit health basics" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
        className="space-y-3"
      >
        {field('Condition', 'condition', 'T7 paraplegia')}
        {field('Date of injury', 'injuryDate', 'e.g. Jan 2020')}
        {field('Blood group', 'bloodGroup', 'e.g. O+')}
        {field('Allergies', 'allergies', 'e.g. None known')}
        {field('Regular medicines', 'medicines', 'List medicines')}
        {field('Doctors', 'doctors', 'Names / hospitals')}
        {field('Catheter type', 'catheterType', 'e.g. 14 Fr clean intermittent')}
        {field('Emergency contact', 'emergencyContact', 'Name & phone number')}
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Save basics
          </button>
        </div>
      </form>
    </SheetModal>
  );
}
