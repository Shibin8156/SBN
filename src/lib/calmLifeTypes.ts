export type CalmTabKey =
  | 'today'
  | 'calendar'
  | 'plans'
  | 'health'
  | 'money'
  | 'family'
  | 'reading'
  | 'journal'
  | 'docs'
  | 'home'
  | 'notes';

export type MoodLevel = 1 | 2 | 3 | 4 | 5; // Rough, Low, Okay, Good, Great

export interface CalmDayBlock {
  id: string;
  title: string;
  startHour: number; // e.g., 15.0 = 15:00
  durationHours: number; // e.g., 1.5
  category: 'Work' | 'Life' | 'Health' | 'Family' | 'Reading' | 'Money';
  color: string; // tailwind/hex gradient start
  colorEnd: string;
  location?: string;
  done?: boolean;
}

export interface CalmTask {
  id: string;
  title: string;
  category: 'Work' | 'Life' | 'Family' | 'Health' | 'Money' | 'Home';
  durationLabel: string;
  topThree: boolean;
  done: boolean;
  dueDate?: string; // YYYY-MM-DD
}

export interface CalmHabit {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  icon: 'water' | 'read' | 'move' | 'breathe' | 'journal' | 'sleep';
  streak: number;
  weekDone: boolean[]; // 7 booleans Mon..Sun (index 6 = today)
}

export interface CalmEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  location?: string;
  category: 'Work' | 'Life' | 'Family' | 'Health' | 'Money' | 'Trips';
  source?: string;
  done?: boolean;
}

export interface CalmGoal {
  id: string;
  title: string;
  label: string;
  category: 'Health' | 'Creative' | 'Money' | 'Learning';
  color: string;
  milestones: Array<{ id: string; title: string; done: boolean }>;
}

export interface CalmTrip {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  location: string;
  note?: string;
  checklist: Array<{ id: string; label: string; done: boolean }>;
}

export interface CalmWorkoutExercise {
  id: string;
  name: string;
  detail: string;
  muscles: Array<'shoulders' | 'chest' | 'arms' | 'core' | 'back' | 'legs'>;
  sets: boolean[];
}

export interface CalmGroceryItem {
  id: string;
  name: string;
  checked: boolean;
}

export interface CalmMealDay {
  day: string;
  meal: string;
}

export interface CalmPlatePortions {
  vegetables: number;
  proteins: number;
  grains: number;
  fruit: number;
}

export interface CalmBill {
  id: string;
  title: string;
  amount: number;
  dueDay: number;
  category: string;
  paid: boolean;
  color: string;
}

export interface CalmSavingsJar {
  id: string;
  title: string;
  saved: number;
  target: number;
  monthlyAdd: number;
  targetDate: string;
  color: string;
  accent: string;
}

export interface CalmReceipt {
  id: string;
  title: string;
  amount: number;
  category:
    | 'Food'
    | 'Transport'
    | 'Fun'
    | 'Home'
    | 'Health'
    | 'Shopping'
    | 'Vehicle'
    | 'Online'
    | 'Donations'
    | 'Savings'
    | 'Emergency';
  date: string;
  time: string;
}

export interface CalmFamilyMemberCard {
  id: string;
  name: string;
  avatarBg: string;
  color: string;
  initial: string;
  helpedCount: number;
}

export interface CalmTurnChore {
  id: string;
  title: string;
  lastBy: string;
  nextBy: string;
  dueDate: string;
  color: string;
}

export interface CalmBirthday {
  id: string;
  name: string;
  dateLabel: string;
  daysAway: number;
  turning: number;
  gifts: Array<{ id: string; text: string; done: boolean }>;
}

export interface CalmSharedItem {
  id: string;
  text: string;
  assignee: string;
  listType: 'chores' | 'groceries';
  done: boolean;
}

export interface CalmContactBubble {
  id: string;
  name: string;
  daysSince: number;
  color: string;
  note: string;
}

export interface CalmPlant {
  id: string;
  name: string;
  kind: 'fern' | 'cactus' | 'monstera' | 'ivy';
  daysUntilWater: number;
  intervalDays: number;
  color: string;
}

export interface CalmBook {
  id: string;
  title: string;
  author: string;
  pages: number;
  currentPage: number;
  status: 'reading' | 'read' | 'want';
  color: string;
  accent: string;
  chapter?: string;
}

export interface CalmFlashcard {
  id: string;
  language: string;
  prompt: string;
  answer: string;
  example: string;
  lesson: string;
}

export interface CalmJournalEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  mood: MoodLevel;
  body: string;
  tags: string[];
}

