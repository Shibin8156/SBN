import type { DocumentCategory, OrganizedDocument } from './calmLifeTypes';

export type DocIconKind =
  | 'identity'
  | 'medical'
  | 'bank'
  | 'card'
  | 'insurance'
  | 'vehicle'
  | 'device'
  | 'warranty'
  | 'education'
  | 'family'
  | 'letter'
  | 'receipt';

export interface DocCategoryTheme {
  kind: DocIconKind;
  gradientClass: string;
  accentHex: string;
  spineClass: string;
  textClass: string;
  softBgClass: string;
  labelShort: string;
}

export interface DocExpiryMeta {
  days: number;
  status: 'expired' | 'soon' | 'upcoming' | 'ok';
  label: string;
  ringPct: number;
  colorHex: string;
  textClass: string;
}

export interface FolderSummary {
  name: string;
  count: number;
  expiringCount: number;
  lockedCount: number;
  gradientClass: string;
  tabColorHex: string;
  backClass: string;
}

export interface DocsSummary {
  total: number;
  expiringSoon: number;
  expired: number;
  locked: number;
  foldersCount: number;
  categorySegments: Array<{ category: string; labelShort: string; count: number; pct: number; colorHex: string }>;
}

const CATEGORY_THEMES: Record<DocumentCategory, DocCategoryTheme> = {
  'Identity documents': {
    kind: 'identity',
    gradientClass: 'from-blue-500 to-indigo-600 text-white shadow-blue-500/30',
    accentHex: '#3b82f6',
    spineClass: 'from-blue-500 via-sky-400 to-indigo-500',
    textClass: 'text-blue-600 dark:text-blue-400',
    softBgClass: 'bg-blue-50/90 dark:bg-blue-950/35',
    labelShort: 'Identity',
  },
  'Medical documents': {
    kind: 'medical',
    gradientClass: 'from-emerald-500 to-teal-600 text-white shadow-emerald-500/30',
    accentHex: '#10b981',
    spineClass: 'from-emerald-500 via-teal-400 to-cyan-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    softBgClass: 'bg-emerald-50/90 dark:bg-emerald-950/35',
    labelShort: 'Medical',
  },
  'Bank documents': {
    kind: 'bank',
    gradientClass: 'from-indigo-500 to-violet-600 text-white shadow-indigo-500/30',
    accentHex: '#6366f1',
    spineClass: 'from-indigo-500 via-violet-400 to-purple-500',
    textClass: 'text-indigo-600 dark:text-indigo-400',
    softBgClass: 'bg-indigo-50/90 dark:bg-indigo-950/35',
    labelShort: 'Bank',
  },
  'Credit-card documents': {
    kind: 'card',
    gradientClass: 'from-amber-500 to-orange-600 text-white shadow-amber-500/30',
    accentHex: '#f59e0b',
    spineClass: 'from-amber-400 via-orange-400 to-rose-400',
    textClass: 'text-amber-600 dark:text-amber-400',
    softBgClass: 'bg-amber-50/90 dark:bg-amber-950/35',
    labelShort: 'Cards',
  },
  'Insurance documents': {
    kind: 'insurance',
    gradientClass: 'from-cyan-500 to-sky-600 text-white shadow-cyan-500/30',
    accentHex: '#06b6d4',
    spineClass: 'from-cyan-400 via-sky-400 to-blue-500',
    textClass: 'text-cyan-600 dark:text-cyan-400',
    softBgClass: 'bg-cyan-50/90 dark:bg-cyan-950/35',
    labelShort: 'Insurance',
  },
  'Vehicle documents': {
    kind: 'vehicle',
    gradientClass: 'from-sky-500 to-blue-700 text-white shadow-sky-500/30',
    accentHex: '#0ea5e9',
    spineClass: 'from-sky-500 via-blue-500 to-indigo-500',
    textClass: 'text-sky-600 dark:text-sky-400',
    softBgClass: 'bg-sky-50/90 dark:bg-sky-950/35',
    labelShort: 'Vehicle',
  },
  'Laptop and phone invoices': {
    kind: 'device',
    gradientClass: 'from-fuchsia-500 to-purple-600 text-white shadow-fuchsia-500/30',
    accentHex: '#d946ef',
    spineClass: 'from-fuchsia-400 via-purple-400 to-indigo-500',
    textClass: 'text-fuchsia-600 dark:text-fuchsia-400',
    softBgClass: 'bg-fuchsia-50/90 dark:bg-fuchsia-950/35',
    labelShort: 'Invoices',
  },
  'Warranty cards': {
    kind: 'warranty',
    gradientClass: 'from-rose-500 to-pink-600 text-white shadow-rose-500/30',
    accentHex: '#f43f5e',
    spineClass: 'from-rose-400 via-pink-400 to-orange-400',
    textClass: 'text-rose-600 dark:text-rose-400',
    softBgClass: 'bg-rose-50/90 dark:bg-rose-950/35',
    labelShort: 'Warranty',
  },
  'Educational certificates': {
    kind: 'education',
    gradientClass: 'from-violet-500 to-indigo-600 text-white shadow-violet-500/30',
    accentHex: '#8b5cf6',
    spineClass: 'from-violet-500 via-indigo-400 to-blue-500',
    textClass: 'text-violet-600 dark:text-violet-400',
    softBgClass: 'bg-violet-50/90 dark:bg-violet-950/35',
    labelShort: 'Education',
  },
  'Church or family documents': {
    kind: 'family',
    gradientClass: 'from-pink-500 to-rose-600 text-white shadow-pink-500/30',
    accentHex: '#ec4899',
    spineClass: 'from-pink-400 via-rose-400 to-fuchsia-400',
    textClass: 'text-pink-600 dark:text-pink-400',
    softBgClass: 'bg-pink-50/90 dark:bg-pink-950/35',
    labelShort: 'Family',
  },
  'Important letters': {
    kind: 'letter',
    gradientClass: 'from-teal-500 to-cyan-600 text-white shadow-teal-500/30',
    accentHex: '#14b8a6',
    spineClass: 'from-teal-400 via-cyan-400 to-sky-400',
    textClass: 'text-teal-600 dark:text-teal-400',
    softBgClass: 'bg-teal-50/90 dark:bg-teal-950/35',
    labelShort: 'Letters',
  },
  Receipts: {
    kind: 'receipt',
    gradientClass: 'from-orange-500 to-amber-500 text-white shadow-orange-500/30',
    accentHex: '#f97316',
    spineClass: 'from-orange-400 via-amber-400 to-yellow-400',
    textClass: 'text-orange-600 dark:text-orange-400',
    softBgClass: 'bg-orange-50/90 dark:bg-orange-950/35',
    labelShort: 'Receipts',
  },
};

