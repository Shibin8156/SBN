import type {
  CalmLifeState,
  CalmReceipt,
  CalmTabKey,
  HealthVitalEntry,
  HomeIdeaItem,
  VaultNote,
} from './calmLifeTypes';
import type { LifeCareStore } from './types';
import { getNextRoutineSuggestion } from './calmTools';
import type {
  ScoobyActionReceipt,
  ScoobyConfirmation,
  ScoobyLangPref,
  ScoobyResolvedLang,
} from './scoobyEngine';

export type ScoobyVoiceTone = 'warm' | 'calm' | 'upbeat' | 'empathetic' | 'briefing';

export interface ScoobyBrainAction {
  type:
    | 'water'
    | 'urine'
    | 'leak'
    | 'bowel'
    | 'medication_taken'
    | 'vital'
    | 'expense'
    | 'vehicle_expense'
    | 'add_bill'
    | 'pay_bill'
    | 'task'
    | 'complete_task'
    | 'toggle_habit'
    | 'set_mood'
    | 'add_steps'
    | 'event'
    | 'complete_event'
    | 'complete_routine'
    | 'watchlist'
    | 'book_progress'
    | 'home_idea'
    | 'water_plant'
    | 'family_contacted'
    | 'journal'
    | 'note'
    | 'scratchpad'
    | 'navigate'
    | 'undo'
    | 'confirm';
  title?: string;
  category?: string;
  amount?: number;
  dueDay?: number;
  ml?: number;
  glasses?: number;
  steps?: number;
  moodLevel?: number;
  pagesRead?: number;
  currentPage?: number;
  date?: string;
  time?: string;
  level?: 'Few drops' | 'Moderate' | 'Heavy';
  medName?: string;
  bpSystolic?: number;
  bpDiastolic?: number;
  temperatureC?: number;
  painLevel?: number;
  headache?: boolean;
  acidityBurning?: boolean;
  kind?: string;
  tab?: CalmTabKey;
  healthSubMode?: 'wellness' | 'lifecare';
  confirmLabel?: string;
  confirmReason?: string;
}

export interface ScoobyBrainResponse {
  lang: ScoobyResolvedLang;
  spokenText: string;
  displayText: string;
  voiceTone?: ScoobyVoiceTone;
  followUp?: string;
  highlights?: string[];
  actions: ScoobyBrainAction[];
}

export interface ScoobyHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ScoobyAppliedBundle {
  lang: ScoobyResolvedLang;
  spokenText: string;
  displayText: string;
  voiceTone: ScoobyVoiceTone;
  followUp?: string;
  highlights?: string[];
  receipts: ScoobyActionReceipt[];
  confirmation?: ScoobyConfirmation;
  navigateTo?: CalmTabKey;
  healthSubMode?: 'wellness' | 'lifecare';
  isUndo: boolean;
  hasMutation: boolean;
  calmPatch?: (prev: CalmLifeState) => CalmLifeState;
  lifecarePatch?: (prev: LifeCareStore) => LifeCareStore;
}

const VALID_EXPENSE_CATS = new Set<CalmReceipt['category']>([
  'Food',
  'Transport',
  'Vehicle',
  'Health',
  'Home',
  'Fun',
  'Online',
  'Donations',
  'Savings',
  'Emergency',
  'Shopping',
]);

const VALID_TASK_CATS = new Set(['Work', 'Life', 'Family', 'Health', 'Money', 'Home'] as const);
type TaskCat = 'Work' | 'Life' | 'Family' | 'Health' | 'Money' | 'Home';

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowWhen(todayIso: string, nowHm: string): string {
  return `${todayIso}T${nowHm}`;
}

function normalizeIsoDate(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  return /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() : fallback;
}

function normalizeHm(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  return /^\d{2}:\d{2}$/.test(raw.trim()) ? raw.trim() : fallback;
}

const MOOD_LABELS: Record<number, string> = { 1: 'Rough', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };
const BILL_COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4'];

