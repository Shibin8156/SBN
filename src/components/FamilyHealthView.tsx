import React, { useState } from 'react';
import {
  Copy,
  Download,
  HeartPulse,
  Pencil,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import type {
  FamilyHealthState,
  FamilyMedication,
  FamilyMember,
  FamilyRecordItem,
  FamilyVaccine,
  FamilyVital,
} from '../lib/lifeTypes';
import { uid } from '../lib/store';
import { deleteAsset, getAsset, saveAsset } from '../lib/assetsDb';
import { formatDateShort, nowInKolkata } from '../lib/calculations';
import { buildMemberDoctorSummary, getMemberSummary } from '../lib/family';
import { safeCopyText } from './SectionReportView';
import { DisclaimerBanner, SheetModal } from './UiPrimitives';

interface FamilyHealthViewProps {
  family: FamilyHealthState;
  onChange: (next: FamilyHealthState) => void;
  onToast: (msg: string) => void;
}

type FamilyTab = 'vitals' | 'vaccines' | 'medications' | 'records';

export function FamilyHealthView({ family, onChange, onToast }: FamilyHealthViewProps) {
  const [selectedId, setSelectedId] = useState(family.members[0]?.id || '');
  const [tab, setTab] = useState<FamilyTab>('vitals');
  const [memberModal, setMemberModal] = useState<FamilyMember | 'new' | null>(null);
  const [vitalModal, setVitalModal] = useState(false);
  const [vaccineModal, setVaccineModal] = useState(false);
  const [medModal, setMedModal] = useState(false);
  const [aiResult, setAiResult] = useState<{ title: string; text: string } | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  // Record upload state
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<FamilyRecordItem['type']>('Lab Report');
  const [recDate, setRecDate] = useState(nowInKolkata().date);
  const [recNote, setRecNote] = useState('');
  const [recFile, setRecFile] = useState<File | null>(null);

  const activeMemberId = family.members.some((m) => m.id === selectedId)
    ? selectedId
    : family.members[0]?.id || '';
  const summary = activeMemberId ? getMemberSummary(family, activeMemberId) : null;

  const saveMember = (m: FamilyMember, isNew: boolean) => {
    const nextMembers = isNew
      ? [...family.members, m]
      : family.members.map((x) => (x.id === m.id ? m : x));
    onChange({ ...family, members: nextMembers });
    setSelectedId(m.id);
    setMemberModal(null);
    onToast(isNew ? 'Family member added' : 'Profile updated');
  };

  const handleUploadRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemberId || (!recTitle.trim() && !recFile)) return;
    let assetId: string | undefined;
    let mime = '';
    let fname = '';
    if (recFile) {
      assetId = uid();
      mime = recFile.type || 'application/octet-stream';
      fname = recFile.name;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(recFile);
      });
      await saveAsset({ id: assetId, dataUrl, mime, fname, size: recFile.size });
    }
    const item: FamilyRecordItem = {
      id: uid(),
      memberId: activeMemberId,
      title: recTitle.trim() || recFile?.name || 'Health record',
      type: recType,
      date: recDate,
      note: recNote.trim(),
      assetId,
      mime,
      fname,
    };
    onChange({ ...family, records: [...family.records, item] });
    setRecTitle('');
    setRecNote('');
    setRecFile(null);
    onToast('Family health record saved');
  };

  const handleAiRead = async (rec: FamilyRecordItem, mode: 'explain' | 'extract') => {
    if (!rec.assetId) return;
    setAiBusyId(rec.id);
    try {
      const asset = await getAsset(rec.assetId);
      if (!asset) {
        onToast('File not found.');
        return;
      }
      const base64Data = asset.dataUrl.includes(',') ? asset.dataUrl.split(',')[1] : asset.dataUrl;
      const res = await fetch('/api/ai/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          title: rec.title,
          mimeType: asset.mime || rec.mime || 'image/jpeg',
          base64Data,
          note: rec.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) onToast(data?.error || 'Could not read record.');
      else setAiResult({ title: rec.title, text: data.answer || '' });
    } catch {
      onToast('Error contacting AI.');
    } finally {
      setAiBusyId(null);
    }
  };

  return (
    <div className="space-y-5 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <div className="hidden md:block">
          <h1 className="font-display text-2xl font-bold tracking-tight">Family Health Records</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Profiles, vitals, vaccines, medications &amp; scans for your whole family
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMemberModal('new')}
          className="min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 w-full md:w-auto accent-btn"
        >
          <UserPlus className="w-4 h-4" />
          Add family member
        </button>
      </div>

      <DisclaimerBanner compact />

      {/* Member selector strip */}
      {family.members.length === 0 ? (
        <section className="rounded-2xl border p-6 text-center space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <p className="text-sm font-semibold">No family members added yet</p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Add profiles for yourself, parents, spouse, or children to track checkups, vitals, prescriptions, and lab reports.
          </p>
          <button
            type="button"
            onClick={() => setMemberModal('new')}
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            + Add first member
          </button>
        </section>
      ) : (
        <>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {family.members.map((m) => {
              const active = m.id === activeMemberId;
              const alerts = family.vaccines.filter(
                (v) => v.memberId === m.id && (v.status === 'Overdue' || v.status === 'Due soon')
              ).length;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className="min-h-[56px] px-4 py-2 rounded-2xl border flex items-center gap-3 shrink-0 text-left interactive-card"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ backgroundColor: m.color || 'var(--family)', color: '#090e13' }}
                  >
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-xs font-bold whitespace-nowrap">{m.name}</div>
                    <div className="text-[11px] whitespace-nowrap" style={{ color: alerts > 0 ? 'var(--leak)' : 'var(--muted)' }}>
                      {m.relation}{alerts > 0 ? ` · ${alerts} due` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {summary && (
            <>
              {/* Profile Summary Card */}
              <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      {summary.member.name} <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}>· {summary.member.relation}</span>
                    </h2>
                    <div className="text-xs mt-1 space-y-1" style={{ color: 'var(--muted)' }}>
                      <div>Blood group: <strong style={{ color: 'var(--text)' }}>{summary.member.bloodGroup || 'Not recorded'}</strong> · Allergies: <strong style={{ color: 'var(--text)' }}>{summary.member.allergies || 'Not recorded'}</strong></div>
                      <div>Conditions: {summary.member.conditions || 'None recorded'}</div>
                      <div>Doctor: {summary.member.doctor || 'Not recorded'} {summary.member.emergencyPhone ? `· ${summary.member.emergencyPhone}` : ''}</div>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await safeCopyText(buildMemberDoctorSummary(summary));
                        if (ok) onToast('Clinic summary copied');
                      }}
                      className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy summary
                    </button>
                    <button
                      type="button"
                      onClick={() => setMemberModal(summary.member)}
                      aria-label="Edit member profile"
                      className="min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center"
                      style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>

              {/* Member Sub-tabs */}
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                {([
                  { id: 'vitals', label: 'Vitals' },
                  { id: 'vaccines', label: 'Checkups' },
                  { id: 'medications', label: 'Medicines' },
                  { id: 'records', label: 'Vault' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="min-h-[40px] rounded-lg text-xs font-semibold"
                    style={{
                      backgroundColor: tab === t.id ? 'var(--accent)' : 'transparent',
                      color: tab === t.id ? 'var(--accent-fg)' : 'var(--muted)',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {tab === 'vitals' && (
                <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <HeartPulse className="w-4 h-4" style={{ color: 'var(--leak)' }} />
                      Vitals &amp; Measurements
                    </h3>
                    <button type="button" onClick={() => setVitalModal(true)} className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                      + Log vitals
                    </button>
                  </div>
                  {summary.vitals.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>No vitals recorded yet for {summary.member.name}.</p>
                  ) : (
                    <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {summary.vitals.map((v) => (
                        <div key={v.id} className="py-2.5 flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border)' }}>
                          <div>
                            <div className="font-semibold tabular-nums">{formatDateShort(v.date)}</div>
                            <div className="mt-0.5 font-mono-num" style={{ color: 'var(--muted)' }}>
                              {[
                                v.systolic && v.diastolic ? `BP ${v.systolic}/${v.diastolic}` : '',
                                v.sugarMgDl ? `Sugar ${v.sugarMgDl} mg/dL` : '',
                                v.tempC ? `Temp ${v.tempC}°C` : '',
                                v.spo2 ? `SpO2 ${v.spo2}%` : '',
                                v.heartRate ? `HR ${v.heartRate}` : '',
                                v.weightKg ? `${v.weightKg} kg` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                            {v.note && <div className="mt-0.5" style={{ color: 'var(--muted)' }}>{v.note}</div>}
                          </div>
                          <button
                            type="button"
                            onClick={() => onChange({ ...family, vitals: family.vitals.filter((x) => x.id !== v.id) })}
                            aria-label="Delete vital"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center"
                            style={{ color: 'var(--muted)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {tab === 'vaccines' && (
                <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" style={{ color: 'var(--dose)' }} />
                      Vaccines &amp; Routine Checkups
                    </h3>
                    <button type="button" onClick={() => setVaccineModal(true)} className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                      + Add checkup
                    </button>
                  </div>
                  {summary.vaccines.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>No vaccines or checkups recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {summary.vaccines.map((v) => (
                        <div key={v.id} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                          <div>
                            <div className="text-sm font-semibold">{v.name}</div>
                            <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                              {v.nextDue ? `Due ${formatDateShort(v.nextDue)}` : 'No due date'}
                              {v.clinic ? ` · ${v.clinic}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="text-xs font-semibold"
                              style={{ color: v.status === 'Overdue' ? 'var(--leak)' : v.status === 'Due soon' ? 'var(--urine)' : 'var(--dose)' }}
                            >
                              {v.status}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChange({ ...family, vaccines: family.vaccines.filter((x) => x.id !== v.id) })}
                              aria-label="Delete checkup"
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center"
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
              )}

              {tab === 'medications' && (
                <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <Pill className="w-4 h-4" style={{ color: 'var(--dose)' }} />
                      Prescriptions &amp; Medicines
                    </h3>
                    <button type="button" onClick={() => setMedModal(true)} className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                      + Add medicine
                    </button>
                  </div>
                  {family.medications.filter((m) => m.memberId === activeMemberId).length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>No medicines saved for {summary.member.name}.</p>
                  ) : (
                    <div className="space-y-2">
                      {family.medications
                        .filter((m) => m.memberId === activeMemberId)
                        .map((m) => (
                          <div key={m.id} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                            <div>
                              <div className="text-sm font-semibold">{m.name} · {m.dose}</div>
                              <div className="text-xs" style={{ color: 'var(--muted)' }}>{m.schedule}{m.doctor ? ` · ${m.doctor}` : ''}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onChange({ ...family, medications: family.medications.filter((x) => x.id !== m.id) })}
                              aria-label="Delete medicine"
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center"
                              style={{ color: 'var(--muted)' }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </section>
              )}

              {tab === 'records' && (
                <div className="space-y-4">
                  <form onSubmit={handleUploadRecord} className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                    <h3 className="text-sm font-semibold">Upload report or scan for {summary.member.name}</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <select value={recType} onChange={(e) => setRecType(e.target.value as FamilyRecordItem['type'])} className="min-h-[42px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
                        <option>Lab Report</option><option>Prescription</option><option>MRI / Scan</option><option>Insurance</option><option>Other</option>
                      </select>
                      <input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} className="min-h-[42px] px-2.5 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                    </div>
                    <input type="text" value={recTitle} onChange={(e) => setRecTitle(e.target.value)} placeholder="Title (e.g. Echo Report)" className="w-full min-h-[42px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                    <input type="text" value={recNote} onChange={(e) => setRecNote(e.target.value)} placeholder="Note (optional)" className="w-full min-h-[42px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                    <label className="min-h-[44px] px-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-medium cursor-pointer" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                      <Upload className="w-4 h-4" />
                      <span>{recFile ? recFile.name : 'Choose image, PDF, or scan'}</span>
                      <input type="file" className="hidden" accept="image/*,.pdf,.dcm" onChange={(e) => setRecFile(e.target.files?.[0] || null)} />
                    </label>
                    <button type="submit" className="w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
                      <Plus className="w-4 h-4" />
                      Save to family vault
                    </button>
                  </form>

                  {summary.records.map((rec) => (
                    <div key={rec.id} className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">{rec.title}</div>
                          <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>{rec.type} · {formatDateShort(rec.date)}</div>
                          {rec.note && <p className="text-xs mt-1">{rec.note}</p>}
                        </div>
                        <div className="flex gap-1">
                          {rec.assetId && (
                            <button
                              type="button"
                              onClick={async () => {
                                const asset = await getAsset(rec.assetId!);
                                if (!asset) return;
                                const a = document.createElement('a');
                                a.href = asset.dataUrl;
                                a.download = asset.fname || rec.title;
                                a.click();
                              }}
                              aria-label="Download file"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center"
                              style={{ color: 'var(--muted)' }}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (rec.assetId) await deleteAsset(rec.assetId);
                              onChange({ ...family, records: family.records.filter((x) => x.id !== rec.id) });
                            }}
                            aria-label="Delete record"
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center"
                            style={{ color: 'var(--muted)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {rec.assetId && (
                        <div className="flex gap-2">
                          <button type="button" disabled={aiBusyId === rec.id} onClick={() => handleAiRead(rec, 'explain')} className="flex-1 min-h-[38px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                            <Sparkles className="w-3.5 h-3.5" />
                            {aiBusyId === rec.id ? 'Reading...' : 'Explain'}
                          </button>
                          <button type="button" disabled={aiBusyId === rec.id} onClick={() => handleAiRead(rec, 'extract')} className="flex-1 min-h-[38px] rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)' }}>
                            Extract
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Modals */}
      <MemberModal modal={memberModal} onClose={() => setMemberModal(null)} onSave={saveMember} />
      <VitalModal
        open={vitalModal}
        memberId={activeMemberId}
        onClose={() => setVitalModal(false)}
        onSave={(v) => {
          onChange({ ...family, vitals: [...family.vitals, v] });
          setVitalModal(false);
          onToast('Vitals logged');
        }}
      />
      <VaccineModal
        open={vaccineModal}
        memberId={activeMemberId}
        onClose={() => setVaccineModal(false)}
        onSave={(v) => {
          onChange({ ...family, vaccines: [...family.vaccines, v] });
          setVaccineModal(false);
          onToast('Checkup saved');
        }}
      />
      <FamilyMedModal
        open={medModal}
        memberId={activeMemberId}
        onClose={() => setMedModal(false)}
        onSave={(m) => {
          onChange({ ...family, medications: [...family.medications, m] });
          setMedModal(false);
          onToast('Medication saved');
        }}
      />
      <SheetModal open={Boolean(aiResult)} title={aiResult?.title || 'AI Reading'} onClose={() => setAiResult(null)}>
        <div className="space-y-3">
          <DisclaimerBanner />
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{aiResult?.text}</div>
        </div>
      </SheetModal>
    </div>
  );
}

function MemberModal({ modal, onClose, onSave }: { modal: FamilyMember | 'new' | null; onClose: () => void; onSave: (m: FamilyMember, isNew: boolean) => void }) {
  const isNew = modal === 'new';
  const ex = modal && modal !== 'new' ? modal : null;
  const [name, setName] = useState(ex?.name || '');
  const [relation, setRelation] = useState(ex?.relation || 'Parent');
  const [bloodGroup, setBloodGroup] = useState(ex?.bloodGroup || '');
  const [allergies, setAllergies] = useState(ex?.allergies || '');
  const [conditions, setConditions] = useState(ex?.conditions || '');
  const [doctor, setDoctor] = useState(ex?.doctor || '');
  const [phone, setPhone] = useState(ex?.emergencyPhone || '');

  React.useEffect(() => {
    const e = modal && modal !== 'new' ? modal : null;
    setName(e?.name || '');
    setRelation(e?.relation || 'Parent');
    setBloodGroup(e?.bloodGroup || '');
    setAllergies(e?.allergies || '');
    setConditions(e?.conditions || '');
    setDoctor(e?.doctor || '');
    setPhone(e?.emergencyPhone || '');
  }, [modal]);

  if (!modal) return null;
  return (
    <SheetModal open={true} title={isNew ? 'Add family member' : 'Edit member'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave(
            {
              id: ex?.id || uid(),
              name: name.trim(),
              relation: relation.trim() || 'Family',
              bloodGroup: bloodGroup.trim(),
              allergies: allergies.trim(),
              conditions: conditions.trim(),
              doctor: doctor.trim(),
              emergencyPhone: phone.trim(),
              color: ex?.color || '#2dd4bf',
            },
            isNew
          );
        }}
        className="space-y-3"
      >
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="text" value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="Relation (Mother, Spouse...)" className="min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="text" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="Blood group (O+)" className="min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <input type="text" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Allergies" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <input type="text" value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="Conditions" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <input type="text" value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Primary doctor" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Emergency phone" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save member</button>
        </div>
      </form>
    </SheetModal>
  );
}

function VitalModal({ open, memberId, onClose, onSave }: { open: boolean; memberId: string; onClose: () => void; onSave: (v: FamilyVital) => void }) {
  const [date, setDate] = useState(nowInKolkata().date);
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [sugar, setSugar] = useState('');
  const [temp, setTemp] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  if (!open) return null;
  return (
    <SheetModal open={open} title="Log vitals" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            id: uid(),
            memberId,
            date,
            systolic: sys ? Number(sys) : undefined,
            diastolic: dia ? Number(dia) : undefined,
            sugarMgDl: sugar ? Number(sugar) : undefined,
            tempC: temp ? Number(temp) : undefined,
            spo2: spo2 ? Number(spo2) : undefined,
            weightKg: weight ? Number(weight) : undefined,
            note: note.trim(),
          });
        }}
        className="space-y-3"
      >
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={sys} onChange={(e) => setSys(e.target.value)} placeholder="Systolic BP (e.g. 120)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="Diastolic BP (e.g. 80)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" value={sugar} onChange={(e) => setSugar(e.target.value)} placeholder="Blood sugar (mg/dL)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} placeholder="Temp (°C)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="SpO2 (%)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight (kg)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save vitals</button>
        </div>
      </form>
    </SheetModal>
  );
}

function VaccineModal({ open, memberId, onClose, onSave }: { open: boolean; memberId: string; onClose: () => void; onSave: (v: FamilyVaccine) => void }) {
  const [name, setName] = useState('');
  const [nextDue, setNextDue] = useState(nowInKolkata().date);
  const [clinic, setClinic] = useState('');
  const [status, setStatus] = useState<FamilyVaccine['status']>('Scheduled');
  if (!open) return null;
  return (
    <SheetModal open={open} title="Add vaccine or checkup" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; onSave({ id: uid(), memberId, name: name.trim(), nextDue, clinic: clinic.trim(), status }); }} className="space-y-3">
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Vaccine or checkup name" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <select value={status} onChange={(e) => setStatus(e.target.value as FamilyVaccine['status'])} className="min-h-[44px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Up to date</option><option>Due soon</option><option>Overdue</option><option>Scheduled</option>
          </select>
        </div>
        <input type="text" value={clinic} onChange={(e) => setClinic(e.target.value)} placeholder="Clinic / Hospital" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save</button>
        </div>
      </form>
    </SheetModal>
  );
}

function FamilyMedModal({ open, memberId, onClose, onSave }: { open: boolean; memberId: string; onClose: () => void; onSave: (m: FamilyMedication) => void }) {
  const [name, setName] = useState('');
  const [dose, setDose] = useState('1 tablet');
  const [schedule, setSchedule] = useState('Morning');
  const [doctor, setDoctor] = useState('');
  if (!open) return null;
  return (
    <SheetModal open={open} title="Add family medication" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; onSave({ id: uid(), memberId, name: name.trim(), dose, schedule, doctor: doctor.trim(), active: true }); }} className="space-y-3">
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Medicine name" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="text" value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Dose" className="min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="text" value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="Schedule" className="min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <input type="text" value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Prescribing doctor" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save</button>
        </div>
      </form>
    </SheetModal>
  );
}