export function getCategoryTheme(category: DocumentCategory): DocCategoryTheme {
  return CATEGORY_THEMES[category] || CATEGORY_THEMES['Identity documents'];
}

const FOLDER_PALETTES = [
  { gradientClass: 'from-blue-500 via-indigo-500 to-indigo-600', tabColorHex: '#3b82f6', backClass: 'bg-indigo-700' },
  { gradientClass: 'from-emerald-500 via-teal-500 to-teal-600', tabColorHex: '#10b981', backClass: 'bg-teal-700' },
  { gradientClass: 'from-cyan-500 via-sky-500 to-blue-600', tabColorHex: '#06b6d4', backClass: 'bg-sky-700' },
  { gradientClass: 'from-amber-400 via-orange-500 to-rose-500', tabColorHex: '#f59e0b', backClass: 'bg-orange-700' },
  { gradientClass: 'from-violet-500 via-purple-500 to-fuchsia-600', tabColorHex: '#8b5cf6', backClass: 'bg-purple-700' },
  { gradientClass: 'from-rose-500 via-pink-500 to-fuchsia-500', tabColorHex: '#f43f5e', backClass: 'bg-rose-700' },
];

export function getFolderPalette(folderName: string): { gradientClass: string; tabColorHex: string; backClass: string } {
  const lower = folderName.toLowerCase();
  if (lower === 'all') return FOLDER_PALETTES[0];
  if (lower.includes('medical') || lower.includes('health')) return FOLDER_PALETTES[1];
  if (lower.includes('insurance')) return FOLDER_PALETTES[2];
  if (lower.includes('warrant')) return FOLDER_PALETTES[3];
  if (lower.includes('family')) return FOLDER_PALETTES[5];
  if (lower.includes('personal')) return FOLDER_PALETTES[4];
  let hash = 0;
  for (let i = 0; i < lower.length; i++) hash = (hash * 31 + lower.charCodeAt(i)) % FOLDER_PALETTES.length;
  return FOLDER_PALETTES[Math.abs(hash) % FOLDER_PALETTES.length];
}

