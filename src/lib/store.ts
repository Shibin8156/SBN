import type {
  LifeCareSettings,
  LifeCareStore,
  LifeCareTables,
  TableName,
  UrineRow,
} from './types';

export const STORAGE_KEY = 'lifecare_v2';

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12);
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultSettings(): LifeCareSettings {
  return {
    theme: 'dark',
    pin: '',
    name: 'Shibin Kuriakose',
    waterGoal: 2000,
    routine: ['07:00', '11:00', '15:00', '19:00', '23:00'],
    targetH: 4,
    maxMl: 450,
    dosesPerDay: 2,
    quickVolumes: [150, 200, 250, 300, 350, 400],
    basics: {
      condition: 'T7 paraplegia · Intermittent catheterisation',
      injuryDate: '',
      bloodGroup: '',
      allergies: '',
      medicines: '',
      doctors: '',
      catheterType: 'Clean intermittent catheter',
      emergencyContact: '',
    },
    onboarded: true,
  };
}

export function emptyTables(): LifeCareTables {
  return {
    urine: [],
    water: [],
    leak: [],
    bowel: [],
    dose: [],
    mymeds: [],
    checkin: [],
    records: [],
    sediment: [],
    notes: [],
    bible: [],
  };
}

export function emptyStore(): LifeCareStore {
  return {
    settings: defaultSettings(),
    data: {
      me: emptyTables(),
    },
    profile: 'me',
  };
}

export function normalizeStore(raw: unknown): LifeCareStore {
  const base = emptyStore();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (obj.settings && typeof obj.settings === 'object') {
    const s = obj.settings as Partial<LifeCareSettings>;
    const def = base.settings;
    base.settings = {
      ...def,
      ...s,
      theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'auto' ? s.theme : def.theme,
      waterGoal: Number(s.waterGoal) > 0 ? Number(s.waterGoal) : def.waterGoal,
      targetH: Number(s.targetH) > 0 ? Number(s.targetH) : def.targetH,
      maxMl: Number(s.maxMl) > 0 ? Number(s.maxMl) : def.maxMl,
      dosesPerDay: Number(s.dosesPerDay) >= 0 ? Number(s.dosesPerDay) : def.dosesPerDay,
      routine: Array.isArray(s.routine) && s.routine.length >= 3 ? s.routine.slice(0, 8) : def.routine,
      quickVolumes: Array.isArray(s.quickVolumes) && s.quickVolumes.length > 0
        ? s.quickVolumes.map(Number).filter((n) => n > 0)
        : def.quickVolumes,
      basics: {
        ...def.basics,
        ...(s.basics && typeof s.basics === 'object' ? s.basics : {}),
      },
    };
  }

  const dataObj = obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : null;
  const meObj = dataObj && dataObj.me && typeof dataObj.me === 'object'
    ? (dataObj.me as Record<string, unknown>)
    : (obj as Record<string, unknown>);

  const tables = emptyTables();
  (Object.keys(tables) as TableName[]).forEach((key) => {
    const arr = meObj[key];
    if (Array.isArray(arr)) {
      (tables[key] as unknown[]) = arr
        .filter((item) => item && typeof item === 'object')
        .map((item) => {
          const r = item as Record<string, unknown>;
          return {
            ...r,
            id: typeof r.id === 'string' && r.id ? r.id : uid(),
            created: typeof r.created === 'string' && r.created ? r.created : new Date().toISOString(),
            _u: typeof r._u === 'number' ? r._u : Date.now(),
          };
        });
    }
  });

  base.data.me = tables;
  return base;
}

export function load(): LifeCareStore {
  try {
    if (typeof localStorage === 'undefined') return emptyStore();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

export function save(store: LifeCareStore): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function rows<K extends TableName>(store: LifeCareStore, table: K): LifeCareTables[K] {
  try {
    const list = store?.data?.me?.[table];
    return Array.isArray(list) ? list : ([] as LifeCareTables[K]);
  } catch {
    return [] as LifeCareTables[K];
  }
}

export function upsertRow<K extends TableName>(
  store: LifeCareStore,
  table: K,
  row: LifeCareTables[K][number]
): LifeCareStore {
  const nowMs = Date.now();
  const nextRow = { ...row, _u: nowMs };
  const list = rows(store, table);
  const idx = list.findIndex((r) => r.id === row.id);
  const nextList = idx >= 0
    ? list.map((r, i) => (i === idx ? nextRow : r))
    : [...list, nextRow];
  return {
    ...store,
    data: {
      ...store.data,
      me: {
        ...store.data.me,
        [table]: nextList,
      },
    },
  };
}

export function deleteRow<K extends TableName>(
  store: LifeCareStore,
  table: K,
  id: string
): { next: LifeCareStore; removed: LifeCareTables[K][number] | null } {
  const list = rows(store, table);
  const removed = list.find((r) => r.id === id) ?? null;
  const nextList = list.filter((r) => r.id !== id);
  return {
    removed,
    next: {
      ...store,
      data: {
        ...store.data,
        me: {
          ...store.data.me,
          [table]: nextList,
        },
      },
    },
  };
}

export function findSlotConflict(
  urineList: UrineRow[],
  dateKey: string,
  slotIndex: number,
  excludeId?: string
): UrineRow | null {
  return (
    urineList.find(
      (r) =>
        !r.total &&
        r.id !== excludeId &&
        r.when.slice(0, 10) === dateKey &&
        r.cls === 'routine' &&
        r.slot === slotIndex
    ) ?? null
  );
}
