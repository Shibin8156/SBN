import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { Bell, Check, Cloud, Download, LogIn, LogOut, Monitor, Moon, Plus, RefreshCw, Sun, Trash2, Upload } from 'lucide-react';
import type { LifeCareSettings, LifeCareStore, ThemeMode } from '../lib/types';
import type { AccentPalette, LifeHubStore } from '../lib/lifeTypes';
import { formatTime12, nowInKolkata } from '../lib/calculations';
import { buildSampleAllInOne, clearAllBackup, exportFullBackup, importAnyBackup } from '../lib/lifeStore';
import { daysSinceLastBackup, markBackupCompleted } from '../lib/backupNudge';
import {
  getBrowserNotificationPermission,
  loadNotificationPrefs,
  requestNotificationPermission,
  saveNotificationPrefs,
  sendLocalNotification,
  type NotificationPrefs,
} from '../lib/notifications';
import { DragClockPicker } from './DragClockPicker';
import { DisclaimerBanner, SheetModal } from './UiPrimitives';
import { PWAInstallCard } from './PWAWidgets';

export function SettingsView({
  store,
  lifehub,
  user,
  authReady,
  cloudSyncing,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onSyncNow,
  onPullCloud,
  onUpdateSettings,
  onUpdatePalette,
  onReplaceAll,
  onToast,
}: {
  store: LifeCareStore;
  lifehub: LifeHubStore;
  user: User | null;
  authReady: boolean;
  cloudSyncing: boolean;
  lastSyncedAt: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onPullCloud: () => Promise<void>;
  onUpdateSettings: (next: LifeCareSettings) => void;
  onUpdatePalette: (p: AccentPalette) => void;
  onReplaceAll: (lifecare: LifeCareStore, lifehub?: LifeHubStore) => void;
  onToast: (msg: string) => void;
}) {
  const s = store.settings;
  const [name, setName] = useState(s.name);
  const [waterGoal, setWaterGoal] = useState(String(s.waterGoal));
  const [targetH, setTargetH] = useState(String(s.targetH));
  const [maxMl, setMaxMl] = useState(String(s.maxMl));
  const [dosesPerDay, setDosesPerDay] = useState(String(s.dosesPerDay));
  const [quickVols, setQuickVols] = useState(s.quickVolumes.join(', '));
  const [pin, setPin] = useState(s.pin);

  const [slotEditIdx, setSlotEditIdx] = useState<number | null>(null);
  const [slotTime, setSlotTime] = useState('07:00');
  const [confirmClear, setConfirmClear] = useState(false);
  const [notifyPrefs, setNotifyPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [notifyPerm, setNotifyPerm] = useState(() => getBrowserNotificationPermission());
  const backupAgeDays = daysSinceLastBackup();

  const saveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedVols = quickVols
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((v) => v > 0);
    onUpdateSettings({
      ...s,
      name: name.trim(),
      waterGoal: Math.max(200, Number(waterGoal) || 2000),
      targetH: Math.max(1, Number(targetH) || 4),
      maxMl: Math.max(100, Number(maxMl) || 450),
      dosesPerDay: Math.max(0, Number(dosesPerDay) || 0),
      quickVolumes: parsedVols.length > 0 ? parsedVols : [150, 200, 250, 300, 350, 400],
      pin: pin.trim(),
    });
    onToast('Settings saved');
  };

  const handleExport = () => {
    const jsonStr = exportFullBackup(store, lifehub);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-backup-${nowInKolkata().date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupCompleted();
    onToast('Complete backup JSON exported');
  };

  const toggleAlerts = async () => {
    if (!notifyPrefs.enabled) {
      const perm = await requestNotificationPermission();
      setNotifyPerm(perm);
      if (perm !== 'granted') {
        onToast(
          perm === 'unsupported'
            ? 'Browser notifications are not supported on this device.'
            : 'Please allow notifications in your browser settings to enable reminders.'
        );
        return;
      }
      const next = { ...notifyPrefs, enabled: true };
      setNotifyPrefs(next);
      saveNotificationPrefs(next);
      onToast('Local reminders enabled');
    } else {
      const next = { ...notifyPrefs, enabled: false };
      setNotifyPrefs(next);
      saveNotificationPrefs(next);
      onToast('Local reminders paused');
    }
  };

  const sendTestAlert = async () => {
    let perm = notifyPerm;
    if (perm !== 'granted') {
      perm = await requestNotificationPermission();
      setNotifyPerm(perm);
    }
    if (perm !== 'granted') {
      onToast('Notification permission not granted');
      return;
    }
    const ok = await sendLocalNotification(
      'LifeOS · Reminder test',
      'Your local care, bill, and vaccine alerts are working properly.',
      'lifeos-test-alert'
    );
    onToast(ok ? 'Test notification sent' : 'Could not display test notification');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      const restored = importAnyBackup(parsed);
      onReplaceAll(restored.lifecare, restored.lifehub);
      onToast(restored.lifehub ? 'Complete LifeOS backup imported' : 'LifeCare backup imported');
    } catch {
      onToast('Could not read backup JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5 animate-view">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings &amp; Backup</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Theme, accent colours, LifeCare routine schedule, PIN lock &amp; full JSON backups
        </p>
      </div>
      <DisclaimerBanner compact />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
          {/* Install App (PWA) */}
          <PWAInstallCard onToast={onToast} />

          {/* Appearance & Accent Palette */}
          <section className="rounded-2xl border p-5 space-y-4 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div>
              <h2 className="text-sm font-semibold mb-2">Appearance</h2>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'auto' as ThemeMode, label: 'Auto', Icon: Monitor },
                  { id: 'light' as ThemeMode, label: 'Light', Icon: Sun },
                  { id: 'dark' as ThemeMode, label: 'Dark', Icon: Moon },
                ]).map(({ id, label, Icon }) => {
                  const active = s.theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...s, theme: id })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${active ? 'accent-btn border-transparent' : ''}`}
                      style={
                        active
                          ? undefined
                          : {
                              backgroundColor: 'var(--card-elevated)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }
                      }
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold mb-2">Accent Colour</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {([
                  { id: 'teal', label: 'Clinical Teal', grad: 'linear-gradient(135deg, #0f766e 0%, #06b6d4 100%)' },
                  { id: 'ocean', label: 'Sapphire Ocean', grad: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)' },
                  { id: 'indigo', label: 'Electric Indigo', grad: 'linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)' },
                  { id: 'forest', label: 'Forest Green', grad: 'linear-gradient(135deg, #1d7347 0%, #10b981 100%)' },
                  { id: 'amber', label: 'Warm Amber', grad: 'linear-gradient(135deg, #d97706 0%, #ea580c 100%)' },
                  { id: 'coral', label: 'Sunset Coral', grad: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)' },
                ] as const).map((p) => {
                  const active = lifehub.palette === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdatePalette(p.id)}
                      className="min-h-[46px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-all interactive-card"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-full shrink-0 shadow-sm ring-2 ring-white/40"
                          style={{ background: p.grad }}
                        />
                        <span className="truncate">{p.label}</span>
                      </span>
                      {active && <Check className="w-4 h-4 shrink-0" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Catheterisation schedule times */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Catheterisation schedule ({s.routine.length}/8)</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>Keep 3 to 8 scheduled times</p>
              </div>
              {s.routine.length < 8 && (
                <button
                  type="button"
                  onClick={() => {
                    setSlotEditIdx(-1);
                    setSlotTime('12:00');
                  }}
                  className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                >
                  <Plus className="w-4 h-4" />
                  Add time
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {s.routine.map((hm, idx) => (
                <div
                  key={hm + idx}
                  className="flex items-center gap-1 rounded-xl border pl-3 pr-1 py-1"
                  style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSlotEditIdx(idx);
                      setSlotTime(hm);
                    }}
                    className="min-h-[36px] text-xs font-semibold tabular-nums"
                  >
                    {formatTime12(hm)}
                  </button>
                  {s.routine.length > 3 && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ ...s, routine: s.routine.filter((_, i) => i !== idx) })}
                      aria-label={`Remove ${formatTime12(hm)}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Local Browser Alerts */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Local Care &amp; Bill Reminders
              </h2>
              <span className="text-[11px] font-semibold" style={{ color: notifyPrefs.enabled && notifyPerm === 'granted' ? 'var(--dose)' : 'var(--muted)' }}>
                {notifyPerm === 'unsupported'
                  ? 'Unsupported'
                  : notifyPrefs.enabled && notifyPerm === 'granted'
                    ? 'Active'
                    : 'Off'}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              Optional browser alerts when a catheterisation gap passes {s.targetH}h, a bill is unpaid, or a family vaccine is overdue. Checked locally on this device.
            </p>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyPrefs.careAlerts}
                  onChange={(e) => {
                    const next = { ...notifyPrefs, careAlerts: e.target.checked };
                    setNotifyPrefs(next);
                    saveNotificationPrefs(next);
                  }}
                  className="accent-[var(--accent)] rounded"
                />
                <span>Catheterisation gap alerts (&gt; {s.targetH}h target)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyPrefs.billsAndVaccines}
                  onChange={(e) => {
                    const next = { ...notifyPrefs, billsAndVaccines: e.target.checked };
                    setNotifyPrefs(next);
                    saveNotificationPrefs(next);
                  }}
                  className="accent-[var(--accent)] rounded"
                />
                <span>Unpaid monthly bills &amp; due family vaccines</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => void toggleAlerts()}
                className="min-h-[42px] px-3 rounded-xl text-xs font-semibold accent-btn"
              >
                {notifyPrefs.enabled && notifyPerm === 'granted' ? 'Pause reminders' : 'Enable reminders'}
              </button>
              <button
                type="button"
                onClick={() => void sendTestAlert()}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                Send test notification
              </button>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          {/* Targets & PIN */}
          <form onSubmit={saveGeneral} className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="text-sm font-semibold">Profile, Targets &amp; PIN</h2>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Your name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Daily water goal (ml)</label>
                <input type="number" value={waterGoal} onChange={(e) => setWaterGoal(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Target gap (hours)</label>
                <input type="number" step="0.5" value={targetH} onChange={(e) => setTargetH(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Max comfortable ml</label>
                <input type="number" value={maxMl} onChange={(e) => setMaxMl(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Doses per day</label>
                <input type="number" value={dosesPerDay} onChange={(e) => setDosesPerDay(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              </div>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Quick volume presets (ml, comma separated)</label>
              <input type="text" value={quickVols} onChange={(e) => setQuickVols(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>PIN lock (leave empty to turn off)</label>
              <input type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Optional 4-digit PIN" className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
              Save settings
            </button>
          </form>

          {/* Cloud Sync & Google Account */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Firebase Cloud Sync
              </h2>
              {lastSyncedAt && (
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                  Synced {lastSyncedAt}
                </span>
              )}
            </div>
            {!authReady ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>Checking account session...</p>
            ) : user ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{user.displayName || 'Signed-in User'}</div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--leak)' }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void onSyncNow()}
                    className="min-h-[42px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                    {cloudSyncing ? 'Syncing...' : 'Push to Cloud'}
                  </button>
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void onPullCloud()}
                    className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    Pull from Cloud
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Sign in with Google to back up and sync your LifeCare diary, Finance ledger, Family records, saved doc analyses, and editable SVG layers privately in Firestore.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <LogIn className="w-4 h-4" />
                  Sign in with Google
                </button>
              </div>
            )}
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Each signed-in Google account can only read and write its own private Firestore documents under strict security rules.
            </p>
          </section>

          {/* Backup & Storage */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="text-sm font-semibold">Local Backup &amp; Storage</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              LifeCare stays under <code className="font-mono-num">lifecare_v2</code> and LifeOS modules under <code className="font-mono-num">lifehub_v1</code>. You can import either a LifeCare-only JSON backup or a full LifeOS JSON backup.
            </p>
            <p className="text-[11px] font-medium" style={{ color: backupAgeDays === null || backupAgeDays >= 7 ? 'var(--urine)' : 'var(--dose)' }}>
              {backupAgeDays === null
                ? 'No JSON backup exported from this browser yet.'
                : backupAgeDays === 0
                  ? 'Last JSON backup exported today.'
                  : `Last JSON backup exported ${backupAgeDays} day${backupAgeDays === 1 ? '' : 's'} ago.`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={handleExport} className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5" style={{ borderColor: 'var(--border)' }}>
                <Download className="w-4 h-4" />
                Export JSON
              </button>
              <label className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                <Upload className="w-4 h-4" />
                Import JSON
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const demo = buildSampleAllInOne();
                  onReplaceAll(demo.lifecare, demo.lifehub);
                  onToast('Sample all-in-one data loaded');
                }}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-medium"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                Load sample data
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-medium"
                style={{ borderColor: 'var(--border)', color: 'var(--leak)' }}
              >
                Clear all data
              </button>
            </div>
          </section>
        </div>
      </div>

      <SheetModal open={slotEditIdx !== null} title="Schedule time" onClose={() => setSlotEditIdx(null)}>
        <div className="space-y-4">
          <DragClockPicker value={slotTime} onChange={setSlotTime} label="Routine catheterisation time" />
          <div className="flex gap-2">
            <button type="button" onClick={() => setSlotEditIdx(null)} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
            <button
              type="button"
              onClick={() => {
                const next = s.routine.slice();
                if (slotEditIdx === -1) next.push(slotTime);
                else if (slotEditIdx !== null) next[slotEditIdx] = slotTime;
                next.sort();
                onUpdateSettings({ ...s, routine: next.slice(0, 8) });
                setSlotEditIdx(null);
              }}
              className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Save time
            </button>
          </div>
        </div>
      </SheetModal>

      <SheetModal open={confirmClear} title="Clear all data?" onClose={() => setConfirmClear(false)}>
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            This removes all LifeCare, Finance, Family Health, and Planner entries from this browser. Export a JSON backup first if needed.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirmClear(false)} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
            <button
              type="button"
              onClick={() => {
                const clean = clearAllBackup();
                onReplaceAll(clean.lifecare, clean.lifehub);
                setConfirmClear(false);
                onToast('All local entries cleared');
              }}
              className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--leak)', color: '#fff' }}
            >
              Clear everything
            </button>
          </div>
        </div>
      </SheetModal>
    </div>
  );
}
