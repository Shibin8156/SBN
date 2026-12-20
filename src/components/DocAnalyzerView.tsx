import React, { useEffect, useState } from 'react';
import { Copy, FileSpreadsheet, FileText, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { uid } from '../lib/store';
import {
  deleteAnalysisFromCloud,
  listSavedAnalyses,
  saveAnalysisToCloud,
  type CloudSavedAnalysis,
} from '../lib/firebaseSync';
import { safeCopyText } from './SectionReportView';
import { DisclaimerBanner } from './UiPrimitives';

interface DocAnalyzerViewProps {
  userId?: string | null;
  onToast: (msg: string) => void;
}

interface StructuredExtract {
  documentType?: string;
  summary?: string;
  keyMetrics?: Array<{ label: string; value: string }>;
  dates?: string[];
  actionItems?: string[];
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.docx'))
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (name.endsWith('.xlsx'))
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (name.endsWith('.pptx'))
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (name.endsWith('.csv')) return 'text/csv';
  if (name.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

export function DocAnalyzerView({ userId, onToast }: DocAnalyzerViewProps) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'summary' | 'extract' | 'qa'>('summary');
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [textResult, setTextResult] = useState('');
  const [structured, setStructured] = useState<StructuredExtract | null>(null);
  const [history, setHistory] = useState<CloudSavedAnalysis[]>([]);

  useEffect(() => {
    if (!userId) {
      setHistory([]);
      return;
    }
    listSavedAnalyses(userId)
      .then(setHistory)
      .catch(() => {});
  }, [userId]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Choose a PDF, DOCX, XLSX, PPTX, CSV, TXT, or image file first.');
      return;
    }
    setBusy(true);
    setError('');
    setTextResult('');
    setStructured(null);

    try {
      const mimeType = inferMimeType(file);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

      const res = await fetch('/api/ai/analyze-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType,
          base64Data,
          mode,
          question,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not analyze this document.');
        return;
      }

      const finalSummary = data.text || '';
      setTextResult(finalSummary);
      if (data.structured) setStructured(data.structured);

      if (userId && finalSummary) {
        const item: CloudSavedAnalysis = {
          id: uid(),
          fileName: file.name,
          mimeType,
          mode,
          summary: data.structured
            ? `${data.structured.documentType || 'Document'}\n${finalSummary}\n${(data.structured.keyMetrics || []).map((k: { label: string; value: string }) => `• ${k.label}: ${k.value}`).join('\n')}`
            : finalSummary,
        };
        await saveAnalysisToCloud(userId, item);
        setHistory((prev) => [item, ...prev].slice(0, 30));
        onToast('Analysis saved to your Firebase vault');
      }
    } catch {
      setError('Error contacting the document analyzer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-view">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Analyze Docs &amp; Files</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Upload PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), CSV, or scanned bills to summarize, extract structured fields, or ask questions.
        </p>
      </div>

      <DisclaimerBanner compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div>
            <label className="block text-xs font-semibold mb-2">1. Select document</label>
            <label
              className="min-h-[96px] p-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)' }}
            >
              <Upload className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <span className="text-xs font-semibold">
                {file ? file.name : 'Drop or choose .pdf, .docx, .xlsx, .pptx, .csv, or image'}
              </span>
              {file && (
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                  {Math.max(1, Math.round(file.size / 1024))} KB
                </span>
              )}
              <input
                type="file"
                className="hidden"
                accept=".pdf,.docx,.xlsx,.pptx,.csv,.txt,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2">2. Analysis mode</label>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'summary', label: 'Summarize' },
                { id: 'extract', label: 'Extract data' },
                { id: 'qa', label: 'Ask Q&A' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className="min-h-[42px] rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: mode === m.id ? 'var(--accent)' : 'var(--card-elevated)',
                    borderColor: mode === m.id ? 'var(--accent)' : 'var(--border)',
                    color: mode === m.id ? 'var(--accent-fg)' : 'var(--text)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'qa' && (
            <div>
              <label className="block text-xs font-semibold mb-1.5">Your question about the file</label>
              <textarea
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. What is the total due, due date, or abnormal lab metric?"
                className="w-full p-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Sparkles className="w-4 h-4" />
            {busy ? 'Analyzing document...' : 'Analyze with Gemini 4'}
          </button>

          {error && (
            <div className="p-3 rounded-xl border text-xs" style={{ borderColor: 'var(--leak)', color: 'var(--leak)' }}>
              {error}
            </div>
          )}
        </form>

        <div className="lg:col-span-7 space-y-4">
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Analysis Output
              </h2>
              {textResult && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await safeCopyText(textResult);
                    if (ok) onToast('Copied analysis');
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
              )}
            </div>

            {!textResult && !structured ? (
              <p className="text-xs leading-relaxed py-6" style={{ color: 'var(--muted)' }}>
                Upload any PDF, Word report, Excel sheet, PowerPoint deck, or invoice photo on the left. Output stays grounded in your uploaded file and reminds you to verify critical figures against the original.
              </p>
            ) : (
              <div className="space-y-4">
                {structured && (
                  <div className="space-y-3">
                    {structured.documentType && (
                      <div className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        Detected type: {structured.documentType}
                      </div>
                    )}
                    <p className="text-sm leading-relaxed">{structured.summary}</p>
                    {structured.keyMetrics && structured.keyMetrics.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {structured.keyMetrics.map((m, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                            <div style={{ color: 'var(--muted)' }}>{m.label}</div>
                            <div className="font-semibold mt-0.5">{m.value}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {structured.dates && structured.dates.length > 0 && (
                      <div className="text-xs" style={{ color: 'var(--muted)' }}>
                        Dates found: <strong style={{ color: 'var(--text)' }}>{structured.dates.join(' · ')}</strong>
                      </div>
                    )}
                    {structured.actionItems && structured.actionItems.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold mb-1">Action items</div>
                        <ul className="list-disc pl-4 space-y-1 text-xs">
                          {structured.actionItems.map((a, idx) => (
                            <li key={idx}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {!structured && textResult && (
                  <div className="text-sm whitespace-pre-wrap leading-relaxed">{textResult}</div>
                )}

                <p className="text-[11px] pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  AI summaries can be wrong and are not medical, legal, or financial advice. Verify against your original document.
                </p>
              </div>
            )}
          </section>

          {userId && (
            <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Search className="w-4 h-4" style={{ color: 'var(--muted)' }} />
                Saved Cloud Analyses ({history.length})
              </h2>
              {history.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Analyzed documents will automatically save here to your Firestore account.
                </p>
              ) : (
                <div className="space-y-2">
                  {history.map((item) => (
                    <div key={item.id} className="p-3 rounded-xl border flex items-start justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setStructured(null);
                          setTextResult(item.summary);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                          <span className="truncate">{item.fileName}</span>
                        </div>
                        <p className="text-[11px] line-clamp-2 mt-1" style={{ color: 'var(--muted)' }}>
                          {item.summary}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAnalysisFromCloud(userId, item.id);
                          setHistory((prev) => prev.filter((x) => x.id !== item.id));
                          onToast('Removed saved analysis');
                        }}
                        aria-label={`Delete ${item.fileName}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
