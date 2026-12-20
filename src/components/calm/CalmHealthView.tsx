import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Check,
  Droplets,
  Dumbbell,
  FileDown,
  Footprints,
  HeartPulse,
  Moon,
  Pill,
  Plus,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Undo2,
  Utensils,
} from 'lucide-react';
import type { CalmLifeState, HealthVitalEntry, MedicalDirectoryItem, MedicationPlan } from '../../lib/calmLifeTypes';
import type { LifeCareStore } from '../../lib/types';
import type { EntryKind } from '../EntryForms';
import { getDayStats } from '../../lib/calculations';
import { printCleanReport } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing, formatHourLabel } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  lifecare: LifeCareStore;
  selectedDate: string;
  mode: 'wellness' | 'lifecare';
  onModeChange: (m: 'wellness' | 'lifecare') => void;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  onAddWaterGlass: () => void;
  onUndoWaterGlass: () => void;
  onOpenEntry: (kind: EntryKind) => void;
  lifeCareContent: React.ReactNode;
  toast: (msg: string) => void;
}

export function CalmHealthView({
  calm,
  lifecare,
  selectedDate,
  mode,
  onModeChange,
  onUpdateCalm,
  onAddWaterGlass,
  onUndoWaterGlass,
  onOpenEntry,
  lifeCareContent,
  toast,
}: Props) {
  const [hoverMuscle, setHoverMuscle] = useState<string | null>(null);
  const [activeMealDay, setActiveMealDay] = useState('SAT');
  const [waterRipple, setWaterRipple] = useState(0);
  // New extended Health & Body Diary states
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medTiming, setMedTiming] = useState<'before' | 'after' | 'with' | 'anytime'>('after');
  const [medRefill, setMedRefill] = useState('');
  const [vitalSys, setVitalSys] = useState('');
  const [vitalDia, setVitalDia] = useState('');
  const [vitalTemp, setVitalTemp] = useState('');
  const [vitalPain, setVitalPain] = useState('0');
  const [vitalSleepQ, setVitalSleepQ] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [vitalEnergy, setVitalEnergy] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [vitalAcidity, setVitalAcidity] = useState(false);
  const [vitalHeadache, setVitalHeadache] = useState(false);
  const [vitalConstipation, setVitalConstipation] = useState(false);
  const [vitalNote, setVitalNote] = useState('');
  const [dirKind, setDirKind] = useState<MedicalDirectoryItem['kind']>('doctor');
  const [dirTitle, setDirTitle] = useState('');
  const [dirSub, setDirSub] = useState('');
  const [dirPhone, setDirPhone] = useState('');

  const medications = calm.medications || [];
  const therapies = calm.therapyReminders || [];
  const vitals = calm.medicalVitals || [];
  const directory = calm.medicalDirectory || [];
  const emergency = calm.emergencyProfile || {
    fullName: calm.profileName,
    bloodGroup: '',
    allergies: '',
    conditions: '',
    doctorName: '',
    doctorPhone: '',
    hospitalName: '',
    notes: '',
  };

  const addMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    const item: MedicationPlan = {
      id: `med-${Date.now()}`,
      name: medName.trim(),
      dosage: medDose.trim() || '1 dose',
      frequency: 'Daily',
      reminderTime: medTime,
      foodTiming: medTiming,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      status: 'pending',
      refillDate: medRefill,
    };
    onUpdateCalm((c) => ({ ...c, medications: [item, ...(c.medications || [])] }));
    setMedName('');
    setMedDose('');
    setMedRefill('');
    toast(`Added medicine: ${item.name}`);
  };

  const logVital = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: HealthVitalEntry = {
      id: `vit-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toTimeString().slice(0, 5),
      bpSystolic: vitalSys ? Number(vitalSys) : undefined,
      bpDiastolic: vitalDia ? Number(vitalDia) : undefined,
      temperatureC: vitalTemp ? Number(vitalTemp) : undefined,
      sleepQuality: vitalSleepQ,
      energyLevel: vitalEnergy,
      painLevel: Number(vitalPain) || 0,
      acidityBurning: vitalAcidity,
      headache: vitalHeadache,
      constipation: vitalConstipation,
      note: vitalNote.trim() || undefined,
    };
    onUpdateCalm((c) => ({ ...c, medicalVitals: [entry, ...(c.medicalVitals || [])] }));
    setVitalSys('');
    setVitalDia('');
    setVitalTemp('');
    setVitalPain('0');
    setVitalAcidity(false);
    setVitalHeadache(false);
    setVitalConstipation(false);
    setVitalNote('');
    toast('Vitals & symptoms recorded');
  };

  const addDirectoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirTitle.trim()) return;
    const item: MedicalDirectoryItem = {
      id: `md-${Date.now()}`,
      kind: dirKind,
      title: dirTitle.trim(),
      subtitle: dirSub.trim() || dirKind,
      phone: dirPhone.trim() || undefined,
      date: new Date().toISOString().slice(0, 10),
    };
    onUpdateCalm((c) => ({ ...c, medicalDirectory: [item, ...(c.medicalDirectory || [])] }));
    setDirTitle('');
    setDirSub('');
    setDirPhone('');
    toast('Saved medical record entry');
  };

  const exportMedicalPdf = () => {
    printCleanReport(
      'Personal Health & Medical Summary',
      `Prepared for ${emergency.fullName || calm.profileName} on ${new Date().toLocaleDateString()}`,
      [
        {
          heading: 'Emergency Medical Profile',
          lines: [
            `Blood Group: ${emergency.bloodGroup || '—'}`,
            `Allergies: ${emergency.allergies || '—'}`,
            `Conditions: ${emergency.conditions || '—'}`,
            `Doctor: ${emergency.doctorName || '—'} (${emergency.doctorPhone || '—'})`,
            `Hospital: ${emergency.hospitalName || '—'}`,
            ...(emergency.notes ? [`Notes: ${emergency.notes}`] : []),
          ],
        },
        {
          heading: 'Today Summary (LifeCare + Wellness)',
          lines: [
            `Water: ${calm.waterGlasses}/${calm.waterGoalGlasses} glasses (${lcStats.drinks.totalMl} ml logged)`,
            `Catheterisations today: ${lcStats.count} (${lcStats.totalMl} ml output)`,
            `Leaks today: ${lcStats.leaks.length}`,
            `Steps: ${calm.stepsToday.toLocaleString()} / ${calm.stepsGoal.toLocaleString()}`,
          ],
        },
        {
          heading: 'Medications',
          lines:
            medications.length > 0
              ? medications.map(
                  (m) => `${m.name} (${m.dosage}) · ${m.reminderTime} · ${m.foodTiming} food · Status: ${m.status}`
                )
              : ['No medications added yet.'],
        },
        {
          heading: 'Recent Vitals & Symptoms',
          lines:
            vitals.length > 0
              ? vitals.slice(0, 8).map(
                  (v) =>
                    `${v.date} ${v.time} · BP ${v.bpSystolic || '—'}/${v.bpDiastolic || '—'} · Temp ${
                      v.temperatureC || '—'
                    }°C · Pain ${v.painLevel ?? 0}/10 · Sleep ${v.sleepQuality || '—'}/5`
                )
              : ['No vitals recorded yet.'],
        },
        {
          heading: 'Doctors, Hospitals & Records',
          lines:
            directory.length > 0
              ? directory.map((d) => `[${d.kind}] ${d.title} — ${d.subtitle}${d.phone ? ` (${d.phone})` : ''}`)
              : ['No directory records saved yet.'],
        },
      ]
    );
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const lcStats = useMemo(
    () => getDayStats(lifecare, selectedDate || todayIso),
    [lifecare, selectedDate, todayIso]
  );

  // Derived rings for the new base Health section
  const totalSets = calm.gymExercises.reduce((s, ex) => s + ex.sets.length, 0);
  const doneSets = calm.gymExercises.reduce((s, ex) => s + ex.sets.filter(Boolean).length, 0);
  const sleepHours =
    calm.sleepEndHour >= calm.sleepStartHour
      ? calm.sleepEndHour - calm.sleepStartHour
      : 24 - calm.sleepStartHour + calm.sleepEndHour;
  const sleepH = Math.floor(sleepHours);
  const sleepM = Math.round((sleepHours % 1) * 60);
  const totalPlate = calm.plate.vegetables + calm.plate.proteins + calm.plate.grains + calm.plate.fruit;
  const plateGoal = 9;

  const overallRingsPct = Math.round(
    (Math.min(1, calm.waterGlasses / calm.waterGoalGlasses) +
      Math.min(1, doneSets / Math.max(1, totalSets)) +
      Math.min(1, calm.stepsToday / calm.stepsGoal) +
      Math.min(1, sleepHours / 8) +
      Math.min(1, totalPlate / plateGoal)) *
      20
  );

  // Which muscles are worked based on completed sets
  const muscleCounts = useMemo(() => {
    const counts: Record<string, number> = {
      shoulders: 0,
      chest: 0,
      arms: 0,
      core: 0,
      back: 0,
      legs: 0,
    };
    calm.gymExercises.forEach((ex) => {
      const d = ex.sets.filter(Boolean).length;
      if (d > 0) {
        ex.muscles.forEach((m) => {
          counts[m] = (counts[m] || 0) + d;
        });
      }
    });
    return counts;
  }, [calm.gymExercises]);

  const toggleSet = (exId: string, setIdx: number) => {
    onUpdateCalm((c) => ({
      ...c,
      gymExercises: c.gymExercises.map((ex) => {
        if (ex.id !== exId) return ex;
        const next = [...ex.sets];
        next[setIdx] = !next[setIdx];
        return { ...ex, sets: next };
      }),
    }));
  };

  const addPlatePortion = (key: keyof CalmLifeState['plate']) => {
    const maxMap = { vegetables: 3, proteins: 2, grains: 2, fruit: 2 };
    onUpdateCalm((c) => ({
      ...c,
      plate: {
        ...c.plate,
        [key]: (c.plate[key] + 1) % (maxMap[key] + 1),
      },
    }));
  };

  const waterFillPct = Math.min(100, (calm.waterGlasses / Math.max(1, calm.waterGoalGlasses)) * 100);
  const stepsPct = Math.min(100, (calm.stepsToday / Math.max(1, calm.stepsGoal)) * 100);
  const daysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const maxStep = Math.max(8000, ...calm.weekSteps);

  return (
    <div className="space-y-5 pb-10">
      {/* ===== Shared Header + 5 Top Rings (100% preserved from new site!) ===== */}
      <CalmSectionHeader
        title="Look after you, today"
        subtitle="Water, a workout, a walk, a good night and a full plate — paired with your personal LifeCare condition tracking."
        right={
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <ProgressRing value={calm.waterGlasses} max={calm.waterGoalGlasses} size={44} stroke={4} color="#3b82f6">
                <span className="font-mono-num text-[10px] font-bold">{calm.waterGlasses}/{calm.waterGoalGlasses}</span>
              </ProgressRing>
              <ProgressRing value={doneSets} max={totalSets} size={44} stroke={4} color="#ec4899">
                <span className="font-mono-num text-[10px] font-bold">{doneSets}/{totalSets}</span>
              </ProgressRing>
              <ProgressRing value={calm.stepsToday} max={calm.stepsGoal} size={44} stroke={4} color="#10b981">
                <span className="font-mono-num text-[10px] font-bold">{(calm.stepsToday / 1000).toFixed(1)}k</span>
              </ProgressRing>
              <ProgressRing value={sleepHours} max={8} size={44} stroke={4} color="#6366f1">
                <span className="font-mono-num text-[10px] font-bold">{sleepH}h</span>
              </ProgressRing>
              <ProgressRing value={totalPlate} max={plateGoal} size={44} stroke={4} color="#f59e0b">
                <span className="font-mono-num text-[10px] font-bold">{totalPlate}/{plateGoal}</span>
              </ProgressRing>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white leading-none">
                {overallRingsPct}%
              </div>
              <div className="text-[10px] text-slate-400">of today&apos;s rings</div>
            </div>
          </div>
        }
      />

      {/* ===== Clean Base + Extension Mode Switcher ===== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
          <button
            type="button"
            onClick={() => onModeChange('wellness')}
            className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              mode === 'wellness'
                ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Daily Wellness
          </button>
          <button
            type="button"
            onClick={() => onModeChange('lifecare')}
            className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              mode === 'lifecare'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            My Condition (LifeCare)
          </button>
        </div>

        {/* Fast 1-tap health log trigger always accessible */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onOpenEntry('urine')}
            className="px-3.5 py-2 rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Cath / Urine
          </button>
          <button
            type="button"
            onClick={() => onOpenEntry('checkin')}
            className="px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Check-in
          </button>
        </div>
      </div>

      {/* ================================================================== */}
      {/* TAB 1: DAILY WELLNESS (100% OF THE NEW SITE HEALTH SECTION!)       */}
      {/* ================================================================== */}
      <AnimatePresence mode="wait">
      {mode === 'wellness' ? (
        <motion.div
          key="health-wellness"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          {/* 1. WATER BOTTLE CARD */}
          <CalmCard>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-sky-500" />
                  Water
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {calm.waterGlasses} of {calm.waterGoalGlasses} glasses · synced with LifeCare ({lcStats.drinks.totalMl} ml today)
                </p>
              </div>
              <button
                type="button"
                onClick={onUndoWaterGlass}
                className="px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
            </div>

            <div className="flex flex-col items-center py-2">
              <button
                type="button"
                onClick={() => {
                  onAddWaterGlass();
                  setWaterRipple((r) => r + 1);
                }}
                className="group relative flex flex-col items-center cursor-pointer focus:outline-none active:scale-95 transition-transform"
                title="Tap the bottle to log 250 ml"
              >
                {waterRipple > 0 && (
                  <span
                    key={waterRipple}
                    aria-hidden="true"
                    className="animate-ripple absolute top-1/2 left-1/2 -ml-14 -mt-14 w-28 h-28 rounded-full border-2 border-sky-400/70 bg-sky-300/15"
                  />
                )}
                <ConfettiBurst trigger={calm.waterGlasses >= calm.waterGoalGlasses ? waterRipple : 0} count={14} radius={58} />
                <span className="mb-2 px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-semibold shadow-sm group-hover:scale-105 transition-transform">
                  Time for a glass (+250 ml)
                </span>
                <svg viewBox="0 0 140 210" className="w-32 h-48 drop-shadow-sm relative z-10">
                  <defs>
                    <clipPath id="bottleClip">
                      <rect x="28" y="42" width="84" height="152" rx="22" />
                    </clipPath>
                  </defs>
                  {/* Bottle cap */}
                  <rect x="52" y="10" width="36" height="18" rx="6" fill="#2563eb" />
                  {/* Neck */}
                  <rect x="56" y="28" width="28" height="18" fill="#e2e8f0" />
                  {/* Body outline */}
                  <rect
                    x="28"
                    y="42"
                    width="84"
                    height="152"
                    rx="22"
                    fill="#f1f5f9"
                    stroke="#cbd5e1"
                    strokeWidth="3"
                  />
                  {/* Dynamic sloshing water waves & rising bubbles */}
                  <g clipPath="url(#bottleClip)">
                    <g
                      style={{
                        transform: `translateY(${194 - (waterFillPct / 100) * 148}px)`,
                        transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <path
                        d="M0 6 Q 28 -4 56 6 T 112 6 T 168 6 T 224 6 T 280 6 V 170 H 0 Z"
                        fill="#7dd3fc"
                        className="animate-water-wave"
                      />
                      <path
                        d="M0 10 Q 32 2 64 10 T 128 10 T 192 10 T 256 10 V 170 H 0 Z"
                        fill="#38bdf8"
                        opacity="0.58"
                        className="animate-water-wave-slow"
                      />
                      {waterFillPct > 8 && (
                        <>
                          <circle cx="48" cy="52" r="3" fill="#ffffff" opacity="0.6" className="animate-bubble" />
                          <circle cx="84" cy="68" r="2.2" fill="#ffffff" opacity="0.55" className="animate-bubble" style={{ animationDelay: '-1.3s' }} />
                          <circle cx="64" cy="82" r="2.8" fill="#ffffff" opacity="0.5" className="animate-bubble" style={{ animationDelay: '-2.1s' }} />
                        </>
                      )}
                    </g>
                  </g>
                  {/* Glossy specular bottle highlight */}
                  <rect x="36" y="54" width="6" height="92" rx="3" fill="#ffffff" opacity="0.55" />
                  <text
                    x="70"
                    y="122"
                    textAnchor="middle"
                    fontSize="20"
                    fontWeight="700"
                    fill="#0f172a"
                    className="font-mono-num"
                  >
                    {calm.waterGlasses * 250} ml
                  </text>
                </svg>
              </button>

              {/* 8 clickable water drops */}
              <div className="mt-3 flex items-center gap-2">
                {Array.from({ length: calm.waterGoalGlasses }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={onAddWaterGlass}
                    className="cursor-pointer transition-transform hover:scale-110"
                    title={`Glass ${i + 1}`}
                  >
                    <Droplets
                      className={`w-5 h-5 ${
                        i < calm.waterGlasses
                          ? 'text-sky-500 fill-sky-500'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                Last glass {calm.lastWaterTime} · tap the bottle for another (also logs to LifeCare)
              </p>
            </div>
          </CalmCard>

          {/* 2. GYM + INTERACTIVE SVG HUMAN BODY MAP */}
          <CalmCard>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-pink-500" />
                  Gym
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {calm.gymTitle} · {doneSets} of {totalSets} sets
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-semibold">
                60 s rest after each set
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
              <div className="lg:col-span-2 divide-y divide-slate-100 dark:divide-slate-800">
                {calm.gymExercises.map((ex, idx) => {
                  const allDone = ex.sets.every(Boolean);
                  return (
                    <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            allDone
                              ? 'bg-pink-100 text-pink-600 dark:bg-pink-950 dark:text-pink-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {allDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className={`text-sm font-semibold truncate ${allDone ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                            {ex.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{ex.detail}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ex.sets.map((done, si) => (
                          <button
                            key={si}
                            type="button"
                            onClick={() => toggleSet(ex.id, si)}
                            className={`w-7 h-7 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                              done
                                ? 'bg-pink-500 text-white shadow-sm'
                                : 'border border-slate-300 dark:border-slate-600 text-slate-500 hover:border-pink-400'
                            }`}
                          >
                            {done ? '✓' : si + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive SVG Muscle Body Map */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-4 flex flex-col items-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  This week · Body map
                </div>
                <svg viewBox="0 0 140 210" className="w-28 h-44">
                  {/* Head */}
                  <circle cx="70" cy="22" r="14" fill="#cbd5e1" />
                  {/* Shoulders */}
                  <rect
                    x="36"
                    y="40"
                    width="68"
                    height="16"
                    rx="8"
                    fill={muscleCounts.shoulders > 0 ? '#f59e0b' : '#cbd5e1'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Shoulders') ? { filter: 'drop-shadow(0 0 6px rgba(245,158,11,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Shoulders: ${muscleCounts.shoulders} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  {/* Chest */}
                  <rect
                    x="46"
                    y="58"
                    width="48"
                    height="26"
                    rx="6"
                    fill={muscleCounts.chest > 0 ? '#ec4899' : '#94a3b8'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Chest') ? { filter: 'drop-shadow(0 0 6px rgba(236,72,153,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Chest: ${muscleCounts.chest} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  {/* Core */}
                  <rect
                    x="48"
                    y="87"
                    width="44"
                    height="32"
                    rx="6"
                    fill={muscleCounts.core > 0 ? '#10b981' : '#94a3b8'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Core') ? { filter: 'drop-shadow(0 0 6px rgba(16,185,129,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Core: ${muscleCounts.core} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  {/* Arms */}
                  <rect
                    x="22"
                    y="54"
                    width="14"
                    height="56"
                    rx="7"
                    fill={muscleCounts.arms > 0 ? '#3b82f6' : '#cbd5e1'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Arms') ? { filter: 'drop-shadow(0 0 6px rgba(59,130,246,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Arms: ${muscleCounts.arms} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  <rect
                    x="104"
                    y="54"
                    width="14"
                    height="56"
                    rx="7"
                    fill={muscleCounts.arms > 0 ? '#3b82f6' : '#cbd5e1'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Arms') ? { filter: 'drop-shadow(0 0 6px rgba(59,130,246,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Arms: ${muscleCounts.arms} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  {/* Legs */}
                  <rect
                    x="46"
                    y="123"
                    width="20"
                    height="72"
                    rx="9"
                    fill={muscleCounts.legs > 0 ? '#8b5cf6' : '#cbd5e1'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Legs') ? { filter: 'drop-shadow(0 0 6px rgba(139,92,246,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Legs: ${muscleCounts.legs} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                  <rect
                    x="74"
                    y="123"
                    width="20"
                    height="72"
                    rx="9"
                    fill={muscleCounts.legs > 0 ? '#8b5cf6' : '#cbd5e1'}
                    className="cursor-pointer transition-all duration-200 hover:brightness-110"
                    style={hoverMuscle?.startsWith('Legs') ? { filter: 'drop-shadow(0 0 6px rgba(139,92,246,0.7))' } : undefined}
                    onMouseEnter={() => setHoverMuscle(`Legs: ${muscleCounts.legs} sets`)}
                    onMouseLeave={() => setHoverMuscle(null)}
                  />
                </svg>
                <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] font-semibold">
                  <span className="text-amber-600">Shoulders</span>
                  <span className="text-pink-600">Chest</span>
                  <span className="text-blue-600">Arms</span>
                  <span className="text-emerald-600">Core</span>
                  <span className="text-violet-600">Legs</span>
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400 h-3">
                  {hoverMuscle || 'Hover a muscle to inspect sets'}
                </p>
              </div>
            </div>
          </CalmCard>

          {/* 3. STEPS + LIGHTHOUSE TRAIL */}
          <CalmCard>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Footprints className="w-5 h-5 text-emerald-500" />
                  Steps
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {Math.max(0, calm.stepsGoal - calm.stepsToday).toLocaleString()} more to the lighthouse · {calm.stepsToday.toLocaleString()} of {calm.stepsGoal.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateCalm((c) => {
                    const nextSteps = c.stepsToday + 1000;
                    const nextWeek = [...c.weekSteps];
                    nextWeek[6] = nextSteps;
                    return { ...c, stepsToday: nextSteps, weekSteps: nextWeek };
                  });
                  toast('+1,000 steps logged!');
                }}
                className="px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                + Log a walk (+1k)
              </button>
            </div>

            {/* Winding trail to lighthouse SVG */}
            <div className="rounded-2xl overflow-hidden bg-gradient-to-b from-sky-100 via-emerald-50 to-emerald-100 dark:from-slate-800 dark:to-emerald-950/30 mb-4">
              <svg viewBox="0 0 800 150" className="w-full h-36">
                {/* Gentle coastal ocean ribbon */}
                <path
                  d="M-20 128 Q 100 118 220 128 T 460 128 T 700 128 T 860 128 V 150 H -20 Z"
                  fill="#38bdf8"
                  opacity="0.24"
                  className="animate-ocean"
                />
                <path d="M0 115 Q 200 65 400 95 T 800 72 L 800 150 L 0 150 Z" fill="#a7f3d0" opacity="0.65" />
                <path d="M55 122 Q 250 75 440 100 T 725 68" fill="none" stroke="#10b981" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 10" opacity="0.45" className="animate-path-flow" />
                <path
                  d="M55 122 Q 250 75 440 100 T 725 68"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="720"
                  strokeDashoffset={720 - (stepsPct / 100) * 720}
                  className="transition-all duration-700"
                />
                {/* Start cottage */}
                <g transform="translate(50, 102)">
                  <rect x="-10" y="0" width="20" height="16" rx="2" fill="#f59e0b" />
                  <polygon points="-13,0 0,-11 13,0" fill="#dc2626" />
                </g>
                {/* Bobbing walker */}
                <g transform={`translate(${60 + (stepsPct / 100) * 655}, ${106 - Math.sin((stepsPct / 100) * Math.PI) * 18})`}>
                  <g className="animate-walker">
                    <circle cx="0" cy="0" r="10" fill="#059669" />
                    <circle cx="0" cy="-14" r="5" fill="#0f172a" />
                    <circle cx="-2" cy="-15" r="1.1" fill="#ffffff" />
                  </g>
                </g>
                {/* Lighthouse goal with sweeping beam */}
                <g transform="translate(725, 32)">
                  <g transform="translate(0, 14)">
                    <polygon points="0,0 -130,-22 -130,18" fill="rgba(253,224,71,0.5)" className="animate-beam" />
                  </g>
                  <path d="M-8 40 L-5 10 L5 10 L8 40 Z" fill="#ffffff" stroke="#ef4444" strokeWidth="2" />
                  <rect x="-6.8" y="22" width="13.6" height="6" fill="#ef4444" />
                  <polygon points="-7,10 0,0 7,10" fill="#ef4444" />
                  <circle cx="0" cy="14" r="3.5" fill="#fde047" />
                </g>
              </svg>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-24">
              {calm.weekSteps.map((st, i) => (
                <div key={i} className="flex flex-col items-center gap-1 h-full justify-end group">
                  <div
                    className={`w-full rounded-xl animate-bar-rise transition-transform duration-200 group-hover:scale-105 ${
                      i === 6 ? 'bg-emerald-500 progress-shimmer' : 'bg-emerald-200 dark:bg-emerald-900/60'
                    }`}
                    style={{ height: `${Math.max(18, (st / maxStep) * 100)}%`, animationDelay: `${i * 55}ms` }}
                    title={`${daysShort[i]}: ${st.toLocaleString()}`}
                  />
                  <span className="text-[10px] text-slate-400">{daysShort[i]}</span>
                </div>
              ))}
            </div>
          </CalmCard>

          {/* 4. SLEEP ARC + NIGHT SKY CONSTELLATION */}
          <CalmCard>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Moon className="w-5 h-5 text-indigo-500" />
                  Sleep
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Adjust bedtime and wake time to set tonight&apos;s plan
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {sleepHours >= 7 ? 'On target' : 'Below 7h'}
              </span>
            </div>

            <div className="flex flex-col items-center mb-5">
              <div className="font-mono-num text-4xl font-bold text-slate-900 dark:text-white">
                {sleepH}h {String(sleepM).padStart(2, '0')}m
              </div>
              <div className="text-xs text-slate-400 mt-1 tabular-nums">
                {formatHourLabel(calm.sleepStartHour)} → {formatHourLabel(calm.sleepEndHour)}
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Bed
                  <input
                    type="range"
                    min={20}
                    max={25}
                    step={0.25}
                    value={calm.sleepStartHour}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, sleepStartHour: Number(e.target.value) }))
                    }
                    className="accent-indigo-600 w-24"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Wake
                  <input
                    type="range"
                    min={4.5}
                    max={10}
                    step={0.25}
                    value={calm.sleepEndHour}
                    onChange={(e) =>
                      onUpdateCalm((c) => ({ ...c, sleepEndHour: Number(e.target.value) }))
                    }
                    className="accent-amber-500 w-24"
                  />
                </label>
              </div>
            </div>

            {/* Starry Night Constellation Chart */}
            <div className="rounded-2xl overflow-hidden bg-gradient-to-b from-slate-950 via-indigo-950 to-indigo-900 p-4 text-white">
              <div className="flex justify-between text-[11px] text-indigo-200 mb-2">
                <span>Last 7 nights</span>
                <span className="tabular-nums font-semibold">
                  Avg {(calm.weekSleepHours.reduce((s, n) => s + n, 0) / 7).toFixed(1)}h · good
                </span>
              </div>
              <svg viewBox="0 0 600 120" className="w-full h-28">
                {/* Twinkling background starfield */}
                {[
                  [28, 18], [94, 34], [160, 14], [225, 42], [290, 22], [358, 18],
                  [430, 38], [502, 16], [568, 30], [72, 74], [196, 82], [330, 68], [468, 76], [548, 64],
                ].map(([sx, sy], idx) => (
                  <circle
                    key={idx}
                    cx={sx}
                    cy={sy}
                    r={idx % 3 === 0 ? 1.8 : 1.2}
                    fill="#e0e7ff"
                    className="animate-star"
                    style={{ animationDelay: `${idx * -0.45}s` }}
                  />
                ))}
                {/* Subtle shooting star */}
                <line
                  x1="70"
                  y1="14"
                  x2="118"
                  y2="32"
                  stroke="#fef08a"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  className="animate-shooting-star"
                />
                <polyline
                  fill="none"
                  stroke="rgba(165, 180, 252, 0.8)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={calm.weekSleepHours
                    .map((h, i) => `${40 + i * 86},${100 - Math.max(0, Math.min(1, (h - 5) / 4)) * 75}`)
                    .join(' ')}
                />
                {calm.weekSleepHours.map((h, i) => {
                  const x = 40 + i * 86;
                  const y = 100 - Math.max(0, Math.min(1, (h - 5) / 4)) * 75;
                  return (
                    <g key={i}>
                      <circle cx={x} cy={y} r="11" fill="rgba(253, 224, 71, 0.2)" className="animate-star" style={{ animationDelay: `${i * -0.6}s` }} />
                      {/* 4-point golden constellation star node */}
                      <path
                        d={`M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z`}
                        fill="#fde047"
                      />
                      <text x={x} y="116" textAnchor="middle" fontSize="10" fill="rgba(224,231,255,0.72)">
                        {daysShort[i]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </CalmCard>

          {/* 5. TODAY'S PLATE + MEALS & GROCERIES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <CalmCard>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    <Utensils className="w-5 h-5 text-amber-500" />
                    Today&apos;s plate
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {totalPlate} of {plateGoal} portions · tap a row to add one
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <ProgressRing value={totalPlate} max={plateGoal} size={118} stroke={14} color="#10b981">
                  <div className="text-center">
                    <div className="font-mono-num text-xl font-bold">{Math.round((totalPlate / plateGoal) * 100)}%</div>
                    <div className="text-[10px] text-slate-400">full plate</div>
                  </div>
                </ProgressRing>
                <div className="flex-1 w-full space-y-3">
                  {([
                    { key: 'vegetables', label: 'Vegetables', max: 3, color: '#10b981' },
                    { key: 'proteins', label: 'Proteins', max: 2, color: '#3b82f6' },
                    { key: 'grains', label: 'Grains', max: 2, color: '#f59e0b' },
                    { key: 'fruit', label: 'Fruit', max: 2, color: '#ec4899' },
                  ] as const).map((row) => (
                    <button
                      key={row.key}
                      type="button"
                      onClick={() => addPlatePortion(row.key)}
                      className="w-full text-left cursor-pointer group"
                    >
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-slate-700 dark:text-slate-200 group-hover:text-blue-600">{row.label}</span>
                        <span className="font-mono-num text-slate-500">
                          {calm.plate[row.key]}/{row.max}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full progress-shimmer transition-all duration-500 ease-out"
                          style={{
                            width: `${(calm.plate[row.key] / row.max) * 100}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </CalmCard>

            <CalmCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                  This week&apos;s meals
                </h2>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {calm.groceries.filter((g) => g.checked).length}/{calm.groceries.length} in basket
                </span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-3">
                {calm.meals.map((m) => (
                  <button
                    key={m.day}
                    type="button"
                    onClick={() => setActiveMealDay(m.day)}
                    className={`px-3 py-2 rounded-2xl text-left shrink-0 transition-colors cursor-pointer ${
                      activeMealDay === m.day
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-[9px] font-bold opacity-80">{m.day}</div>
                    <div className="text-xs font-semibold whitespace-nowrap">{m.meal}</div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 max-h-40 overflow-y-auto">
                {calm.groceries.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      onUpdateCalm((c) => ({
                        ...c,
                        groceries: c.groceries.map((x) => (x.id === g.id ? { ...x, checked: !x.checked } : x)),
                      }))
                    }
                    className="flex items-center gap-2 py-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        g.checked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {g.checked && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`text-xs truncate ${g.checked ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}>
                      {g.name}
                    </span>
                  </button>
                ))}
              </div>
            </CalmCard>
          </div>

          {/* 6. INTEGRATED LIFECARE CONDITION SUMMARY BRIDGE */}
          <CalmCard className="bg-gradient-to-br from-teal-50/90 via-white to-sky-50/70 dark:from-teal-950/35 dark:via-slate-900 dark:to-sky-950/25 border-teal-200/80 dark:border-teal-800/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4" />
                  Personal Condition · LifeCare Summary
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-800 dark:text-slate-100 tabular-nums">
                  <span><strong>{lcStats.count}</strong> caths today</span>
                  <span>·</span>
                  <span><strong>{lcStats.totalMl} ml</strong> output</span>
                  <span>·</span>
                  <span><strong>{lcStats.drinks.totalMl} ml</strong> water</span>
                  <span>·</span>
                  <span><strong>{lcStats.leaks.length}</strong> leaks</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenEntry('urine')}
                  className="px-4 py-2 rounded-full bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  + Log Cath
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('lifecare')}
                  className="px-4 py-2 rounded-full bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 text-xs font-semibold cursor-pointer"
                >
                  Open full diary →
                </button>
              </div>
            </div>
          </CalmCard>

          {/* Medical Disclaimer Notice */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/60 px-4 py-2.5 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This Health &amp; Body Diary records and organises personal information only. It does not diagnose medical
              conditions or replace advice from a qualified doctor.
            </p>
          </div>

          {/* 7. MEDICATIONS & THERAPY / PREVENTION REMINDERS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <CalmCard className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    <Pill className="w-4 h-4 text-emerald-600" /> Medications
                  </h2>
                  <p className="text-xs text-slate-500">Dosage, food timing, taken/skipped/missed status, and refill dates.</p>
                </div>
              </div>

              <form onSubmit={addMedication} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input required value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medicine name" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <input value={medDose} onChange={(e) => setMedDose(e.target.value)} placeholder="Dosage" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <input type="time" value={medTime} onChange={(e) => setMedTime(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <select value={medTiming} onChange={(e) => setMedTiming(e.target.value as 'before' | 'after' | 'with' | 'anytime')} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                  <option value="before">Before food</option>
                  <option value="after">After food</option>
                  <option value="with">With food</option>
                  <option value="anytime">Anytime</option>
                </select>
                <input type="date" value={medRefill} onChange={(e) => setMedRefill(e.target.value)} className="col-span-2 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" title="Refill date" />
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Add Med</button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {medications.map((m) => (
                  <div key={m.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{m.name} · <span className="text-xs font-normal text-slate-500">{m.dosage}</span></div>
                      <div className="text-[11px] text-slate-500">{m.reminderTime} · {m.foodTiming} food{m.refillDate ? ` · Refill ${m.refillDate}` : ''}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      {(['taken', 'skipped', 'missed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onUpdateCalm((c) => ({
                              ...c,
                              medications: (c.medications || []).map((x) => (x.id === m.id ? { ...x, status: st } : x)),
                            }))
                          }
                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold capitalize cursor-pointer ${
                            m.status === st
                              ? st === 'taken'
                                ? 'bg-emerald-600 text-white'
                                : st === 'skipped'
                                ? 'bg-amber-500 text-white'
                                : 'bg-rose-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CalmCard>

            <CalmCard className="space-y-4">
              <div>
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                  Therapy &amp; Prevention
                </h2>
                <p className="text-xs text-slate-500">Physiotherapy, stretching, skin checks, pressure-sore &amp; posture reminders.</p>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {therapies.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() =>
                      onUpdateCalm((c) => ({
                        ...c,
                        therapyReminders: (c.therapyReminders || []).map((x) =>
                          x.id === th.id ? { ...x, doneToday: !x.doneToday } : x
                        ),
                      }))
                    }
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          th.doneToday ? 'bg-teal-600 border-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {th.doneToday && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className={`text-sm truncate ${th.doneToday ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>{th.title}</div>
                        <div className="text-[11px] text-slate-400 capitalize">{th.kind} · {th.time} · {th.frequency}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </CalmCard>
          </div>

          {/* 8. VITALS & SYMPTOMS LOGGER */}
          <CalmCard className="space-y-4">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-rose-500" /> Vitals &amp; Symptom Patterns
              </h2>
              <p className="text-xs text-slate-500">Blood pressure, temperature, sleep quality, energy, pain, acidity/burning, headache, and constipation.</p>
            </div>
            <form onSubmit={logVital} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <input type="number" value={vitalSys} onChange={(e) => setVitalSys(e.target.value)} placeholder="BP Sys (120)" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <input type="number" value={vitalDia} onChange={(e) => setVitalDia(e.target.value)} placeholder="BP Dia (80)" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <input type="number" step="0.1" value={vitalTemp} onChange={(e) => setVitalTemp(e.target.value)} placeholder="Temp °C" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <input type="number" min={0} max={10} value={vitalPain} onChange={(e) => setVitalPain(e.target.value)} placeholder="Pain 0-10" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <select value={vitalSleepQ} onChange={(e) => setVitalSleepQ(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Sleep {n}/5</option>)}
              </select>
              <select value={vitalEnergy} onChange={(e) => setVitalEnergy(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Energy {n}/5</option>)}
              </select>
              <div className="col-span-2 sm:col-span-3 lg:col-span-4 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={vitalAcidity} onChange={(e) => setVitalAcidity(e.target.checked)} /> Acidity/burning</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={vitalHeadache} onChange={(e) => setVitalHeadache(e.target.checked)} /> Headache</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={vitalConstipation} onChange={(e) => setVitalConstipation(e.target.checked)} /> Constipation</label>
                <input value={vitalNote} onChange={(e) => setVitalNote(e.target.value)} placeholder="Optional note..." className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              </div>
              <button type="submit" className="col-span-2 sm:col-span-3 lg:col-span-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer">
                Save Vitals Entry
              </button>
            </form>
            {vitals.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                {vitals.slice(0, 4).map((v) => (
                  <div key={v.id} className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>{v.date} {v.time}</strong> · BP {v.bpSystolic || '—'}/{v.bpDiastolic || '—'} · Temp {v.temperatureC || '—'}°C · Pain {v.painLevel ?? 0}/10 · Sleep {v.sleepQuality || '—'}/5 · Energy {v.energyLevel || '—'}/5
                    </span>
                    <span className="text-[11px] text-rose-600 dark:text-rose-400">
                      {[v.acidityBurning && 'Acidity', v.headache && 'Headache', v.constipation && 'Constipation'].filter(Boolean).join(', ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CalmCard>

          {/* 9. MEDICAL RECORDS DIRECTORY & EMERGENCY PROFILE + PDF EXPORT */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <CalmCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                  Medical Records Directory
                </h2>
                <button
                  type="button"
                  onClick={exportMedicalPdf}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" /> Export PDF
                </button>
              </div>
              <form onSubmit={addDirectoryItem} className="grid grid-cols-2 gap-2">
                <select value={dirKind} onChange={(e) => setDirKind(e.target.value as MedicalDirectoryItem['kind'])} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                  <option value="doctor">Doctor</option>
                  <option value="hospital">Hospital</option>
                  <option value="report">Report</option>
                  <option value="prescription">Prescription</option>
                  <option value="test">Test Result</option>
                  <option value="surgery">Surgery Info</option>
                </select>
                <input required value={dirTitle} onChange={(e) => setDirTitle(e.target.value)} placeholder="Name / Title" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <input value={dirSub} onChange={(e) => setDirSub(e.target.value)} placeholder="Specialty / Summary" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <div className="flex gap-2">
                  <input value={dirPhone} onChange={(e) => setDirPhone(e.target.value)} placeholder="Phone (optional)" className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  <button type="submit" className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Add</button>
                </div>
              </form>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {directory.map((d) => (
                  <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="uppercase text-[10px] font-bold text-blue-600 dark:text-blue-400 mr-1.5">{d.kind}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{d.title}</span>
                      <p className="text-[11px] text-slate-500">{d.subtitle}{d.phone ? ` · ${d.phone}` : ''}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateCalm((c) => ({ ...c, medicalDirectory: (c.medicalDirectory || []).filter((x) => x.id !== d.id) }))}
                      className="text-slate-300 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </CalmCard>

            <CalmCard className="space-y-3">
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                Emergency Medical Profile
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <input value={emergency.fullName} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, fullName: e.target.value } }))} placeholder="Full Name" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.bloodGroup} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, bloodGroup: e.target.value } }))} placeholder="Blood Group" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.allergies} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, allergies: e.target.value } }))} placeholder="Allergies" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.conditions} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, conditions: e.target.value } }))} placeholder="Key conditions" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.doctorName} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, doctorName: e.target.value } }))} placeholder="Primary Doctor" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.doctorPhone} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, doctorPhone: e.target.value } }))} placeholder="Doctor Phone" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={emergency.hospitalName} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, hospitalName: e.target.value } }))} placeholder="Preferred Hospital" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <textarea rows={2} value={emergency.notes} onChange={(e) => onUpdateCalm((c) => ({ ...c, emergencyProfile: { ...emergency, notes: e.target.value } }))} placeholder="Emergency instructions / travel notes" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
            </CalmCard>
          </div>
        </motion.div>
      ) : (
        /* ================================================================== */
        /* TAB 2: MY CONDITION (100% OF EXISTING LIFECARE HEALTH SECTION!)    */
        /* ================================================================== */
        <motion.div
          key="health-lifecare"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          {/* Quick Log Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {([
              { k: 'urine', label: '+ Cath / Urine', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800' },
              { k: 'water', label: '+ Fluid', cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-800' },
              { k: 'leak', label: '+ Leak', cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800' },
              { k: 'bowel', label: '+ Bowel', cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-800' },
              { k: 'dose', label: '+ Medicine', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800' },
              { k: 'checkin', label: '+ Check-in', cls: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-200 dark:border-orange-800' },
              { k: 'sediment', label: '+ Sediment', cls: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700' },
            ] as const).map((chip) => (
              <button
                key={chip.k}
                type="button"
                onClick={() => onOpenEntry(chip.k as EntryKind)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${chip.cls}`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Render full original LifeCare view */}
          <div className="rounded-3xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 sm:p-5">
            {lifeCareContent}
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