/* ====== New Modules (Free Local + Firestore Metadata Sync) ====== */

export type DashboardSectionKey =
  | 'schedule'
  | 'tasks'
  | 'healthReminders'
  | 'medReminders'
  | 'cathReminders'
  | 'bowelReminders'
  | 'waterStatus'
  | 'upcomingBills'
  | 'appointments'
  | 'familyEvents'
  | 'learningGoals'
  | 'quickNotes'
  | 'emergencyContacts'
  | 'completionPct';

export interface MedicationPlan {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  reminderTime: string; // HH:MM
  foodTiming: 'before' | 'after' | 'with' | 'anytime';
  startDate: string;
  endDate: string;
  status: 'pending' | 'taken' | 'skipped' | 'missed';
  refillDate: string;
  notes?: string;
}

export interface TherapyReminder {
  id: string;
  kind: 'physiotherapy' | 'exercise' | 'stretching' | 'skin' | 'pressure' | 'posture' | 'rest';
  title: string;
  time: string; // HH:MM
  frequency: string;
  doneToday: boolean;
  notes?: string;
}

export interface HealthVitalEntry {
  id: string;
  date: string;
  time: string;
  bpSystolic?: number;
  bpDiastolic?: number;
  temperatureC?: number;
  sleepQuality?: 1 | 2 | 3 | 4 | 5;
  energyLevel?: 1 | 2 | 3 | 4 | 5;
  painLevel?: number; // 0..10
  acidityBurning?: boolean;
  headache?: boolean;
  constipation?: boolean;
  note?: string;
}

export interface MedicalDirectoryItem {
  id: string;
  kind: 'doctor' | 'hospital' | 'report' | 'prescription' | 'test' | 'surgery';
  title: string;
  subtitle: string;
  date?: string;
  phone?: string;
  notes?: string;
}

export interface EmergencyMedicalProfile {
  fullName: string;
  bloodGroup: string;
  allergies: string;
  conditions: string;
  doctorName: string;
  doctorPhone: string;
  hospitalName: string;
  notes: string;
}

export interface DailyRoutineItem {
  id: string;
  title: string;
  kind:
    | 'wakeup'
    | 'toilet'
    | 'morning_therapy'
    | 'breakfast'
    | 'work'
    | 'cath'
    | 'water'
    | 'bathing'
    | 'evening_therapy'
    | 'prayer'
    | 'dinner'
    | 'sleep_prep'
    | 'bedtime'
    | 'other';
  time: string; // HH:MM
  status: 'pending' | 'completed' | 'skipped' | 'postponed';
  repeat: 'daily' | 'weekly' | 'monthly';
  notes?: string;
}

export interface CreditCardItem {
  id: string;
  name: string;
  creditLimit: number;
  outstanding: number;
  minimumDue: number;
  statementDate: number; // day of month
  dueDate: number; // day of month
  paymentStatus: 'paid' | 'due' | 'partial';
  annualFeeDate: string;
  rewards: string;
}

export interface LoanItem {
  id: string;
  name: string;
  principal: number;
  annualRatePct: number;
  tenureMonths: number;
  paidMonths: number;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  cycle: 'monthly' | 'yearly';
  nextDueDate: string;
}

export type DocumentCategory =
  | 'Identity documents'
  | 'Medical documents'
  | 'Bank documents'
  | 'Credit-card documents'
  | 'Insurance documents'
  | 'Vehicle documents'
  | 'Laptop and phone invoices'
  | 'Warranty cards'
  | 'Educational certificates'
  | 'Church or family documents'
  | 'Important letters'
  | 'Receipts';

export interface OrganizedDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  folder: string;
  expiryDate?: string;
  renewalReminder?: string;
  notes?: string;
  locked: boolean;
  fileName?: string;
  fileType?: string;
  fileSizeKb?: number;
  createdAt: string;
}

export interface FamilyProfile {
  id: string;
  name: string;
  relation: 'Parent' | 'Sibling' | 'Relative' | 'Close contact' | 'Partner' | 'Child';
  phone: string;
  birthday?: string;
  anniversary?: string;
  medicalDetails?: string;
  importantDates?: string;
  travelInfo?: string;
  giftReminder?: string;
  notes?: string;
  isEmergency?: boolean;
}

export interface HomeAppliance {
  id: string;
  name: string;
  purchaseDate: string;
  warrantyExpiry?: string;
  repairHistory?: string;
  maintenanceReminder?: string;
  serviceContact?: string;
  manualNote?: string;
  electricityNote?: string;
}

