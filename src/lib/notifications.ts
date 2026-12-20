import type { LifeNotice } from './agenda';

export interface NotificationPrefs {
  enabled: boolean;
  careAlerts: boolean;
  billsAndVaccines: boolean;
}

const PREFS_KEY = 'lifeos_notify_prefs_v1';
const SENT_KEY = 'lifeos_notify_sent_v1';

const DEFAULT_PREFS: NotificationPrefs = {
  enabled: false,
  careAlerts: true,
  billsAndVaccines: true,
};

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFS;
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      careAlerts: parsed.careAlerts !== false,
      billsAndVaccines: parsed.billsAndVaccines !== false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendLocalNotification(title: string, body: string, tag?: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: tag || 'lifeos-reminder',
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag: tag || 'lifeos-reminder',
    });
    return true;
  } catch {
    return false;
  }
}

function getSentMap(): Record<string, string> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(SENT_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

function saveSentMap(map: Record<string, string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SENT_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

/**
 * Evaluates active LifeOS notices and fires at most one notification per notice ID per day.
 */
export async function evaluateAndNotify(
  notices: LifeNotice[],
  today: string,
  prefs: NotificationPrefs = loadNotificationPrefs()
): Promise<number> {
  if (!prefs.enabled) return 0;
  if (getBrowserNotificationPermission() !== 'granted') return 0;

  const eligible = notices.filter((n) => {
    if (n.kind === 'care') return prefs.careAlerts;
    if (n.kind === 'bill' || n.kind === 'vaccine') return prefs.billsAndVaccines;
    return false;
  });

  if (eligible.length === 0) return 0;
  const sent = getSentMap();
  let fired = 0;

  for (const notice of eligible.slice(0, 2)) {
    const key = `${today}:${notice.id}`;
    if (sent[key]) continue;
    const ok = await sendLocalNotification(`LifeOS · ${notice.title}`, notice.detail, key);
    if (ok) {
      sent[key] = new Date().toISOString();
      fired++;
    }
  }

  if (fired > 0) {
    // Keep only recent keys from last 14 entries
    const pruned: Record<string, string> = {};
    for (const [k, v] of Object.entries(sent).slice(-20)) {
      pruned[k] = v;
    }
    saveSentMap(pruned);
  }

  return fired;
}
