import type { HomeAppliance, HomeIdeaItem, VehicleRecord } from './calmLifeTypes';

export interface ExpiryMeta {
  daysLeft: number;
  label: string;
  status: 'expired' | 'soon' | 'ok';
  /** Normalized 0..1 ring fullness (365-day window). */
  ringPct: number;
}

export interface HomeSummary {
  totalAppliances: number;
  activeWarranties: number;
  expiringSoon: number;
  totalIdeas: number;
  doneIdeas: number;
  ideasPct: number;
  pendingBudget: number;
}

export interface VehicleTotals {
  fuel: number;
  repair: number;
  total: number;
  fuelPct: number;
  repairPct: number;
}

export type ApplianceKind = 'climate' | 'kitchen' | 'laundry' | 'power' | 'media' | 'general';

export interface ApplianceVisualTheme {
  kind: ApplianceKind;
  tileClass: string;
  ringColor: string;
  borderHoverClass: string;
}

const APPLIANCE_THEMES: ApplianceVisualTheme[] = [
  {
    kind: 'general',
    tileClass: 'from-amber-500 to-orange-500 text-white shadow-amber-500/25',
    ringColor: '#f59e0b',
    borderHoverClass: 'hover:border-amber-300 dark:hover:border-amber-700/70',
  },
  {
    kind: 'general',
    tileClass: 'from-emerald-500 to-teal-500 text-white shadow-emerald-500/25',
    ringColor: '#10b981',
    borderHoverClass: 'hover:border-emerald-300 dark:hover:border-emerald-700/70',
  },
  {
    kind: 'general',
    tileClass: 'from-sky-500 to-blue-600 text-white shadow-sky-500/25',
    ringColor: '#0ea5e9',
    borderHoverClass: 'hover:border-sky-300 dark:hover:border-sky-700/70',
  },
  {
    kind: 'general',
    tileClass: 'from-violet-500 to-indigo-600 text-white shadow-violet-500/25',
    ringColor: '#8b5cf6',
    borderHoverClass: 'hover:border-violet-300 dark:hover:border-violet-700/70',
  },
  {
    kind: 'general',
    tileClass: 'from-rose-500 to-pink-500 text-white shadow-rose-500/25',
    ringColor: '#f43f5e',
    borderHoverClass: 'hover:border-rose-300 dark:hover:border-rose-700/70',
  },
];

function parseMidnight(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/** Computes expiry status, human label, and ring fullness relative to today (or `referenceIso`). */
export function getExpiryMeta(dateIso?: string, referenceIso?: string): ExpiryMeta | null {
  if (!dateIso) return null;
  const target = parseMidnight(dateIso);
  if (!target) return null;
  const ref = referenceIso ? parseMidnight(referenceIso) : null;
  const base = ref ?? new Date();
  if (!ref) base.setHours(0, 0, 0, 0);

  const daysLeft = Math.round((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) {
    return {
      daysLeft,
      label: `Expired ${Math.abs(daysLeft)}d ago`,
      status: 'expired',
      ringPct: 1,
    };
  }
  if (daysLeft <= 30) {
    return {
      daysLeft,
      label: daysLeft === 0 ? 'Due today' : `Due in ${daysLeft}d`,
      status: 'soon',
      ringPct: Math.max(0.12, daysLeft / 30),
    };
  }
  return {
    daysLeft,
    label: `${daysLeft}d left`,
    status: 'ok',
    ringPct: Math.max(0.15, Math.min(1, daysLeft / 365)),
  };
}

/** Computes summary metrics for the Home hero banner and progress indicators. */
export function computeHomeSummary(
  appliances: HomeAppliance[],
  ideas: HomeIdeaItem[],
  referenceIso?: string
): HomeSummary {
  let activeWarranties = 0;
  let expiringSoon = 0;

  for (const ap of appliances) {
    const wb = getExpiryMeta(ap.warrantyExpiry, referenceIso);
    if (wb) {
      if (wb.status === 'ok') activeWarranties++;
      if (wb.status === 'soon' || wb.status === 'expired') expiringSoon++;
    }
    const mb = getExpiryMeta(ap.maintenanceReminder, referenceIso);
    if (mb && (mb.status === 'soon' || mb.status === 'expired')) {
      expiringSoon++;
    }
  }

  const totalIdeas = ideas.length;
  const doneIdeas = ideas.filter((i) => i.done).length;
  const pendingBudget = ideas
    .filter((i) => !i.done && Number.isFinite(i.estimatedCost))
    .reduce((s, i) => s + (i.estimatedCost ?? 0), 0);

  return {
    totalAppliances: appliances.length,
    activeWarranties,
    expiringSoon,
    totalIdeas,
    doneIdeas,
    ideasPct: totalIdeas > 0 ? Math.round((doneIdeas / totalIdeas) * 100) : 0,
    pendingBudget,
  };
}

/** Computes fuel/repair totals and percentage split for a vehicle. */
export function computeVehicleTotals(vehicle: VehicleRecord): VehicleTotals {
  let fuel = 0;
  let repair = 0;
  for (const ex of vehicle.expenses) {
    if (ex.kind === 'fuel') fuel += ex.amount;
    else repair += ex.amount;
  }
  const total = fuel + repair;
  return {
    fuel,
    repair,
    total,
    fuelPct: total > 0 ? Math.round((fuel / total) * 100) : 0,
    repairPct: total > 0 ? Math.round((repair / total) * 100) : 0,
  };
}

/** Selects an icon kind and cohesive color theme based on appliance name. */
export function getApplianceTheme(name: string, index = 0): ApplianceVisualTheme {
  const lower = name.toLowerCase();
  if (/\b(fridge|refrigerator|oven|microwave|mixer|stove|filter|water|ro)\b/.test(lower)) {
    return { ...APPLIANCE_THEMES[1], kind: 'kitchen' }; // emerald-teal
  }
  if (/\b(ac|air|cool|cooler|fan|heater|purifier|thermostat|hvac)\b/.test(lower)) {
    return { ...APPLIANCE_THEMES[2], kind: 'climate' }; // sky-blue
  }
  if (/\b(washer|washing|dryer|iron|vacuum|laundry)\b/.test(lower)) {
    return { ...APPLIANCE_THEMES[3], kind: 'laundry' }; // violet-indigo
  }
  if (/\b(inverter|ups|battery|solar|geyser|power|boiler)\b/.test(lower)) {
    return { ...APPLIANCE_THEMES[0], kind: 'power' }; // amber-orange
  }
  if (/\b(tv|laptop|phone|monitor|speaker|router|wifi|pc)\b/.test(lower)) {
    return { ...APPLIANCE_THEMES[4], kind: 'media' }; // rose-pink
  }
  return APPLIANCE_THEMES[index % APPLIANCE_THEMES.length];
}