export interface HomeIdeaItem {
  id: string;
  title: string;
  kind: 'idea' | 'purchase';
  estimatedCost?: number;
  done: boolean;
  note?: string;
}

export interface VehicleRecord {
  id: string;
  name: string;
  registration: string;
  insuranceExpiry?: string;
  pollutionExpiry?: string;
  serviceReminder?: string;
  tyreReminder?: string;
  accessories?: string;
  serviceHistory?: string;
  expenses: Array<{ id: string; date: string; kind: 'fuel' | 'repair'; amount: number; note?: string }>;
}

export type VaultNoteType =
  | 'Quick note'
  | 'Voice note'
  | 'Photo note'
  | 'Diary entry'
  | 'Idea'
  | 'Memory'
  | 'Important conversation'
  | 'Shopping list'
  | 'Future plan'
  | 'Gratitude note'
  | 'Personal reflection'
  | 'Health observation';

export interface VaultNote {
  id: string;
  type: VaultNoteType;
  title: string;
  body: string;
  tags: string[];
  pinned: boolean;
  locked: boolean;
  reminderDate?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface WatchlistItem {
  id: string;
  title: string;
  kind: 'Movie' | 'Series' | 'Course';
  watched: boolean;
}

export interface CalmLifeState {
  profileName: string;
  // Today
  dayBlocks: CalmDayBlock[];
  tasks: CalmTask[];
  habits: CalmHabit[];
  focusSessionsToday: number;
  focusGoalToday: number;
  focusMinutesToday: number;
  weekFocusCounts: number[]; // 7 days
  todayMood: MoodLevel;
  weekMoods: MoodLevel[]; // 7 days
  dashboardSections?: Record<DashboardSectionKey, boolean>;
  // Calendar
  events: CalmEvent[];
  // Plans
  goals: CalmGoal[];
  trips: CalmTrip[];
  monthlyMilestones: number[]; // 12 months
  routineItems?: DailyRoutineItem[];
  // Health base (new site)
  waterGlasses: number;
  waterGoalGlasses: number;
  lastWaterTime: string;
  stepsToday: number;
  stepsGoal: number;
  weekSteps: number[]; // 7 days
  sleepStartHour: number; // e.g., 23.25 = 23:15
  sleepEndHour: number; // e.g., 6.75 = 06:45
  weekSleepHours: number[]; // 7 nights
  gymTitle: string;
  gymExercises: CalmWorkoutExercise[];
  plate: CalmPlatePortions;
  meals: CalmMealDay[];
  groceries: CalmGroceryItem[];
  // Health extended (free personal diary)
  medications?: MedicationPlan[];
  therapyReminders?: TherapyReminder[];
  medicalVitals?: HealthVitalEntry[];
  medicalDirectory?: MedicalDirectoryItem[];
  emergencyProfile?: EmergencyMedicalProfile;
  // Money
  monthlyIncome?: number;
  monthlyBudget: number;
  dailyBudget: number;
  categorySpend: Array<{ category: string; amount: number; color: string }>;
  receipts: CalmReceipt[];
  bills: CalmBill[];
  jars: CalmSavingsJar[];
  sixMonthSpend: Array<{ month: string; spent: number; budget: number }>;
  creditCards?: CreditCardItem[];
  loans?: LoanItem[];
  subscriptions?: SubscriptionItem[];
  // Family (Church Management excluded as requested)
  familyMembers: CalmFamilyMemberCard[];
  familyProfiles?: FamilyProfile[];
  turns: CalmTurnChore[];
  birthdays: CalmBirthday[];
  sharedList: CalmSharedItem[];
  contacts: CalmContactBubble[];
  plants: CalmPlant[];
  wheelOptions: string[];
  // Documents (Email excluded as requested)
  documents?: OrganizedDocument[];
  // Home & Vehicle
  homeAppliances?: HomeAppliance[];
  homeIdeas?: HomeIdeaItem[];
  vehicles?: VehicleRecord[];
  // Reading & Learning + Watchlist
  books: CalmBook[];
  readingGoal: number;
  pagesLast14: number[];
  flashcards: CalmFlashcard[];
  flashcardWeek: boolean[];
  flashcardStreak: number;
  watchlist?: WatchlistItem[];
  // Journal & Personal Notes Vault
  threeGoodThings: [string, string, string];
  journalEntries: CalmJournalEntry[];
  moodLast30: number[]; // 30 values 1..5
  pixelYearMoods: number[]; // 365 values 0..5
  gardenFlowers: Array<{ day: number; color: string; height: number }>;
  notesVault?: VaultNote[];
  // Scratchpad
  scratchpad: string;
}