/** Builds a rich live snapshot across every section so SCOOBY thinks and acts like Jarvis. */
export function buildScoobyContextSummary(
  calm: CalmLifeState,
  lifecare: LifeCareStore,
  todayIso: string,
  nowHm: string
): string {
  const firstName = (calm.profileName || 'Friend').trim().split(/\s+/)[0];
  const pendingTasks = (calm.tasks || []).filter((t) => !t.done);
  const topPending = pendingTasks.filter((t) => t.topThree).slice(0, 3);
  const pendingMeds = (calm.medications || []).filter((m) => m.status === 'pending').slice(0, 5);
  const unpaidBills = (calm.bills || []).filter((b) => !b.paid);
  const unpaidTotal = unpaidBills.reduce((s, b) => s + (b.amount || 0), 0);
  const spentToday = (calm.receipts || [])
    .filter((r) => !r.date || r.date === todayIso)
    .reduce((s, r) => s + (r.amount || 0), 0);
  const leftToday = Math.max(0, (calm.dailyBudget || 0) - spentToday);
  const todayUrine = (lifecare.data.me.urine || []).filter((u) => (u.when || '').startsWith(todayIso));
  const lastBowel = [...(lifecare.data.me.bowel || [])].sort((a, b) =>
    (b.when || '').localeCompare(a.when || '')
  )[0];
  const [hStr, mStr] = nowHm.split(':');
  const nowMin = (parseInt(hStr, 10) || 0) * 60 + (parseInt(mStr, 10) || 0);
  const nextRoutine = getNextRoutineSuggestion(calm.routineItems || [], nowMin);
  const pendingRoutines = (calm.routineItems || [])
    .filter((r) => r.status === 'pending' || r.status === 'postponed')
    .slice(0, 4);
  const todayEvents = (calm.events || []).filter((e) => e.date >= todayIso && !e.done).slice(0, 5);
  const habitsPending = (calm.habits || []).filter((h) => !h.weekDone[6]);
  const habitsDone = (calm.habits || []).filter((h) => h.weekDone[6]);
  const currentBook = (calm.books || []).find((b) => b.status === 'reading') || (calm.books || [])[0];
  const unwatched = (calm.watchlist || []).filter((w) => !w.watched).slice(0, 4);
  const plantsDue = (calm.plants || []).filter((p) => p.daysUntilWater <= 1);
  const familyDue = (calm.contacts || []).filter((c) => c.daysSince >= 5);
  const firstVeh = (calm.vehicles || [])[0];
  const latestVital = (calm.medicalVitals || [])[0];
  const activeGoals = (calm.goals || []).slice(0, 3);
  const docs = calm.documents || [];

  return [
    `Name: ${firstName}`,
    `Today: ${todayIso} ${nowHm}`,
    `Mood: ${MOOD_LABELS[calm.todayMood || 3] || 'Okay'} (${calm.todayMood || 3}/5)`,
    `Focus: ${calm.focusSessionsToday}/${calm.focusGoalToday} sessions (${calm.focusMinutesToday}m)`,
    `Water: ${calm.waterGlasses}/${calm.waterGoalGlasses} glasses`,
    `Steps: ${calm.stepsToday}/${calm.stepsGoal}`,
    `Catheterisations today: ${todayUrine.length}${todayUrine[0] ? ` (latest ${todayUrine[0].ml}ml at ${todayUrine[0].when.split('T')[1] || ''})` : ''}`,
    `Last bowel record: ${lastBowel ? lastBowel.when.replace('T', ' ') : 'none recorded yet'}`,
    `Latest vital: ${latestVital ? `${latestVital.date} ${latestVital.time}${latestVital.bpSystolic ? ` BP ${latestVital.bpSystolic}/${latestVital.bpDiastolic}` : ''}${latestVital.painLevel !== undefined ? ` pain ${latestVital.painLevel}/10` : ''}${latestVital.headache ? ' headache' : ''}` : 'none'}`,
    `Pending meds: ${pendingMeds.length ? pendingMeds.map((m) => `${m.name} (${m.reminderTime})`).join(', ') : 'none'}`,
    `Next routine: ${nextRoutine ? `${nextRoutine.title} at ${nextRoutine.time}` : 'all done for today'}`,
    `Pending routines: ${pendingRoutines.map((r) => `${r.title} (${r.time})`).join('; ') || 'none'}`,
    `Top 3 pending tasks: ${topPending.map((t) => t.title).join('; ') || 'all done'}`,
    `All pending tasks (${pendingTasks.length}): ${pendingTasks.slice(0, 8).map((t) => t.title).join('; ') || 'none'}`,
    `Habits done today (${habitsDone.length}/${(calm.habits || []).length}): ${habitsDone.map((h) => h.name).join(', ') || 'none'}; remaining: ${habitsPending.map((h) => h.name).join(', ') || 'none'}`,
    `Upcoming events: ${todayEvents.map((e) => `${e.title} (${e.date}${e.time ? ' ' + e.time : ''})`).join('; ') || 'none'}`,
    `Money today: spent ${spentToday} / budget ${calm.dailyBudget} (${leftToday} left)`,
    `Unpaid bills (${unpaidBills.length}, total ${unpaidTotal}): ${unpaidBills.map((b) => `${b.title} $${b.amount}`).join(', ') || 'all paid'}`,
    `Current book: ${currentBook ? `${currentBook.title} (page ${currentBook.currentPage}/${currentBook.pages})` : 'none'}`,
    `Watchlist unwatched: ${unwatched.map((w) => w.title).join(', ') || 'empty'}`,
    `Plants needing water: ${plantsDue.map((p) => p.name).join(', ') || 'all fine'}`,
    `Family check-ins overdue: ${familyDue.map((c) => `${c.name} (${c.daysSince}d)`).join(', ') || 'none'}`,
    `Active goals: ${activeGoals.map((g) => g.title).join('; ') || 'none'}`,
    `Primary vehicle: ${firstVeh ? firstVeh.name : 'Family Car'}`,
    `Docs saved: ${docs.length}${docs.length ? ` (${docs.slice(0, 4).map((d) => d.title).join(', ')})` : ''} · Vault notes: ${(calm.notesVault || []).length}`,
  ].join('\n');
}

