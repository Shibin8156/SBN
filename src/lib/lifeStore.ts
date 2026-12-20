import type { LifeHubStore } from './lifeTypes';
import type { LifeCareStore } from './types';
import { emptyStore, normalizeStore, uid } from './store';
import { addDays, nowInKolkata } from './calculations';
import { buildSampleMonthStore } from './sampleData';

export const LIFEHUB_STORAGE_KEY = 'lifehub_v1';

export function emptyLifeHub(): LifeHubStore {
  return {
    palette: 'teal',
    finance: {
      currency: 'INR',
      accounts: [],
      transactions: [],
      budgets: [],
      goals: [],
      bills: [],
      recurring: [],
    },
    family: {
      members: [],
      vitals: [],
      vaccines: [],
      medications: [],
      records: [],
    },
    planner: {
      tasks: [],
      habits: [],
      contacts: [],
    },
  };
}

export function normalizeLifeHub(raw: unknown): LifeHubStore {
  const base = emptyLifeHub();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<LifeHubStore>;
  if (
    obj.palette === 'teal' ||
    obj.palette === 'amber' ||
    obj.palette === 'indigo' ||
    obj.palette === 'forest' ||
    obj.palette === 'coral' ||
    obj.palette === 'ocean'
  ) {
    base.palette = obj.palette;
  }
  if (obj.finance && typeof obj.finance === 'object') {
    base.finance = {
      currency: obj.finance.currency === 'USD' || obj.finance.currency === 'EUR' ? obj.finance.currency : 'INR',
      accounts: Array.isArray(obj.finance.accounts) ? obj.finance.accounts : [],
      transactions: Array.isArray(obj.finance.transactions) ? obj.finance.transactions : [],
      budgets: Array.isArray(obj.finance.budgets) ? obj.finance.budgets : [],
      goals: Array.isArray(obj.finance.goals) ? obj.finance.goals : [],
      bills: Array.isArray(obj.finance.bills) ? obj.finance.bills : [],
      recurring: Array.isArray(obj.finance.recurring) ? obj.finance.recurring : [],
    };
  }
  if (obj.family && typeof obj.family === 'object') {
    base.family = {
      members: Array.isArray(obj.family.members) ? obj.family.members : [],
      vitals: Array.isArray(obj.family.vitals) ? obj.family.vitals : [],
      vaccines: Array.isArray(obj.family.vaccines) ? obj.family.vaccines : [],
      medications: Array.isArray(obj.family.medications) ? obj.family.medications : [],
      records: Array.isArray(obj.family.records) ? obj.family.records : [],
    };
  }
  if (obj.planner && typeof obj.planner === 'object') {
    base.planner = {
      tasks: Array.isArray(obj.planner.tasks) ? obj.planner.tasks : [],
      habits: Array.isArray(obj.planner.habits) ? obj.planner.habits : [],
      contacts: Array.isArray(obj.planner.contacts) ? obj.planner.contacts : [],
    };
  }
  return base;
}

export function loadLifeHub(): LifeHubStore {
  try {
    if (typeof localStorage === 'undefined') return emptyLifeHub();
    const raw = localStorage.getItem(LIFEHUB_STORAGE_KEY);
    if (!raw) return emptyLifeHub();
    return normalizeLifeHub(JSON.parse(raw));
  } catch {
    return emptyLifeHub();
  }
}

export function saveLifeHub(hub: LifeHubStore): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(LIFEHUB_STORAGE_KEY, JSON.stringify(hub));
    return true;
  } catch {
    return false;
  }
}