/** Timezone-safe calendar-day delta between today and an ISO date YYYY-MM-DD. */
export function daysUntilExpiry(dateIso?: string, nowRef?: Date): number | null {
  if (!dateIso) return null;
  const parts = dateIso.split('-').map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = nowRef ? new Date(nowRef.getFullYear(), nowRef.getMonth(), nowRef.getDate()) : new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDocExpiryMeta(dateIso?: string, nowRef?: Date): DocExpiryMeta | null {
  const days = daysUntilExpiry(dateIso, nowRef);
  if (days === null) return null;

  if (days < 0) {
    return {
      days,
      status: 'expired',
      label: `Expired ${Math.abs(days)}d ago`,
      ringPct: 1,
      colorHex: '#f43f5e',
      textClass: 'text-rose-600 dark:text-rose-400',
    };
  }
  if (days <= 30) {
    return {
      days,
      status: 'soon',
      label: days === 0 ? 'Expires today' : `${days}d left`,
      ringPct: Math.max(0.12, days / 180),
      colorHex: '#f59e0b',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (days <= 45) {
    return {
      days,
      status: 'upcoming',
      label: `${days}d left`,
      ringPct: Math.max(0.22, days / 180),
      colorHex: '#06b6d4',
      textClass: 'text-cyan-600 dark:text-cyan-400',
    };
  }
  return {
    days,
    status: 'ok',
    label: days > 365 ? `${Math.round(days / 30)}m left` : `${days}d left`,
    ringPct: Math.min(1, days / 365),
    colorHex: '#10b981',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  };
}

export function buildFolderSummaries(docs: OrganizedDocument[], baseFolders: string[], nowRef?: Date): FolderSummary[] {
  const set = new Set<string>(baseFolders);
  for (const d of docs) {
    if (d.folder.trim()) set.add(d.folder.trim());
  }
  const names = ['All', ...Array.from(set)];
  return names.map((name) => {
    const subset = name === 'All' ? docs : docs.filter((d) => d.folder === name);
    const expiringCount = subset.filter((d) => {
      const diff = daysUntilExpiry(d.expiryDate, nowRef);
      return diff !== null && diff <= 45;
    }).length;
    const lockedCount = subset.filter((d) => d.locked).length;
    const pal = getFolderPalette(name);
    return {
      name,
      count: subset.length,
      expiringCount,
      lockedCount,
      gradientClass: pal.gradientClass,
      tabColorHex: pal.tabColorHex,
      backClass: pal.backClass,
    };
  });
}

export function computeDocsSummary(docs: OrganizedDocument[], foldersCount: number, nowRef?: Date): DocsSummary {
  let expiringSoon = 0;
  let expired = 0;
  let locked = 0;
  const counts = new Map<DocumentCategory, number>();

  for (const d of docs) {
    if (d.locked) locked++;
    const diff = daysUntilExpiry(d.expiryDate, nowRef);
    if (diff !== null) {
      if (diff < 0) expired++;
      if (diff <= 45) expiringSoon++;
    }
    counts.set(d.category, (counts.get(d.category) || 0) + 1);
  }

  const total = docs.length;
  const categorySegments = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => {
      const theme = getCategoryTheme(category);
      return {
        category,
        labelShort: theme.labelShort,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
        colorHex: theme.accentHex,
      };
    });

  return {
    total,
    expiringSoon,
    expired,
    locked,
    foldersCount,
    categorySegments,
  };
}
