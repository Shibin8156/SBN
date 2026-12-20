import type { CalmLifeState } from './calmLifeTypes';

export type AccentPalette = 'teal' | 'amber' | 'indigo' | 'forest' | 'coral' | 'ocean';
export type CurrencyCode = 'INR' | 'USD' | 'EUR';

export interface FinanceAccount {
  id: string;
  name: string;
  type: 'Bank' | 'Cash' | 'Savings' | 'Investment' | 'Credit';
  balance: number;
  institution?: string;
}

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  category: string;
  accountId: string;
  note?: string;
  recurring?: boolean;
  created: string;
}

export interface FinanceBudget {
  category: string;
  monthlyLimit: number;
}

export interface FinanceGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  dueDate?: string;
}

export interface FinanceBill {
  id: string;
  title: string;
  amount: number;
  dueDay: number; // 1..31
  category: string;
  paidMonth?: string; // YYYY-MM
}

export interface FinanceRecurring {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  accountId: string;
  dayOfMonth: number; // 1..31
  active: boolean;
  lastAppliedYm?: string; // YYYY-MM
}

export interface FinanceState {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  goals: FinanceGoal[];
  bills: FinanceBill[];
  recurring?: FinanceRecurring[];
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  dob?: string;
  bloodGroup?: string;
  allergies?: string;
  conditions?: string;
  doctor?: string;
  emergencyPhone?: string;
  color: string;
}

export interface FamilyVital {
  id: string;
  memberId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  systolic?: number;
  diastolic?: number;
  sugarMgDl?: number;
  weightKg?: number;
  spo2?: number;
  tempC?: number;
  heartRate?: number;
  note?: string;
}

export interface FamilyVaccine {
  id: string;
  memberId: string;
  name: string;
  dateGiven?: string;
  nextDue?: string;
  clinic?: string;
  status: 'Up to date' | 'Due soon' | 'Overdue' | 'Scheduled';
  note?: string;
}

export interface FamilyMedication {
  id: string;
  memberId: string;
  name: string;
  dose: string;
  schedule: string;
  doctor?: string;
  active: boolean;
  note?: string;
}

export interface FamilyRecordItem {
  id: string;
  memberId: string;
  title: string;
  type: 'Lab Report' | 'Prescription' | 'MRI / Scan' | 'Insurance' | 'Other';
  date: string;
  note?: string;
  assetId?: string;
  mime?: string;
  fname?: string;
}

export interface FamilyHealthState {
  members: FamilyMember[];
  vitals: FamilyVital[];
  vaccines: FamilyVaccine[];
  medications: FamilyMedication[];
  records: FamilyRecordItem[];
}

export interface PlannerTask {
  id: string;
  title: string;
  category: 'Health' | 'Finance' | 'Family' | 'Personal';
  priority: 'High' | 'Normal';
  status?: 'todo' | 'progress' | 'done';
  dueDate?: string;
  done: boolean;
  created: string;
}

export interface FocusLog {
  id: string;
  label: string;
  seconds: number;
  date: string; // YYYY-MM-DD
}

export interface PlannerHabit {
  id: string;
  title: string;
  completedDates: string[]; // YYYY-MM-DD[]
}

export interface VaultContact {
  id: string;
  label: string;
  category: 'Doctor' | 'Emergency' | 'Insurance' | 'Bank' | 'Personal';
  detail: string;
  note?: string;
}

export interface PlannerState {
  tasks: PlannerTask[];
  habits: PlannerHabit[];
  contacts: VaultContact[];
  focusLogs?: FocusLog[];
}

export interface LifeHubStore {
  palette: AccentPalette;
  finance: FinanceState;
  family: FamilyHealthState;
  planner: PlannerState;
  calm?: CalmLifeState;
}