export function buildSampleAllInOne(): { lifecare: LifeCareStore; lifehub: LifeHubStore } {
  const today = nowInKolkata().date;
  const ym = today.slice(0, 7);
  const prevYm = addDays(`${ym}-01`, -2).slice(0, 7);
  const lifecare = buildSampleMonthStore();

  const accBank = 'acc-bank';
  const accSav = 'acc-sav';
  const accCash = 'acc-cash';

  const lifehub: LifeHubStore = {
    palette: 'teal',
    finance: {
      currency: 'INR',
      accounts: [
        { id: accBank, name: 'Primary Bank', type: 'Bank', balance: 68500, institution: 'SBI' },
        { id: accSav, name: 'Medical & Emergency Reserve', type: 'Savings', balance: 185000, institution: 'Federal Bank' },
        { id: accCash, name: 'Cash Wallet', type: 'Cash', balance: 4200 },
      ],
      transactions: [
        { id: uid(), date: `${ym}-01`, type: 'income', amount: 52000, category: 'Salary / Income', accountId: accBank, note: 'Monthly income', created: `${ym}-01T09:00:00Z` },
        { id: uid(), date: `${ym}-03`, type: 'expense', amount: 6400, category: 'Medical & Pharmacy', accountId: accBank, note: 'Catheters & supplies', created: `${ym}-03T11:00:00Z` },
        { id: uid(), date: `${ym}-05`, type: 'expense', amount: 4250, category: 'Groceries', accountId: accBank, note: 'Weekly groceries', created: `${ym}-05T17:00:00Z` },
        { id: uid(), date: `${ym}-07`, type: 'expense', amount: 1850, category: 'Utilities', accountId: accBank, note: 'Electricity & internet', created: `${ym}-07T10:00:00Z` },
        { id: uid(), date: `${ym}-10`, type: 'income', amount: 9500, category: 'Freelance', accountId: accBank, note: 'Design support', created: `${ym}-10T15:00:00Z` },
        { id: uid(), date: `${ym}-12`, type: 'expense', amount: 2100, category: 'Transport', accountId: accCash, note: 'Hospital travel', created: `${ym}-12T12:00:00Z` },
        { id: uid(), date: `${ym}-15`, type: 'expense', amount: 1950, category: 'Medical & Pharmacy', accountId: accBank, note: 'Lab test & tablets', created: `${ym}-15T14:00:00Z` },
        { id: uid(), date: `${prevYm}-02`, type: 'income', amount: 50000, category: 'Salary / Income', accountId: accBank, note: 'Previous month income', created: `${prevYm}-02T09:00:00Z` },
        { id: uid(), date: `${prevYm}-14`, type: 'expense', amount: 18400, category: 'Groceries', accountId: accBank, note: 'Monthly household', created: `${prevYm}-14T18:00:00Z` },
      ],
      budgets: [
        { category: 'Medical & Pharmacy', monthlyLimit: 10000 },
        { category: 'Groceries', monthlyLimit: 12000 },
        { category: 'Utilities', monthlyLimit: 4000 },
        { category: 'Transport', monthlyLimit: 4000 },
      ],
      goals: [
        { id: uid(), title: 'Medical Backup Fund', targetAmount: 250000, savedAmount: 185000, dueDate: addDays(today, 120) },
        { id: uid(), title: 'Home Accessibility Upgrade', targetAmount: 60000, savedAmount: 32000, dueDate: addDays(today, 60) },
      ],
      bills: [
        { id: uid(), title: 'Broadband & Mobile', amount: 1199, dueDay: 20, category: 'Utilities' },
        { id: uid(), title: 'Health Insurance', amount: 2450, dueDay: 25, category: 'Medical & Pharmacy' },
      ],
      recurring: [
        {
          id: 'rec-salary',
          title: 'Monthly Salary / Retainer',
          type: 'income',
          amount: 52000,
          category: 'Salary / Income',
          accountId: accBank,
          dayOfMonth: 1,
          active: true,
          lastAppliedYm: ym,
        },
        {
          id: 'rec-catheters',
          title: 'Monthly Catheters & Care Supplies',
          type: 'expense',
          amount: 6400,
          category: 'Medical & Pharmacy',
          accountId: accBank,
          dayOfMonth: 5,
          active: true,
        },
      ],
    },
    family: {
      members: [
        {
          id: 'fam-shibin',
          name: 'Shibin Kuriakose',
          relation: 'Self',
          bloodGroup: 'O+',
          allergies: 'None known',
          conditions: 'T7 paraplegia · Clean intermittent catheterisation',
          doctor: 'Dr. Menon (Urology)',
          emergencyPhone: '+91 98000 00001',
          color: '#2dd4bf',
        },
        {
          id: 'fam-amma',
          name: 'Mary Kuriakose',
          relation: 'Mother',
          bloodGroup: 'A+',
          allergies: 'Sulfa drugs',
          conditions: 'Mild hypertension',
          doctor: 'Dr. Mathew (General Medicine)',
          emergencyPhone: '+91 98000 00002',
          color: '#a78bfa',
        },
        {
          id: 'fam-appa',
          name: 'Kuriakose T.K.',
          relation: 'Father',
          bloodGroup: 'O+',
          allergies: 'None known',
          conditions: 'Type 2 diabetes (diet + metformin)',
          doctor: 'Dr. Mathew (General Medicine)',
          emergencyPhone: '+91 98000 00003',
          color: '#38bdf8',
        },
      ],
      vitals: [
        { id: uid(), memberId: 'fam-shibin', date: addDays(today, -4), systolic: 112, diastolic: 74, weightKg: 64.5, spo2: 98, tempC: 38.4, heartRate: 84, note: 'Fever check-in day' },
        { id: uid(), memberId: 'fam-shibin', date: today, systolic: 116, diastolic: 76, weightKg: 64.2, spo2: 99, tempC: 36.7, heartRate: 72 },
        { id: uid(), memberId: 'fam-amma', date: addDays(today, -5), systolic: 132, diastolic: 84, weightKg: 58.0, heartRate: 76 },
        { id: uid(), memberId: 'fam-amma', date: addDays(today, -1), systolic: 126, diastolic: 80, weightKg: 57.8, heartRate: 74 },
        { id: uid(), memberId: 'fam-appa', date: addDays(today, -2), systolic: 128, diastolic: 82, sugarMgDl: 118, weightKg: 71.0, note: 'Fasting sugar' },
      ],
      vaccines: [
        { id: uid(), memberId: 'fam-shibin', name: 'Annual Flu Shot', dateGiven: addDays(today, -180), nextDue: addDays(today, 185), status: 'Up to date', clinic: 'Wayanad Care Clinic' },
        { id: uid(), memberId: 'fam-amma', name: 'Pneumococcal Booster', nextDue: addDays(today, 14), status: 'Due soon', clinic: 'District Hospital' },
        { id: uid(), memberId: 'fam-appa', name: 'HbA1c & Eye Check', dateGiven: addDays(today, -95), nextDue: addDays(today, -5), status: 'Overdue', clinic: 'City Lab' },
      ],
      medications: [
        { id: uid(), memberId: 'fam-shibin', name: 'Solifenacin 5 mg', dose: '1 tablet', schedule: '8:00 AM daily', doctor: 'Dr. Menon', active: true },
        { id: uid(), memberId: 'fam-amma', name: 'Amlodipine 5 mg', dose: '1 tablet', schedule: 'After breakfast', doctor: 'Dr. Mathew', active: true },
        { id: uid(), memberId: 'fam-appa', name: 'Metformin 500 mg', dose: '1 tablet', schedule: 'Morning & night', doctor: 'Dr. Mathew', active: true },
      ],
      records: [
        { id: uid(), memberId: 'fam-amma', title: 'Lipid Profile & ECG', type: 'Lab Report', date: addDays(today, -12), note: 'Cholesterol within range' },
        { id: uid(), memberId: 'fam-appa', title: 'Quarterly HbA1c', type: 'Lab Report', date: addDays(today, -20), note: '6.6%' },
      ],
    },
    planner: {
      tasks: [
        { id: uid(), title: 'Order next month clean catheters', category: 'Health', priority: 'High', dueDate: addDays(today, 2), done: false, created: today },
        { id: uid(), title: 'Book Father HbA1c follow-up', category: 'Family', priority: 'High', dueDate: addDays(today, 1), done: false, created: today },
        { id: uid(), title: 'Pay broadband & mobile bill', category: 'Finance', priority: 'Normal', dueDate: addDays(today, 3), done: false, created: today },
        { id: uid(), title: 'Export monthly LifeCare PDF before clinic visit', category: 'Health', priority: 'Normal', dueDate: addDays(today, 5), done: true, created: today },
      ],
      habits: [
        { id: uid(), title: '2,000 ml fluids target', completedDates: [addDays(today, -3), addDays(today, -2), addDays(today, -1)] },
        { id: uid(), title: 'Upper-body & wheelchair stretches', completedDates: [addDays(today, -2), addDays(today, -1), today] },
        { id: uid(), title: 'Log all expenses before sleep', completedDates: [addDays(today, -4), addDays(today, -1), today] },
      ],
      contacts: [
        { id: uid(), label: 'Urology Clinic Reception', category: 'Doctor', detail: '+91 4936 220 110', note: 'Morning OPD 9 AM - 1 PM' },
        { id: uid(), label: 'Family Health Insurance Policy', category: 'Insurance', detail: 'POL-KL-8841209', note: 'Cashless helpline 1800-103-2292' },
        { id: uid(), label: 'Medical Supply Store (Kalpetta)', category: 'Personal', detail: '+91 98470 55112', note: 'Home delivery available' },
      ],
    },
  };

  return { lifecare, lifehub };
}

export function exportFullBackup(lifecare: LifeCareStore, lifehub: LifeHubStore): string {
  return JSON.stringify(
    {
      ...lifecare,
      lifehub,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function importAnyBackup(rawJson: unknown): { lifecare: LifeCareStore; lifehub?: LifeHubStore } {
  const lifecare = normalizeStore(rawJson);
  if (rawJson && typeof rawJson === 'object' && 'lifehub' in (rawJson as Record<string, unknown>)) {
    const hub = normalizeLifeHub((rawJson as Record<string, unknown>).lifehub);
    return { lifecare, lifehub: hub };
  }
  return { lifecare };
}

export function clearAllBackup(): { lifecare: LifeCareStore; lifehub: LifeHubStore } {
  return { lifecare: emptyStore(), lifehub: emptyLifeHub() };
}