function fuzzyMatch<T>(items: T[], query: string | undefined, getLabel: (item: T) => string): T | undefined {
  const q = (query || '').trim().toLowerCase();
  if (!q) return undefined;
  return (
    items.find((it) => getLabel(it).toLowerCase() === q) ||
    items.find((it) => getLabel(it).toLowerCase().includes(q)) ||
    items.find((it) => q.includes(getLabel(it).toLowerCase()))
  );
}

/** Purely compiles structured actions from SCOOBY's AI brain into safe, undoable store patches and receipts. */
export function applyScoobyStructuredActions(
  resp: ScoobyBrainResponse,
  calm: CalmLifeState,
  lifecare: LifeCareStore,
  todayIso: string,
  nowHm: string
): ScoobyAppliedBundle {
  const actions = Array.isArray(resp.actions) ? resp.actions.slice(0, 6) : [];
  const lang: ScoobyResolvedLang = resp.lang === 'ml' ? 'ml' : 'en';
  const voiceTone: ScoobyVoiceTone =
    resp.voiceTone && ['warm', 'calm', 'upbeat', 'empathetic', 'briefing'].includes(resp.voiceTone)
      ? resp.voiceTone
      : 'warm';
  const receipts: ScoobyActionReceipt[] = [];
  const calmFns: Array<(p: CalmLifeState) => CalmLifeState> = [];
  const lcFns: Array<(p: LifeCareStore) => LifeCareStore> = [];

  let navigateTo: CalmTabKey | undefined;
  let healthSubMode: 'wellness' | 'lifecare' | undefined;
  let confirmation: ScoobyConfirmation | undefined;
  let isUndo = false;

  const created = new Date().toISOString();
  const when = nowWhen(todayIso, nowHm);

  for (const act of actions) {
    if (!act || !act.type) continue;

    if (act.type === 'undo') {
      isUndo = true;
      break;
    }

    if (act.type === 'confirm') {
      confirmation = {
        id: uid('conf'),
        actionLabel: act.confirmLabel || (lang === 'ml' ? 'ഈ മാറ്റം സ്ഥിരീകരിക്കുക' : 'Confirm action'),
        actionLabelMl: act.confirmLabel || 'ഈ മാറ്റം സ്ഥിരീകരിക്കുക',
        reason:
          act.confirmReason ||
          (lang === 'ml'
            ? 'തുടരുന്നതിന് മുമ്പ് ദയവായി ഉറപ്പുവരുത്തുക.'
            : 'Please confirm before making this sensitive change.'),
        reasonMl: act.confirmReason || 'തുടരുന്നതിന് മുമ്പ് ദയവായി ഉറപ്പുവരുത്തുക.',
      };
      break;
    }

    if (act.type === 'navigate' && act.tab) {
      navigateTo = act.tab;
      healthSubMode = act.healthSubMode;
      receipts.push({
        id: uid('rcp'),
        kind: 'navigate',
        areaLabel: act.tab.charAt(0).toUpperCase() + act.tab.slice(1),
        areaLabelMl: act.tab,
        summary: `Opened ${act.tab}`,
        summaryMl: `${act.tab} തുറന്നു`,
        navigateTo: act.tab,
        healthSubMode: act.healthSubMode,
        canUndo: false,
      });
      continue;
    }

    if (act.type === 'water') {
      const ml =
        typeof act.ml === 'number' && act.ml >= 50 && act.ml <= 4000
          ? Math.round(act.ml)
          : Math.max(1, Math.round(act.glasses || 1)) * 250;
      const glasses = Math.max(1, Math.round(act.glasses || ml / 250));
      calmFns.push((prev) => {
        const nextGlasses = prev.waterGlasses + glasses;
        return {
          ...prev,
          waterGlasses: nextGlasses,
          lastWaterTime: nowHm,
          habits: prev.habits.map((h) => {
            if (h.icon !== 'water') return h;
            const w = [...h.weekDone];
            if (nextGlasses >= prev.waterGoalGlasses) w[6] = true;
            return { ...h, weekDone: w };
          }),
        };
      });
      lcFns.push((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            water: [
              { id: uid('water'), created, when, ml, kind: 'Water', note: 'Logged via SCOOBY voice' },
              ...prev.data.me.water,
            ],
          },
        },
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'water',
        areaLabel: 'Health & LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `+${glasses} ${glasses === 1 ? 'glass' : 'glasses'} (${ml} ml)`,
        summaryMl: `+${glasses} ഗ്ലാസ് (${ml} ml)`,
        navigateTo: 'health',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'urine') {
      const vol = typeof act.ml === 'number' && act.ml >= 20 && act.ml <= 2000 ? Math.round(act.ml) : 300;
      lcFns.push((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            urine: [
              {
                id: uid('urine'),
                created,
                when,
                ml: vol,
                cls: 'extra',
                slot: null,
                color: 'Pale Yellow',
                note: 'Logged via SCOOBY voice',
              },
              ...prev.data.me.urine,
            ],
          },
        },
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'urine',
        areaLabel: 'Health · LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Catheterisation · ${vol} ml`,
        summaryMl: `കത്തീറ്ററൈസേഷൻ · ${vol} ml`,
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'leak') {
      const level = act.level || 'Few drops';
      lcFns.push((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            leak: [
              { id: uid('leak'), created, when, level, note: 'Logged via SCOOBY voice' },
              ...prev.data.me.leak,
            ],
          },
        },
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'leak',
        areaLabel: 'Health · LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Leak · ${level}`,
        summaryMl: `ലീക്ക് · ${level}`,
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'bowel') {
      lcFns.push((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            bowel: [
              { id: uid('bowel'), created, when, type: 'Formed', note: 'Logged via SCOOBY voice' },
              ...prev.data.me.bowel,
            ],
          },
        },
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'bowel',
        areaLabel: 'Health · LifeCare',
        areaLabelMl: 'ഹെൽത്ത് · ലൈഫ് കെയർ',
        summary: `Bowel movement logged`,
        summaryMl: 'മലവിസർജനം രേഖപ്പെടുത്തി',
        navigateTo: 'health',
        healthSubMode: 'lifecare',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'medication_taken') {
      const meds = calm.medications || [];
      const wanted = (act.medName || act.title || '').toLowerCase();
      const matched =
        (wanted ? meds.find((m) => m.name.toLowerCase().includes(wanted)) : undefined) ||
        meds.find((m) => m.status === 'pending') ||
        meds[0];
      const medName = matched?.name || act.medName || act.title || 'Daily medicine';
      const medDosage = matched?.dosage || '';
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          medications: (prev.medications || []).map((m) =>
            m.id === matched.id ? { ...m, status: 'taken' } : m
          ),
        }));
      }
      lcFns.push((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          me: {
            ...prev.data.me,
            dose: [
              { id: uid('dose'), created, when, name: medName, dose: medDosage, note: 'Logged via SCOOBY voice' },
              ...prev.data.me.dose,
            ],
          },
        },
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'medication_taken',
        areaLabel: 'Health · Meds',
        areaLabelMl: 'ഹെൽത്ത് · മരുന്നുകൾ',
        summary: `Taken · ${medName}`,
        summaryMl: `മരുന്ന് കഴിച്ചു · ${medName}`,
        navigateTo: 'health',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'vital') {
      const entry: HealthVitalEntry = {
        id: uid('vit'),
        date: todayIso,
        time: nowHm,
        bpSystolic: act.bpSystolic,
        bpDiastolic: act.bpDiastolic,
        temperatureC: act.temperatureC,
        painLevel: typeof act.painLevel === 'number' ? Math.max(0, Math.min(10, act.painLevel)) : undefined,
        headache: act.headache || undefined,
        acidityBurning: act.acidityBurning || undefined,
        note: act.title || 'Logged via SCOOBY',
      };
      const bits: string[] = [];
      if (entry.bpSystolic && entry.bpDiastolic) bits.push(`BP ${entry.bpSystolic}/${entry.bpDiastolic}`);
      if (entry.temperatureC) bits.push(`${entry.temperatureC}°C`);
      if (entry.painLevel !== undefined) bits.push(`Pain ${entry.painLevel}/10`);
      if (entry.headache) bits.push('Headache');
      if (entry.acidityBurning) bits.push('Acidity');
      const summary = bits.join(' · ') || act.title || 'Health check-in';
      calmFns.push((prev) => ({
        ...prev,
        medicalVitals: [entry, ...(prev.medicalVitals || [])],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'vital',
        areaLabel: 'Health · Vitals',
        areaLabelMl: 'ഹെൽത്ത് · വൈറ്റൽസ്',
        summary,
        summaryMl: summary,
        navigateTo: 'health',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'expense' && typeof act.amount === 'number' && act.amount > 0) {
      const rawCat = (act.category || act.kind || '').trim();
      const matchedCat = [...VALID_EXPENSE_CATS].find(
        (c) => c.toLowerCase() === rawCat.toLowerCase()
      );
      const category: CalmReceipt['category'] = matchedCat || 'Shopping';
      const title = (act.title || category).trim();
      const item: CalmReceipt = {
        id: uid('exp'),
        title,
        amount: act.amount,
        category,
        date: normalizeIsoDate(act.date, todayIso),
        time: normalizeHm(act.time, nowHm),
      };
      calmFns.push((prev) => ({ ...prev, receipts: [item, ...prev.receipts] }));
      receipts.push({
        id: uid('rcp'),
        kind: 'expense',
        areaLabel: 'Money',
        areaLabelMl: 'മണി',
        summary: `${title} · ${act.amount}`,
        summaryMl: `${title} · ${act.amount}`,
        navigateTo: 'money',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'vehicle_expense' && typeof act.amount === 'number' && act.amount > 0) {
      const isRepair = act.kind === 'repair';
      const vehName = (calm.vehicles || [])[0]?.name || 'Family Car';
      const note = (act.title || (isRepair ? 'Repair' : 'Fuel')).trim();
      calmFns.push((prev) => {
        const existing = prev.vehicles || [];
        const exp = {
          id: uid('vexp'),
          date: normalizeIsoDate(act.date, todayIso),
          kind: (isRepair ? 'repair' : 'fuel') as 'fuel' | 'repair',
          amount: act.amount!,
          note,
        };
        if (existing.length === 0) {
          return {
            ...prev,
            vehicles: [{ id: uid('veh'), name: vehName, registration: '', expenses: [exp] }],
          };
        }
        return {
          ...prev,
          vehicles: existing.map((v, i) => (i === 0 ? { ...v, expenses: [exp, ...v.expenses] } : v)),
        };
      });
      receipts.push({
        id: uid('rcp'),
        kind: 'vehicle_expense',
        areaLabel: 'Home & Car',
        areaLabelMl: 'ഹോം ആൻഡ് കാർ',
        summary: `${vehName} ${isRepair ? 'repair' : 'fuel'} · ${act.amount}`,
        summaryMl: `${vehName} ${isRepair ? 'റിപ്പയർ' : 'പെട്രോൾ'} · ${act.amount}`,
        navigateTo: 'home',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'task' && act.title?.trim()) {
      const title = act.title.trim();
      const cat: TaskCat = VALID_TASK_CATS.has(act.category as TaskCat) ? (act.category as TaskCat) : 'Life';
      const dueDate = normalizeIsoDate(act.date, todayIso);
      calmFns.push((prev) => ({
        ...prev,
        tasks: [
          {
            id: uid('task'),
            title,
            category: cat,
            durationLabel: '20m',
            topThree: false,
            done: false,
            dueDate,
          },
          ...prev.tasks,
        ],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'task',
        areaLabel: 'Today · Tasks',
        areaLabelMl: 'ടൂഡേ · ടാസ്ക്സ്',
        summary: title,
        summaryMl: title,
        navigateTo: 'today',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'event' && act.title?.trim()) {
      const title = act.title.trim();
      const date = normalizeIsoDate(act.date, todayIso);
      const time = normalizeHm(act.time, '10:00');
      const cat: 'Health' | 'Family' | 'Life' =
        act.category === 'Health' || act.category === 'Family' ? act.category : 'Life';
      calmFns.push((prev) => ({
        ...prev,
        events: [{ id: uid('ev'), title, date, time, category: cat }, ...prev.events],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'event',
        areaLabel: 'Calendar',
        areaLabelMl: 'കലണ്ടർ',
        summary: `${title} · ${date} ${time}`,
        summaryMl: `${title} · ${date} ${time}`,
        navigateTo: 'calendar',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'watchlist' && act.title?.trim()) {
      const title = act.title.trim();
      const kind: 'Movie' | 'Series' = act.kind === 'Series' ? 'Series' : 'Movie';
      calmFns.push((prev) => ({
        ...prev,
        watchlist: [{ id: uid('wl'), title, kind, watched: false }, ...(prev.watchlist || [])],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'watchlist',
        areaLabel: 'Watchlist',
        areaLabelMl: 'വാച്ച് ലിസ്റ്റ്',
        summary: `${title} (${kind})`,
        summaryMl: `${title} (${kind})`,
        navigateTo: 'reading',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'home_idea' && act.title?.trim()) {
      const item: HomeIdeaItem = {
        id: uid('hi'),
        title: act.title.trim(),
        kind: act.kind === 'purchase' ? 'purchase' : 'idea',
        done: false,
      };
      calmFns.push((prev) => ({ ...prev, homeIdeas: [item, ...(prev.homeIdeas || [])] }));
      receipts.push({
        id: uid('rcp'),
        kind: 'home_idea',
        areaLabel: 'Home & Car',
        areaLabelMl: 'ഹോം ആൻഡ് കാർ',
        summary: item.title,
        summaryMl: item.title,
        navigateTo: 'home',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'journal' && act.title?.trim()) {
      const body = act.title.trim();
      calmFns.push((prev) => ({
        ...prev,
        journalEntries: [
          {
            id: uid('jr'),
            title: lang === 'ml' ? 'വോയ്സ് ജേണൽ' : 'Voice reflection',
            date: todayIso,
            mood: prev.todayMood || 3,
            body,
            tags: ['scooby', 'voice'],
          },
          ...prev.journalEntries,
        ],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'journal',
        areaLabel: 'Journal',
        areaLabelMl: 'ജേണൽ',
        summary: body.slice(0, 60),
        summaryMl: body.slice(0, 60),
        navigateTo: 'journal',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'note' && act.title?.trim()) {
      const body = act.title.trim();
      const noteItem: VaultNote = {
        id: uid('note'),
        type: 'Voice note',
        title: body.slice(0, 38),
        body,
        tags: ['scooby'],
        pinned: false,
        locked: false,
        createdAt: todayIso,
      };
      calmFns.push((prev) => ({ ...prev, notesVault: [noteItem, ...(prev.notesVault || [])] }));
      receipts.push({
        id: uid('rcp'),
        kind: 'note',
        areaLabel: 'Notes',
        areaLabelMl: 'നോട്ട്സ്',
        summary: body.slice(0, 60),
        summaryMl: body.slice(0, 60),
        navigateTo: 'notes',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'scratchpad' && act.title?.trim()) {
      const line = act.title.trim();
      calmFns.push((prev) => ({
        ...prev,
        scratchpad: prev.scratchpad ? `${prev.scratchpad.trimEnd()}\n• ${line}` : `• ${line}`,
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'note',
        areaLabel: 'Scratchpad',
        areaLabelMl: 'സ്ക്രാച്ച്പാഡ്',
        summary: line.slice(0, 60),
        summaryMl: line.slice(0, 60),
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'complete_task' && act.title?.trim()) {
      const matched = fuzzyMatch(
        calm.tasks.filter((t) => !t.done),
        act.title,
        (t) => t.title
      ) || fuzzyMatch(calm.tasks, act.title, (t) => t.title);
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === matched.id ? { ...t, done: true } : t)),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'task',
          areaLabel: 'Today · Done',
          areaLabelMl: 'ടൂഡേ · പൂർത്തിയായി',
          summary: `Completed · ${matched.title}`,
          summaryMl: `പൂർത്തിയായി · ${matched.title}`,
          navigateTo: 'today',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'toggle_habit' && act.title?.trim()) {
      const q = act.title.trim().toLowerCase();
      const matched =
        calm.habits.find((h) => h.icon === q || h.name.toLowerCase() === q) ||
        calm.habits.find((h) => h.name.toLowerCase().includes(q) || q.includes(h.icon));
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          habits: prev.habits.map((h) => {
            if (h.id !== matched.id) return h;
            const next = [...h.weekDone];
            const wasDone = next[6];
            next[6] = true;
            return { ...h, weekDone: next, streak: wasDone ? h.streak : h.streak + 1 };
          }),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'task',
          areaLabel: 'Today · Habit',
          areaLabelMl: 'ടൂഡേ · ശീലം',
          summary: `Ticked · ${matched.name}`,
          summaryMl: `ചെയ്തു · ${matched.name}`,
          navigateTo: 'today',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'set_mood' && typeof act.moodLevel === 'number') {
      const level = Math.max(1, Math.min(5, Math.round(act.moodLevel))) as 1 | 2 | 3 | 4 | 5;
      calmFns.push((prev) => {
        const nextWeek = [...prev.weekMoods];
        nextWeek[6] = level;
        return { ...prev, todayMood: level, weekMoods: nextWeek };
      });
      receipts.push({
        id: uid('rcp'),
        kind: 'journal',
        areaLabel: 'Today · Mood',
        areaLabelMl: 'ടൂഡേ · മൂഡ്',
        summary: `Mood set to ${MOOD_LABELS[level]}`,
        summaryMl: `മൂഡ്: ${MOOD_LABELS[level]}`,
        navigateTo: 'today',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'add_steps' && typeof act.steps === 'number' && act.steps > 0) {
      const delta = Math.round(act.steps);
      calmFns.push((prev) => {
        const nextSteps = prev.stepsToday + delta;
        const nextWeek = [...prev.weekSteps];
        nextWeek[6] = nextSteps;
        return { ...prev, stepsToday: nextSteps, weekSteps: nextWeek };
      });
      receipts.push({
        id: uid('rcp'),
        kind: 'vital',
        areaLabel: 'Health · Steps',
        areaLabelMl: 'ഹെൽത്ത് · സ്റ്റെപ്സ്',
        summary: `+${delta.toLocaleString('en-US')} steps`,
        summaryMl: `+${delta.toLocaleString('en-US')} സ്റ്റെപ്സ്`,
        navigateTo: 'health',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'pay_bill') {
      const unpaid = calm.bills.filter((b) => !b.paid);
      const matched = act.title
        ? fuzzyMatch(unpaid, act.title, (b) => b.title)
        : unpaid.length === 1
          ? unpaid[0]
          : undefined;
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          bills: prev.bills.map((b) => (b.id === matched.id ? { ...b, paid: true } : b)),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'expense',
          areaLabel: 'Money · Bill paid',
          areaLabelMl: 'മണി · ബിൽ അടച്ചു',
          summary: `${matched.title} · $${matched.amount} marked paid`,
          summaryMl: `${matched.title} · $${matched.amount} അടച്ചു`,
          navigateTo: 'money',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'add_bill' && act.title?.trim() && typeof act.amount === 'number' && act.amount > 0) {
      const title = act.title.trim();
      const dueDay =
        typeof act.dueDay === 'number' && act.dueDay >= 1 && act.dueDay <= 31
          ? Math.round(act.dueDay)
          : new Date().getDate();
      const color = BILL_COLORS[calm.bills.length % BILL_COLORS.length];
      calmFns.push((prev) => ({
        ...prev,
        bills: [
          {
            id: uid('bill'),
            title,
            amount: act.amount!,
            dueDay,
            category: act.category || 'Utilities',
            paid: false,
            color,
          },
          ...prev.bills,
        ],
      }));
      receipts.push({
        id: uid('rcp'),
        kind: 'expense',
        areaLabel: 'Money · Bill',
        areaLabelMl: 'മണി · ബിൽ',
        summary: `${title} · $${act.amount} (due day ${dueDay})`,
        summaryMl: `${title} · $${act.amount}`,
        navigateTo: 'money',
        canUndo: true,
      });
      continue;
    }

    if (act.type === 'complete_event' && act.title?.trim()) {
      const matched = fuzzyMatch(
        calm.events.filter((e) => !e.done),
        act.title,
        (e) => e.title
      );
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          events: prev.events.map((e) => (e.id === matched.id ? { ...e, done: true } : e)),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'event',
          areaLabel: 'Calendar · Done',
          areaLabelMl: 'കലണ്ടർ · പൂർത്തിയായി',
          summary: `Completed · ${matched.title}`,
          summaryMl: `പൂർത്തിയായി · ${matched.title}`,
          navigateTo: 'calendar',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'complete_routine' && act.title?.trim()) {
      const pending = (calm.routineItems || []).filter((r) => r.status !== 'completed');
      const matched = fuzzyMatch(pending, act.title, (r) => r.title);
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          routineItems: (prev.routineItems || []).map((r) =>
            r.id === matched.id ? { ...r, status: 'completed' } : r
          ),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'task',
          areaLabel: 'Plans · Routine',
          areaLabelMl: 'പ്ലാൻസ് · ദിനചര്യ',
          summary: `Done · ${matched.title}`,
          summaryMl: `പൂർത്തിയായി · ${matched.title}`,
          navigateTo: 'plans',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'book_progress') {
      const books = calm.books || [];
      const matched =
        (act.title ? fuzzyMatch(books, act.title, (b) => b.title) : undefined) ||
        books.find((b) => b.status === 'reading') ||
        books[0];
      if (matched) {
        const nextPage =
          typeof act.currentPage === 'number' && act.currentPage >= 0
            ? Math.min(matched.pages, Math.round(act.currentPage))
            : Math.min(matched.pages, matched.currentPage + Math.max(1, Math.round(act.pagesRead || 10)));
        const delta = Math.max(0, nextPage - matched.currentPage);
        calmFns.push((prev) => {
          const nextPages14 = [...prev.pagesLast14];
          if (nextPages14.length > 0) nextPages14[nextPages14.length - 1] += delta;
          return {
            ...prev,
            pagesLast14: nextPages14,
            books: prev.books.map((b) =>
              b.id === matched.id
                ? { ...b, currentPage: nextPage, status: nextPage >= b.pages ? 'read' : 'reading' }
                : b
            ),
          };
        });
        receipts.push({
          id: uid('rcp'),
          kind: 'watchlist',
          areaLabel: 'Reading',
          areaLabelMl: 'റീഡിങ്',
          summary: `${matched.title} · p.${nextPage}/${matched.pages}`,
          summaryMl: `${matched.title} · പേജ് ${nextPage}/${matched.pages}`,
          navigateTo: 'reading',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'water_plant' && act.title?.trim()) {
      const matched = fuzzyMatch(calm.plants || [], act.title, (p) => p.name);
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          plants: prev.plants.map((p) =>
            p.id === matched.id ? { ...p, daysUntilWater: p.intervalDays } : p
          ),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'home_idea',
          areaLabel: 'Family · Plants',
          areaLabelMl: 'ഫാമിലി · ചെടികൾ',
          summary: `Watered ${matched.name}`,
          summaryMl: `${matched.name} നനച്ചു`,
          navigateTo: 'family',
          canUndo: true,
        });
      }
      continue;
    }

    if (act.type === 'family_contacted' && act.title?.trim()) {
      const matched = fuzzyMatch(calm.contacts || [], act.title, (c) => c.name);
      if (matched) {
        calmFns.push((prev) => ({
          ...prev,
          contacts: prev.contacts.map((c) =>
            c.id === matched.id ? { ...c, daysSince: 0 } : c
          ),
        }));
        receipts.push({
          id: uid('rcp'),
          kind: 'home_idea',
          areaLabel: 'Family · Check-in',
          areaLabelMl: 'ഫാമിലി',
          summary: `Spoke with ${matched.name}`,
          summaryMl: `${matched.name} നെ വിളിച്ചു`,
          navigateTo: 'family',
          canUndo: true,
        });
      }
    }
  }

  return {
    lang,
    spokenText: (resp.spokenText || resp.displayText || '').trim(),
    displayText: (resp.displayText || resp.spokenText || '').trim(),
    voiceTone,
    followUp: typeof resp.followUp === 'string' && resp.followUp.trim() ? resp.followUp.trim() : undefined,
    highlights: Array.isArray(resp.highlights) && resp.highlights.length > 0 ? resp.highlights : undefined,
    receipts,
    confirmation,
    navigateTo,
    healthSubMode,
    isUndo,
    hasMutation: calmFns.length > 0 || lcFns.length > 0,
    calmPatch: calmFns.length
      ? (prev) => calmFns.reduce((acc, fn) => fn(acc), prev)
      : undefined,
    lifecarePatch: lcFns.length
      ? (prev) => lcFns.reduce((acc, fn) => fn(acc), prev)
      : undefined,
  };
}

/** Calls SCOOBY's server-side human conversation brain; returns null on failure so caller can fall back gracefully. */
export async function fetchScoobyBrain(params: {
  utterance: string;
  langPref: ScoobyLangPref;
  history: ScoobyHistoryTurn[];
  context: string;
  signal?: AbortSignal;
}): Promise<ScoobyBrainResponse | null> {
  try {
    const res = await fetch('/api/scooby/brain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        utterance: params.utterance,
        langPref: params.langPref,
        history: params.history,
        context: params.context,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ScoobyBrainResponse>;
    if (!data || typeof data.spokenText !== 'string' || !data.spokenText.trim()) return null;
    return {
      lang: data.lang === 'ml' ? 'ml' : 'en',
      spokenText: data.spokenText.trim(),
      displayText: typeof data.displayText === 'string' && data.displayText.trim() ? data.displayText.trim() : data.spokenText.trim(),
      voiceTone: data.voiceTone && ['warm', 'calm', 'upbeat', 'empathetic', 'briefing'].includes(data.voiceTone)
        ? data.voiceTone
        : 'warm',
      followUp: typeof data.followUp === 'string' && data.followUp.trim() ? data.followUp.trim() : undefined,
      highlights: Array.isArray(data.highlights) ? data.highlights : undefined,
      actions: Array.isArray(data.actions) ? data.actions : [],
    };
  } catch {
    return null;
  }
}
