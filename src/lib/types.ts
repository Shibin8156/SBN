export type ThemeMode = 'auto' | 'light' | 'dark';

export interface BaseRow {
  id: string;
  created: string;
  _u?: number;
}

export interface UrineRow extends BaseRow {
  when: string; // YYYY-MM-DDTHH:MM
  ml: number | '';
  cls: 'routine' | 'extra' | '';
  slot: number | null;
  slotHM?: string;
  delay?: string;
  color?: string;
  clarity?: string;
  urg?: string;
  note?: string;
  total?: boolean;
}

export interface WaterRow extends BaseRow {
  when: string;
  ml: number;
  kind: string;
  note?: string;
}

export interface LeakRow extends BaseRow {
  when: string;
  level: 'Few drops' | 'Moderate' | 'Heavy' | string;
  urg?: string;
  felt?: string;
  act?: string;
  trigger?: string;
  note?: string;
}

export interface BowelRow extends BaseRow {
  when: string;
  type?: string;
  amt?: string;
  how?: string;
  wth?: string;
  note?: string;
}

export interface DoseRow extends BaseRow {
  when: string;
  medId?: string;
  name: string;
  dose?: string;
  note?: string;
}

export interface MyMedRow extends BaseRow {
  name: string;
  dose?: string;
  times?: string[];
  stock?: number | '';
  from?: string;
  note?: string;
  taken?: string[]; // YYYY-MM-DD dates
}

export interface CheckinRow extends BaseRow {
  date: string; // YYYY-MM-DD
  tags: string[];
  spasm?: string;
  note?: string;
  temp?: string; // °C text
}

export interface RecordRow extends BaseRow {
  title: string;
  type: 'MRI / Scan' | 'Lab Report' | 'Prescription' | 'Photo' | 'Other' | string;
  date: string;
  note?: string;
  assetId?: string;
  mime?: string;
  size?: number;
  fname?: string;
}

export interface SedimentRow extends BaseRow {
  when: string;
  amount?: string;
  color?: string;
  look?: string;
  odor?: string;
  note?: string;
}

export interface NoteRow extends BaseRow {
  date: string;
  title?: string;
  text: string;
}

export interface BibleRow extends BaseRow {
  date: string;
  passage: string;
  note?: string;
}

export interface BasicsInfo {
  condition: string;
  injuryDate: string;
  bloodGroup: string;
  allergies: string;
  medicines: string;
  doctors: string;
  catheterType: string;
  emergencyContact?: string;
}

export interface LifeCareSettings {
  theme: ThemeMode;
  pin: string;
  name: string;
  waterGoal: number;
  routine: string[]; // HH:MM strings, 3..8
  targetH: number;
  maxMl: number;
  dosesPerDay: number;
  quickVolumes: number[];
  basics: BasicsInfo;
  onboarded: boolean;
}

export type TableName =
  | 'urine'
  | 'water'
  | 'leak'
  | 'bowel'
  | 'dose'
  | 'mymeds'
  | 'checkin'
  | 'records'
  | 'sediment'
  | 'notes'
  | 'bible';

export interface LifeCareTables {
  urine: UrineRow[];
  water: WaterRow[];
  leak: LeakRow[];
  bowel: BowelRow[];
  dose: DoseRow[];
  mymeds: MyMedRow[];
  checkin: CheckinRow[];
  records: RecordRow[];
  sediment: SedimentRow[];
  notes: NoteRow[];
  bible: BibleRow[];
}

export interface LifeCareStore {
  settings: LifeCareSettings;
  data: {
    me: LifeCareTables;
  };
  profile: 'me';
}

export const CHECKIN_TAGS: Array<{ id: string; label: string; isFever?: boolean }> = [
  { id: 'fever_hot', label: 'Fever or feeling very hot', isFever: true },
  { id: 'chills_blanket', label: 'Chills, wants a blanket' },
  { id: 'body_pain', label: 'Body pain' },
  { id: 'head_eyes_hot', label: 'Head or eyes feel hot' },
  { id: 'urine_leakage', label: 'Urine leakage' },
  { id: 'dizzy_sitting', label: 'Dizzy when sitting up' },
  { id: 'blackout_toilet', label: 'Blacked out or collapsed when sitting on the toilet and needed to lie down' },
  { id: 'fever_down_sleep', label: 'Fever came down after sleep', isFever: true },
  { id: 'fever_carried', label: 'Fever carried on', isFever: true },
];
