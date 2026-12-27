import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Activity,
  AudioLines,
  Bell,
  Box,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  Droplets,
  FileSearch,
  HeartPulse,
  Layers,
  LayoutGrid,
  LogIn,
  Menu,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Plus,
  Scale,
  Search,
  Settings,
  Sparkles,
  Sun,
  Users,
  Wallet,
  Waves,
} from 'lucide-react';
import type {
  BibleRow,
  BasicsInfo,
  BowelRow,
  CheckinRow,
  DoseRow,
  LeakRow,
  LifeCareSettings,
  LifeCareStore,
  MyMedRow,
  NoteRow,
  RecordRow,
  SedimentRow,
  TableName,
  UrineRow,
  WaterRow,
} from './lib/types';
import type { AccentPalette, LifeHubStore } from './lib/lifeTypes';
import { deleteRow, load, save, uid, upsertRow } from './lib/store';
import { buildSampleAllInOne, exportFullBackup, loadLifeHub, saveLifeHub } from './lib/lifeStore';
import { formatTime12, nowInKolkata } from './lib/calculations';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { ensureUserProfile, loadCloudWorkspaces, saveCloudWorkspace } from './lib/firebaseSync';
import { LifeCareLogo, SheetModal, UndoToast } from './components/UiPrimitives';
import { EntryFormModal, type EntryKind, type EntryModalState } from './components/EntryForms';
import { HomeView, type ScreenRoute } from './components/HomeView';
import { DiaryPanel } from './components/calm/DiaryPanel';
import { DashboardView } from './components/DashboardView';
import { SectionReportView } from './components/SectionReportView';
import { BladderReportsView, DiaryHistoryView, PatternsView } from './components/BladderViews';
import { InsightsView } from './components/InsightsView';
import { ReportHubView } from './components/ReportHubView';
import { RecordsView } from './components/RecordsView';
import { BibleView, EmergencyCardView, HealthChartsView, NotesView, RemindersView } from './components/MoreViews';
import { SettingsView } from './components/SettingsView';
import { OverviewView, type PillarKey } from './components/OverviewView';
import { FinanceView } from './components/FinanceView';
import { FamilyHealthView } from './components/FamilyHealthView';
import { PlannerView } from './components/PlannerView';
import { CalendarView } from './components/CalendarView';
import { CommandSearchModal } from './components/CommandSearch';
import { DocAnalyzerView } from './components/DocAnalyzerView';
import { DecisionLabView } from './components/DecisionLabView';
import { LayersStudioView } from './components/LayersStudioView';
import { ChatView } from './components/ChatView';
import { VoiceView } from './components/VoiceView';
import { Sanctuary3DView } from './components/Sanctuary3DView';
import { MeshDriftCanvas } from './components/MeshDriftCanvas';
import { EntryIconTile, PillarIconBadge } from './components/AppIcons';
import { OfflineIndicator, PWAInstallButton } from './components/PWAWidgets';
import { Dock } from './components/ui/avara-dock';
import { buildLifeNotices } from './lib/agenda';
import { evaluateAndNotify } from './lib/notifications';
import {
  dismissBackupNudgeForWeek,
  markBackupCompleted,
  shouldShowBackupNudge,
} from './lib/backupNudge';
import type { ParsedQuickAction } from './lib/quickLogParser';
import type { CalmLifeState } from './lib/calmLifeTypes';
import { loadCalmState, saveCalmState } from './lib/calmLifeStore';
import { CalmAppShell } from './components/calm/CalmAppShell';

export default function App() {
  const [store, setStore] = useState<LifeCareStore>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1') {
      const demo = buildSampleAllInOne();
      save(demo.lifecare);
      saveLifeHub(demo.lifehub);
      return demo.lifecare;
    }
    return load();
  });

  const [lifehub, setLifehub] = useState<LifeHubStore>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1') {
      return loadLifeHub();
    }
    return loadLifeHub();
  });

  const [pillar, setPillar] = useState<PillarKey>('overview');
  const [lcRoute, setLcRoute] = useState<ScreenRoute>('home');
  const [selectedDate, setSelectedDate] = useState(() => nowInKolkata().date);
  const [plusOpen, setPlusOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chatInitialRole, setChatInitialRole] = useState<string | undefined>(undefined);
  const [backupNudgeDismissed, setBackupNudgeDismissed] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const [entryModal, setEntryModal] = useState<EntryModalState | null>(null);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [pinLocked, setPinLocked] = useState(() => Boolean(load().settings.pin));
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const dirtyRef = useRef(false);
  const [uiMode, setUiMode] = useState<'calm' | 'classic'>('calm');
  const [calm, setCalm] = useState<CalmLifeState>(() =>
    loadCalmState(load().settings.name || 'Shibin')
  );

  // Apply theme & accent palette
  useEffect(() => {
    document.documentElement.setAttribute('data-palette', lifehub.palette || 'teal');
  }, [lifehub.palette]);

  useEffect(() => {
    const mode = store.settings.theme;
    const apply = (dark: boolean) => {
      document.documentElement.classList.toggle('dark', dark);
    };
    if (mode === 'dark') apply(true);
    else if (mode === 'light') apply(false);
    else {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches);
      const handler = (e: MediaQueryListEvent) => apply(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [store.settings.theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setToast((prev) => (prev?.undo ? prev : null));
  }, [pillar, lcRoute]);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.undo ? 7000 : 3500;
    const id = window.setTimeout(() => setToast(null), ms);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Ctrl+K / Cmd+K shortcut for global search + Escape to close alerts tray
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setBellOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!bellOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [bellOpen]);

  // Auth readiness gate & initial cloud sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        void (async () => {
          setCloudSyncing(true);
          try {
            await ensureUserProfile(nextUser);
            const cloud = await loadCloudWorkspaces(nextUser.uid);
            if (cloud.lifecare) {
              setStore(cloud.lifecare);
              save(cloud.lifecare);
            } else {
              await saveCloudWorkspace(nextUser.uid, 'lifecare', load());
            }
            if (cloud.lifehub) {
              setLifehub(cloud.lifehub);
              saveLifeHub(cloud.lifehub);
            } else {
              await saveCloudWorkspace(nextUser.uid, 'lifehub', loadLifeHub());
            }
            dirtyRef.current = false;
            setLastSyncedAt(formatTime12(nowInKolkata().hm));
          } catch (err) {
            console.error('Initial cloud sync failed:', err);
          } finally {
            setCloudSyncing(false);
          }
        })();
      }
    });
    return () => unsub();
  }, []);

  // Debounced background cloud sync after local edits (>= 1800ms)
  useEffect(() => {
    if (!dirtyRef.current || !authReady || !user?.uid || !user.emailVerified) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        setCloudSyncing(true);
        try {
          await Promise.all([
            saveCloudWorkspace(user.uid, 'lifecare', store),
            saveCloudWorkspace(user.uid, 'lifehub', lifehub),
          ]);
          dirtyRef.current = false;
          setLastSyncedAt(formatTime12(nowInKolkata().hm));
        } catch (err) {
          console.error('Cloud sync failed:', err);
        } finally {
          setCloudSyncing(false);
        }
      })();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [store, lifehub, authReady, user]);

  const commitStore = (next: LifeCareStore) => {
    dirtyRef.current = true;
    setStore(next);
    save(next);
  };

  const commitHub = (next: LifeHubStore) => {
    dirtyRef.current = true;
    setLifehub(next);
    saveLifeHub(next);
  };

  const showToast = (msg: string, undo?: () => void) => {
    setToast({ msg, undo });
  };

  const handleSignIn = async () => {
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        showToast('Signed in with Google');
      } else {
        showToast('Sign-in popup closed before finishing.');
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/popup-blocked') {
        showToast('Popup was blocked by your browser. Allow popups and try again.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast('This domain is not yet authorized for Google Sign-In in Firebase.');
        return;
      }
      console.error('Google Sign-In failed:', err);
      showToast('Could not complete Google Sign-In. Please try again.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setLastSyncedAt(null);
    showToast('Signed out from cloud sync');
  };

  const handleSyncNow = async () => {
    if (!user?.uid || !user.emailVerified) return;
    setCloudSyncing(true);
    try {
      await ensureUserProfile(user);
      await Promise.all([
        saveCloudWorkspace(user.uid, 'lifecare', store),
        saveCloudWorkspace(user.uid, 'lifehub', lifehub),
      ]);
      dirtyRef.current = false;
      setLastSyncedAt(formatTime12(nowInKolkata().hm));
      showToast('Synced to Firebase Cloud');
    } catch {
      showToast('Cloud push failed.');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handlePullCloud = async () => {
    if (!user?.uid || !user.emailVerified) return;
    setCloudSyncing(true);
    try {
      const cloud = await loadCloudWorkspaces(user.uid);
      if (cloud.lifecare) {
        setStore(cloud.lifecare);
        save(cloud.lifecare);
      }
      if (cloud.lifehub) {
        setLifehub(cloud.lifehub);
        saveLifeHub(cloud.lifehub);
      }
      dirtyRef.current = false;
      setLastSyncedAt(formatTime12(nowInKolkata().hm));
      showToast(cloud.lifecare || cloud.lifehub ? 'Pulled latest cloud data' : 'No cloud backup found yet');
    } catch {
      showToast('Could not pull from Firebase Cloud.');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleSaveEntry = (
    kind: EntryKind,
    row: UrineRow | LeakRow | BowelRow | DoseRow | WaterRow | CheckinRow,
    extra?: { unclassifyUrineId?: string; markMedTaken?: { medId: string; date: string } }
  ) => {
    let next = store;
    if (kind === 'urine' && extra?.unclassifyUrineId) {
      const earlier = next.data.me.urine.find((u) => u.id === extra.unclassifyUrineId);
      if (earlier) {
        next = upsertRow(next, 'urine', { ...earlier, cls: '', slot: null, slotHM: '' });
      }
    }
    next = upsertRow(next, kind, row as never);

    if (kind === 'dose' && extra?.markMedTaken) {
      const med = next.data.me.mymeds.find((m) => m.id === extra.markMedTaken?.medId);
      if (med) {
        const taken = Array.isArray(med.taken) ? med.taken : [];
        if (!taken.includes(extra.markMedTaken.date)) {
          next = upsertRow(next, 'mymeds', { ...med, taken: [...taken, extra.markMedTaken.date] });
        }
      }
    }

    commitStore(next);
    setEntryModal(null);
    showToast('Entry saved');
  };

  const handleDeleteRow = (table: TableName, id: string, label: string) => {
    const prevStore = store;
    const { next, removed } = deleteRow(store, table, id);
    if (!removed) return;
    commitStore(next);
    showToast(label, () => {
      commitStore(prevStore);
      setToast({ msg: 'Restored' });
    });
  };

  const openEdit = (kind: EntryKind, editId?: string, dateOverride?: string) => {
    setEntryModal({
      kind,
      editId,
      defaultDate: dateOverride || selectedDate,
    });
  };

  const toggleThemeQuick = () => {
    const nextTheme = store.settings.theme === 'light' ? 'dark' : 'light';
    commitStore({ ...store, settings: { ...store.settings, theme: nextTheme } });
  };

  const handleQuickSaveAction = (action: ParsedQuickAction) => {
    const now = nowInKolkata();
    const created = new Date().toISOString();
    if (action.kind === 'urine') {
      const next = upsertRow(store, 'urine', {
        id: uid(),
        created,
        when: now.when,
        ml: action.volume,
        cls: 'extra',
        slot: null,
        color: 'Pale Yellow',
        note: action.note || 'Logged via AI assistant',
      });
      commitStore(next);
      showToast(`Saved catheterisation (${action.volume} ml)`);
      return;
    }
    if (action.kind === 'water') {
      const next = upsertRow(store, 'water', {
        id: uid(),
        created,
        when: now.when,
        ml: action.volume,
        kind: action.drink || 'Water',
      });
      commitStore(next);
      showToast(`Saved ${action.volume} ml ${action.drink || 'water'}`);
      return;
    }
    if (action.kind === 'leak') {
      const next = upsertRow(store, 'leak', {
        id: uid(),
        created,
        when: now.when,
        level: action.level === 'Mild' ? 'Few drops' : action.level,
        note: 'Logged via AI assistant',
      });
      commitStore(next);
      showToast(`Saved ${action.level.toLowerCase()} leak entry`);
      return;
    }
    if (action.kind === 'bowel') {
      const next = upsertRow(store, 'bowel', {
        id: uid(),
        created,
        when: now.when,
        type: 'Formed',
        note: action.note || 'Logged via AI assistant',
      });
      commitStore(next);
      showToast('Saved bowel movement');
      return;
    }
    if (action.kind === 'finance') {
      const nextAccounts = lifehub.finance.accounts.map((a) => {
        if (a.id !== action.accountId) return a;
        const delta = action.txType === 'income' ? action.amount : -action.amount;
        return { ...a, balance: a.balance + delta };
      });
      commitHub({
        ...lifehub,
        finance: {
          ...lifehub.finance,
          accounts: nextAccounts,
          transactions: [
            ...lifehub.finance.transactions,
            {
              id: uid(),
              date: action.date,
              type: action.txType,
              amount: action.amount,
              category: action.category,
              accountId: action.accountId,
              note: action.note,
              created: new Date().toISOString(),
            },
          ],
        },
      });
      showToast(`Saved ${action.txType} entry`);
      return;
    }
    if (action.kind === 'task') {
      commitHub({
        ...lifehub,
        planner: {
          ...lifehub.planner,
          tasks: [
            {
              id: uid(),
              title: action.title,
              category: action.category,
              priority: action.priority,
              status: 'todo',
              done: false,
              created: now.date,
            },
            ...lifehub.planner.tasks,
          ],
        },
      });
      showToast(`Added task: ${action.title}`);
    }
  };

  const handleDownloadBackup = () => {
    const jsonStr = exportFullBackup(store, lifehub);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-backup-${nowInKolkata().date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupCompleted();
    setBackupNudgeDismissed(true);
    showToast('Complete backup JSON exported');
  };

  if (pinLocked && store.settings.pin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pinAttempt === store.settings.pin) {
              setPinLocked(false);
              setPinAttempt('');
              setPinError('');
            } else {
              setPinError('Incorrect PIN');
            }
          }}
          className="w-full max-w-[360px] rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h1 className="font-display text-xl font-bold">LifeOS Locked</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>Enter your PIN to open your personal hub.</p>
          <input
            type="password"
            inputMode="numeric"
            value={pinAttempt}
            onChange={(e) => setPinAttempt(e.target.value)}
            placeholder="PIN"
            autoFocus
            className="w-full min-h-[46px] px-3 rounded-xl border text-center text-lg tracking-widest tabular-nums"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          {pinError && <p className="text-xs" style={{ color: 'var(--leak)' }}>{pinError}</p>}
          <button type="submit" className="w-full min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Unlock
          </button>
        </form>
      </div>
    );
  }

  const primaryNavGroups: Array<{
    heading: string;
    items: Array<{ id: PillarKey; label: string; Icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      heading: 'Home',
      items: [
        { id: 'overview', label: 'Overview', Icon: LayoutGrid },
        { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
      ],
    },
    {
      heading: 'Life & Health',
      items: [
        { id: 'lifecare', label: 'LifeCare', Icon: Activity },
        { id: 'finance', label: 'Finance', Icon: Wallet },
        { id: 'family', label: 'Family Health', Icon: Users },
        { id: 'planner', label: 'Focus & Habits', Icon: CheckSquare },
      ],
    },
    {
      heading: 'AI Companion',
      items: [
        { id: 'chat', label: 'AI Chat', Icon: MessageSquareText },
        { id: 'voice', label: 'Live Voice', Icon: AudioLines },
      ],
    },
  ];

  const moreToolItems: Array<{ id: PillarKey; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'sanctuary', label: '3D Sanctuary', Icon: Box },
    { id: 'docs', label: 'Analyze Docs', Icon: FileSearch },
    { id: 'decide', label: 'Sort & Decide', Icon: Scale },
    { id: 'layers', label: 'Editable Layers', Icon: Layers },
  ];

  const isMoreToolActive = moreToolItems.some((item) => item.id === pillar);
  const toolsExpanded = moreToolsOpen || isMoreToolActive;

  const profileName = user?.displayName || store.settings.name || 'Shibin Kuriakose';
  const profileSub = user?.email || 'Local private diary';
  const profileInitials = profileName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'LO';

  const notices = buildLifeNotices(store, lifehub, nowInKolkata().when);

  // Evaluate opt-in local browser reminders cleanly without duplicate daily alerts
  useEffect(() => {
    void evaluateAndNotify(notices, nowInKolkata().date);
    const id = window.setInterval(() => {
      const n = buildLifeNotices(store, lifehub, nowInKolkata().when);
      void evaluateAndNotify(n, nowInKolkata().date);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [store, lifehub, notices]);

  const totalRecordCount =
    store.data.me.urine.length +
    store.data.me.water.length +
    store.data.me.leak.length +
    store.data.me.bowel.length +
    store.data.me.dose.length +
    lifehub.finance.transactions.length +
    lifehub.family.members.length +
    lifehub.planner.tasks.length;
  const showBackupNudge =
    !backupNudgeDismissed &&
    shouldShowBackupNudge(Boolean(user), totalRecordCount);

  const renderLifeCare = () => (
    <div className="space-y-4 animate-view">
      {uiMode === 'calm' ? (
        <DiaryPanel route={lcRoute} onNavigate={setLcRoute} store={store}
          selectedDate={selectedDate} onChangeDate={setSelectedDate} onLog={kind => openEdit(kind)} />
      ) : (
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'home', label: 'Home' },
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'report', label: 'Report & PDF' },
          { id: 'insights', label: 'Insights & AI' },
          { id: 'records', label: 'Records' },
        ].map((t) => {
          const active =
            lcRoute === t.id ||
            (t.id === 'report' && (lcRoute === 'bladder-reports' || lcRoute === 'patterns' || lcRoute === 'diary-history'));
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setLcRoute(t.id as ScreenRoute)}
              className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                color: active ? 'var(--accent-fg)' : 'var(--text)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      )}

      <div className={uiMode === 'calm' ? 'diary-page' : 'max-w-[680px]'} key={lcRoute}>
        {uiMode !== 'calm' && lcRoute === 'home' && (
          <HomeView
            store={store}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onNavigate={setLcRoute}
          />
        )}
        {lcRoute === 'dashboard' && (
          <DashboardView
            store={store}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onEdit={(k, id) => openEdit(k, id)}
            onDelete={handleDeleteRow}
          />
        )}
        {lcRoute === 'report' && (
          <ReportHubView
            store={store}
            onNavigate={setLcRoute}
            onToast={(m) => showToast(m)}
          />
        )}
        {(lcRoute === 'section-water' ||
          lcRoute === 'section-urine' ||
          lcRoute === 'section-medicine' ||
          lcRoute === 'section-leak' ||
          lcRoute === 'section-bowel') && (
          <SectionReportView
            section={lcRoute.replace('section-', '') as 'water' | 'urine' | 'medicine' | 'leak' | 'bowel'}
            store={store}
            selectedDate={selectedDate}
            onBack={() => setLcRoute('home')}
            onEdit={(k, id) => openEdit(k, id)}
            onDelete={handleDeleteRow}
            onSaveMed={(med: MyMedRow) => {
              commitStore(upsertRow(store, 'mymeds', med));
              showToast('Medicine saved');
            }}
            onDeleteMed={(id) => handleDeleteRow('mymeds', id, 'Medicine removed')}
            onToast={(m) => showToast(m)}
          />
        )}
        {lcRoute === 'bladder-reports' && (
          <BladderReportsView
            store={store}
            selectedDate={selectedDate}
            onBack={() => setLcRoute('report')}
            onNavigate={setLcRoute}
            onToast={(m) => showToast(m)}
          />
        )}
        {lcRoute === 'patterns' && <PatternsView store={store} onBack={() => setLcRoute('bladder-reports')} />}
        {lcRoute === 'diary-history' && (
          <DiaryHistoryView store={store} onBack={() => setLcRoute('report')} onEdit={(k, id, d) => openEdit(k, id, d)} />
        )}
        {lcRoute === 'insights' && (
          <InsightsView
            store={store}
            onBack={() => setLcRoute('home')}
            onToast={(m) => showToast(m)}
            onOpenDiaryChat={() => {
              setChatInitialRole('diary');
              setPillar('chat');
            }}
          />
        )}
        {lcRoute === 'records' && (
          <RecordsView
            store={store}
            onBack={() => setLcRoute('home')}
            onSaveRecord={(r: RecordRow) => commitStore(upsertRow(store, 'records', r))}
            onDeleteRecord={(id) => handleDeleteRow('records', id, 'Record deleted')}
            onSaveBasics={(b: BasicsInfo) => commitStore({ ...store, settings: { ...store.settings, basics: b } })}
            onToast={(m) => showToast(m)}
          />
        )}
        {lcRoute === 'reminders' && <RemindersView store={store} selectedDate={selectedDate} onBack={() => setLcRoute('home')} />}
        {lcRoute === 'notes' && (
          <NotesView
            store={store}
            onBack={() => setLcRoute('home')}
            onSaveNote={(n: NoteRow) => {
              commitStore(upsertRow(store, 'notes', n));
              showToast('Note saved');
            }}
            onDelete={handleDeleteRow}
          />
        )}
        {lcRoute === 'bible' && (
          <BibleView
            store={store}
            onBack={() => setLcRoute('home')}
            onSaveBible={(b: BibleRow) => {
              commitStore(upsertRow(store, 'bible', b));
              showToast('Reading saved');
            }}
            onDelete={handleDeleteRow}
          />
        )}
        {lcRoute === 'health-charts' && (
          <HealthChartsView
            initialDate={uiMode === 'calm' ? selectedDate : undefined}
            store={store}
            onBack={() => setLcRoute('home')}
            onSaveSediment={(sed: SedimentRow) => {
              commitStore(upsertRow(store, 'sediment', sed));
              showToast('Sediment entry saved');
            }}
            onDelete={handleDeleteRow}
          />
        )}
        {lcRoute === 'emergency' && <EmergencyCardView store={store} onBack={() => setLcRoute('home')} />}
      </div>
    </div>
  );

  const handleUpdateCalm = (updater: (prev: CalmLifeState) => CalmLifeState) => {
    setCalm((prev) => {
      const next = updater(prev);
      saveCalmState(next);
      dirtyRef.current = true;
      setLifehub((hub) => {
        const merged = { ...hub, calm: next };
        saveLifeHub(merged);
        return merged;
      });
      return next;
    });
  };

  const handleRestoreCalm = (snapshot: CalmLifeState) => {
    setCalm(snapshot);
    saveCalmState(snapshot);
    dirtyRef.current = true;
    setLifehub((hub) => {
      const merged = { ...hub, calm: snapshot };
      saveLifeHub(merged);
      return merged;
    });
  };

  const handlePatchLifeCare = (updater: (prev: LifeCareStore) => LifeCareStore) => {
    setStore((prev) => {
      const next = updater(prev);
      dirtyRef.current = true;
      save(next);
      return next;
    });
  };

  const handleRestoreLifeCare = (snapshot: LifeCareStore) => {
    dirtyRef.current = true;
    setStore(snapshot);
    save(snapshot);
  };

  const handleAddWaterGlass = () => {
    const now = nowInKolkata();
    const hm = now.hm;
    handleUpdateCalm((c) => {
      const nextGlasses = Math.min(c.waterGoalGlasses + 4, c.waterGlasses + 1);
      const nextHabits = c.habits.map((h) => {
        if (h.icon !== 'water') return h;
        const w = [...h.weekDone];
        if (nextGlasses >= c.waterGoalGlasses) w[6] = true;
        return { ...h, weekDone: w };
      });
      return { ...c, waterGlasses: nextGlasses, lastWaterTime: hm, habits: nextHabits };
    });
    // Also log 250ml directly into LifeCare water table!
    const nextStore = upsertRow(store, 'water', {
      id: uid(),
      created: new Date().toISOString(),
      when: now.when,
      ml: 250,
      kind: 'Water',
      note: 'Logged via Health water bottle',
    });
    commitStore(nextStore);
    showToast('Logged +250 ml water (synced with LifeCare)');
  };

  const handleUndoWaterGlass = () => {
    handleUpdateCalm((c) => ({ ...c, waterGlasses: Math.max(0, c.waterGlasses - 1) }));
    showToast('Removed 1 glass');
  };

  const isDarkMode =
    store.settings.theme === 'dark' ||
    (store.settings.theme === 'auto' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (uiMode === 'calm') {
    return (
      <MotionConfig reducedMotion="user">
        <CalmAppShell
          calm={calm}
          lifecare={store}
          selectedDate={selectedDate}
          user={user}
          cloudSyncing={cloudSyncing}
          lastSyncedAt={lastSyncedAt}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onToggleTheme={toggleThemeQuick}
          isDark={isDarkMode}
          onUpdateCalm={handleUpdateCalm}
          onRestoreCalm={handleRestoreCalm}
          onPatchLifeCare={handlePatchLifeCare}
          onRestoreLifeCare={handleRestoreLifeCare}
          onAddWaterGlass={handleAddWaterGlass}
          onUndoWaterGlass={handleUndoWaterGlass}
          onOpenEntry={(kind) => openEdit(kind)}
          onExportBackup={handleDownloadBackup}
          lifeCareContent={renderLifeCare()}
          toast={(m) => showToast(m)}
        />
        {entryModal && (
          <EntryFormModal
            modal={entryModal}
            store={store}
            onClose={() => setEntryModal(null)}
            onSaveRow={handleSaveEntry}
          />
        )}
        <UndoToast
          message={toast?.msg || null}
          canUndo={Boolean(toast?.undo)}
          onUndo={() => toast?.undo?.()}
          onDismiss={() => setToast(null)}
        />
        <OfflineIndicator />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen flex flex-col" style={{ color: 'var(--text)' }}>
      <div className="fixed bottom-4 left-4 z-50">
        <button
          type="button"
          onClick={() => setUiMode('calm')}
          className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-lg cursor-pointer"
        >
          ← Back to Calm View
        </button>
      </div>
      <MeshDriftCanvas />
      {/* Mobile Native App Bar (< md) & Desktop 3-Zone Header (md+) */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          backgroundColor: 'var(--nav-bg)',
          borderColor: 'var(--border)',
          boxShadow: '0 1px 0 rgba(255,255,255,0.06), 0 8px 24px -18px rgba(15,23,42,0.28)',
        }}
      >
        {/* Mobile App Bar */}
        <div className="md:hidden h-[52px] px-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            {pillar !== 'overview' ? (
              <button
                type="button"
                onClick={() => setPillar('overview')}
                aria-label="Back to Overview"
                className="min-h-[44px] min-w-[40px] px-1.5 rounded-xl flex items-center justify-center active:scale-95 transition-transform"
                style={{ color: 'var(--accent)' }}
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={2.5} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open all modules menu"
                className="min-h-[44px] min-w-[40px] rounded-xl flex items-center justify-center active:scale-95 transition-transform"
                style={{ color: 'var(--text)' }}
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => (pillar === 'overview' ? setMobileNavOpen(true) : setPillar('overview'))}
              className="flex items-center gap-2 min-w-0 text-left"
            >
              {pillar === 'overview' && <LifeCareLogo size={24} />}
              <span className="font-display text-[17px] font-bold tracking-tight truncate">
                {({
                  overview: 'LifeOS',
                  calendar: 'Calendar',
                  lifecare: 'LifeCare',
                  finance: 'Finance',
                  family: 'Family Health',
                  planner: 'Focus & Habits',
                  chat: 'AI Chat',
                  voice: 'Live Voice',
                  sanctuary: '3D Sanctuary',
                  docs: 'Analyze Docs',
                  decide: 'Sort & Decide',
                  layers: 'Editable Layers',
                  settings: 'Settings',
                } as Record<PillarKey, string>)[pillar]}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search everything"
              className="h-10 w-10 rounded-xl flex items-center justify-center active:scale-95"
              style={{ color: 'var(--muted)' }}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setBellOpen((prev) => !prev)}
              aria-label="Open reminders and alerts"
              aria-expanded={bellOpen}
              className="relative h-10 w-10 rounded-xl flex items-center justify-center active:scale-95"
              style={{
                backgroundColor: bellOpen ? 'var(--accent-soft)' : 'transparent',
                color: bellOpen ? 'var(--accent)' : 'var(--muted)',
              }}
            >
              <Bell className="w-[18px] h-[18px]" />
              {notices.length > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  {notices.length > 9 ? '9+' : notices.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label="Toggle light or dark theme"
              className="h-10 w-10 rounded-xl flex items-center justify-center active:scale-95"
              style={{ color: 'var(--muted)' }}
            >
              {store.settings.theme === 'light' ? (
                <Moon className="w-[18px] h-[18px]" style={{ color: '#4f46e5' }} />
              ) : (
                <Sun className="w-[18px] h-[18px]" style={{ color: '#f59e0b' }} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="All apps and modules"
              className="h-9 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 active:scale-95"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Apps</span>
            </button>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden md:flex max-w-7xl mx-auto h-16 px-6 items-center justify-between gap-5">
          {/* Left Zone: Desktop sidebar toggle + Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-9 w-9 rounded-lg items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/8"
              style={{ color: 'var(--muted)' }}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => setPillar('overview')}
              className="group flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <LifeCareLogo size={26} />
              <span className="font-display text-[17px] font-bold tracking-tight">LifeOS</span>
            </button>
          </div>

          {/* Center Zone: Sleek Command Search (Desktop) */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search everything"
            className="hidden md:flex flex-1 max-w-md h-10 px-3.5 rounded-xl border items-center justify-between gap-3 text-xs font-medium transition-all hover:border-[var(--accent)]"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
            }}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">Search diary, finance, family…</span>
            </span>
            <kbd
              className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono-num border"
              style={{
                backgroundColor: 'var(--card-elevated)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              ⌘K
            </kbd>
          </button>

          {/* Right Zone: Quiet Utilities + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton onInstalled={() => showToast('LifeOS installed on your device')} />

            {/* Grouped quiet icon rail */}
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-xl border"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label="Open reminders and alerts"
                aria-expanded={bellOpen}
                className="relative h-8 w-8 rounded-lg flex items-center justify-center transition-colors"
                style={{
                  backgroundColor: bellOpen ? 'var(--accent-soft)' : 'transparent',
                  color: bellOpen ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                <Bell className="w-4 h-4 transition-transform duration-200 hover:rotate-12" />
                {notices.length > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm"
                    style={{
                      backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    {notices.length > 9 ? '9+' : notices.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={toggleThemeQuick}
                aria-label="Toggle light or dark theme"
                className="h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden transition-colors"
                style={{ color: 'var(--muted)' }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={store.settings.theme === 'light' ? 'moon' : 'sun'}
                    initial={{ opacity: 0, rotate: -65, scale: 0.6 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 65, scale: 0.6 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-center justify-center"
                  >
                    {store.settings.theme === 'light' ? (
                      <Moon className="w-4 h-4" style={{ color: '#4f46e5' }} />
                    ) : (
                      <Sun className="w-4 h-4" style={{ color: '#f59e0b' }} />
                    )}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>

            {/* Subtle Account / Cloud Sync */}
            <button
              type="button"
              onClick={() => (user ? setPillar('settings') : void handleSignIn())}
              aria-label={user ? 'Cloud sync status' : 'Sign in with Google'}
              className="h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors"
              style={{
                backgroundColor: user ? 'var(--accent-soft)' : 'var(--card)',
                borderColor: user ? 'var(--accent)' : 'var(--border)',
                color: user ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {user ? <Cloud className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
              <span>{user ? (cloudSyncing ? 'Syncing' : 'Synced') : 'Sign in'}</span>
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => setPlusOpen(true)}
              className="flex h-9 px-3.5 rounded-xl text-xs font-semibold items-center gap-1.5 accent-btn"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Quick Log
            </button>
          </div>
        </div>

        {/* Shared Alerts Popover (Mobile + Desktop) */}
        <AnimatePresence>
          {bellOpen && (
            <motion.div
              ref={bellRef}
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              role="dialog"
              aria-label="Real-time alerts"
              className="absolute right-3 top-14 md:right-6 md:top-[66px] w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border shadow-2xl backdrop-blur-xl p-3 z-50 space-y-2"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold">Alerts &amp; reminders</span>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                  {notices.length} active
                </span>
              </div>
              {notices.length === 0 ? (
                <p className="text-xs px-1 py-4 text-center" style={{ color: 'var(--muted)' }}>
                  No active reminders right now.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {notices.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setPillar(n.targetPillar);
                        setBellOpen(false);
                      }}
                      className="w-full p-2.5 rounded-xl border text-left transition-colors"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-xs font-semibold leading-snug">{n.title}</div>
                      <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--muted)' }}>
                        {n.detail}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setPillar('calendar');
                  setBellOpen(false);
                }}
                className="w-full min-h-[38px] rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
              >
                Open Calendar
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Desktop Sidebar + Main Content */}
      <div className={`relative z-10 flex-1 w-full mx-auto flex ${pillar === 'sanctuary' ? '' : 'max-w-7xl'}`}>
        <aside
          aria-label="Workspace sections"
          className={`hidden md:flex flex-col shrink-0 border-r p-3 justify-between sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto transition-[width] duration-200 ${
            sidebarCollapsed ? 'w-[74px]' : 'w-60'
          }`}
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="space-y-4">
            {primaryNavGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                {!sidebarCollapsed && (
                  <div
                    className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--muted)' }}
                  >
                    {group.heading}
                  </div>
                )}
                {group.items.map(({ id, label }) => {
                  const active = pillar === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPillar(id)}
                      title={sidebarCollapsed ? label : undefined}
                      aria-label={label}
                      className={`group relative min-h-[44px] w-full rounded-xl flex items-center transition-colors text-left ${
                        sidebarCollapsed ? 'justify-center px-0' : 'px-2.5 gap-2.5'
                      } text-sm ${active ? 'font-semibold' : 'font-medium'}`}
                      style={{
                        color: active ? 'var(--text)' : 'var(--muted)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-rail"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            boxShadow: '0 6px 18px -10px var(--accent-glow)',
                          }}
                        />
                      )}
                      <span className="relative z-10">
                        <PillarIconBadge pillar={id} active={active} size="xs" />
                      </span>
                      {!sidebarCollapsed && <span className="truncate relative z-10">{label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* Collapsible More Tools Group */}
            <div className="space-y-1">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setMoreToolsOpen((prev) => !prev)}
                  aria-expanded={toolsExpanded}
                  className="w-full px-3 pb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider transition-colors hover:opacity-80"
                  style={{ color: 'var(--muted)' }}
                >
                  <span>More Tools</span>
                  {toolsExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              )}
              {(sidebarCollapsed || toolsExpanded) &&
                moreToolItems.map(({ id, label }) => {
                  const active = pillar === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPillar(id)}
                      title={sidebarCollapsed ? label : undefined}
                      aria-label={label}
                      className={`group relative min-h-[42px] w-full rounded-xl flex items-center transition-colors text-left ${
                        sidebarCollapsed ? 'justify-center px-0' : 'px-2.5 gap-2.5'
                      } text-sm ${active ? 'font-semibold' : 'font-medium'}`}
                      style={{
                        color: active ? 'var(--text)' : 'var(--muted)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-rail"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            boxShadow: '0 6px 18px -10px var(--accent-glow)',
                          }}
                        />
                      )}
                      <span className="relative z-10">
                        <PillarIconBadge pillar={id} active={active} size="xs" />
                      </span>
                      {!sidebarCollapsed && <span className="truncate relative z-10">{label}</span>}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="space-y-2 mt-4">
            <button
              type="button"
              onClick={() => setPillar('settings')}
              title={sidebarCollapsed ? 'Settings' : undefined}
              aria-label="Settings"
              className={`group relative min-h-[42px] w-full rounded-xl flex items-center transition-colors text-left ${
                sidebarCollapsed ? 'justify-center px-0' : 'px-2.5 gap-2.5'
              } text-sm ${pillar === 'settings' ? 'font-semibold' : 'font-medium'}`}
              style={{
                color: pillar === 'settings' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {pillar === 'settings' && (
                <motion.span
                  layoutId="sidebar-active-rail"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    boxShadow: '0 6px 18px -10px var(--accent-glow)',
                  }}
                />
              )}
              <span className="relative z-10">
                <PillarIconBadge pillar="settings" active={pillar === 'settings'} size="xs" />
              </span>
              {!sidebarCollapsed && <span className="truncate relative z-10">Settings</span>}
            </button>

            {/* Real Profile Footer Card */}
            <button
              type="button"
              onClick={() => setPillar('settings')}
              title={sidebarCollapsed ? profileName : 'Account & Settings'}
              className={`group w-full rounded-2xl border p-2.5 flex items-center transition-colors interactive-card ${
                sidebarCollapsed ? 'justify-center' : 'gap-2.5 text-left'
              }`}
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                style={{
                  backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                }}
              >
                {profileInitials}
              </span>
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{profileName}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {profileSub}
                  </div>
                </div>
              )}
            </button>
          </div>
        </aside>

        <main className={pillar === 'sanctuary' ? 'flex-1 min-w-0 p-0' : 'flex-1 min-w-0 px-3.5 sm:px-6 py-4 sm:py-5 pb-24 md:pb-10'}>
          <AnimatePresence mode="wait">
          <motion.div
            key={pillar}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
          {pillar === 'overview' && (
            <OverviewView
              lifecare={store}
              lifehub={lifehub}
              onSelectPillar={setPillar}
              onOpenLifeCareRoute={(r) => {
                setPillar('lifecare');
                setLcRoute(r as ScreenRoute);
              }}
              onQuickLogLifeCare={(k) => openEdit(k)}
              onOpenSearch={() => setSearchOpen(true)}
              showBackupNudge={showBackupNudge}
              onDownloadBackup={handleDownloadBackup}
              onDismissBackupNudge={() => {
                dismissBackupNudgeForWeek();
                setBackupNudgeDismissed(true);
              }}
              onToggleTask={(id) =>
                commitHub({
                  ...lifehub,
                  planner: {
                    ...lifehub.planner,
                    tasks: lifehub.planner.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
                  },
                })
              }
              onToggleHabitToday={(id) => {
                const today = nowInKolkata().date;
                commitHub({
                  ...lifehub,
                  planner: {
                    ...lifehub.planner,
                    habits: lifehub.planner.habits.map((h) => {
                      if (h.id !== id) return h;
                      const has = h.completedDates.includes(today);
                      return {
                        ...h,
                        completedDates: has
                          ? h.completedDates.filter((d) => d !== today)
                          : [...h.completedDates, today],
                      };
                    }),
                  },
                });
              }}
            />
          )}

          {pillar === 'lifecare' && renderLifeCare()}

          {pillar === 'finance' && (
            <FinanceView
              finance={lifehub.finance}
              onChange={(nextFin) => commitHub({ ...lifehub, finance: nextFin })}
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'family' && (
            <FamilyHealthView
              family={lifehub.family}
              onChange={(nextFam) => commitHub({ ...lifehub, family: nextFam })}
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'planner' && (
            <PlannerView
              planner={lifehub.planner}
              onChange={(nextPlan) => commitHub({ ...lifehub, planner: nextPlan })}
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'calendar' && (
            <CalendarView lifecare={store} lifehub={lifehub} />
          )}

          {pillar === 'chat' && (
            <ChatView
              lifecare={store}
              lifehub={lifehub}
              onToast={(m) => showToast(m)}
              initialRoleId={chatInitialRole}
              onConsumeInitialRole={() => setChatInitialRole(undefined)}
              onQuickSaveAction={handleQuickSaveAction}
            />
          )}

          {pillar === 'voice' && (
            <VoiceView
              lifecare={store}
              lifehub={lifehub}
              onToast={(m) => showToast(m)}
              onQuickSaveAction={handleQuickSaveAction}
            />
          )}

          {pillar === 'sanctuary' && (
            <Sanctuary3DView
              lifecare={store}
              lifehub={lifehub}
              onExit={() => setPillar('overview')}
            />
          )}

          {pillar === 'docs' && (
            <DocAnalyzerView
              userId={user?.emailVerified ? user.uid : null}
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'decide' && (
            <DecisionLabView
              onAddFinanceTx={(tx) =>
                commitHub({
                  ...lifehub,
                  finance: {
                    ...lifehub.finance,
                    transactions: [tx, ...lifehub.finance.transactions],
                  },
                })
              }
              onAddTask={(task) =>
                commitHub({
                  ...lifehub,
                  planner: {
                    ...lifehub.planner,
                    tasks: [task, ...lifehub.planner.tasks],
                  },
                })
              }
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'layers' && (
            <LayersStudioView
              userId={user?.emailVerified ? user.uid : null}
              onToast={(m) => showToast(m)}
            />
          )}

          {pillar === 'settings' && (
            <SettingsView
              store={store}
              lifehub={lifehub}
              user={user}
              authReady={authReady}
              cloudSyncing={cloudSyncing}
              lastSyncedAt={lastSyncedAt}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSyncNow={handleSyncNow}
              onPullCloud={handlePullCloud}
              onUpdateSettings={(nextS: LifeCareSettings) => commitStore({ ...store, settings: nextS })}
              onUpdatePalette={(p: AccentPalette) => commitHub({ ...lifehub, palette: p })}
              onReplaceAll={(nextLc, nextHub) => {
                commitStore(nextLc);
                if (nextHub) commitHub(nextHub);
              }}
              onToast={(m) => showToast(m)}
            />
          )}
          </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Floating Mobile Dock Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none flex justify-center px-2"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)' }}
      >
        <div className="pointer-events-auto w-full flex justify-center">
          <Dock
            items={[
              {
                id: 'overview',
                label: 'Overview',
                icon: <LayoutGrid className="w-full h-full" strokeWidth={2.1} />,
                isActive: pillar === 'overview',
                onClick: () => setPillar('overview'),
              },
              {
                id: 'lifecare',
                label: 'LifeCare',
                icon: <HeartPulse className="w-full h-full text-emerald-500 dark:text-emerald-400" strokeWidth={2.1} />,
                badge: notices.filter((n) => n.targetPillar === 'lifecare').length || undefined,
                isActive: pillar === 'lifecare',
                onClick: () => setPillar('lifecare'),
              },
              {
                id: 'finance',
                label: 'Finance',
                icon: <Wallet className="w-full h-full text-sky-500 dark:text-sky-400" strokeWidth={2.1} />,
                isActive: pillar === 'finance',
                onClick: () => setPillar('finance'),
              },
              {
                id: 'quick-log',
                label: 'Quick Log',
                icon: <Plus className="w-full h-full" strokeWidth={2.5} />,
                highlight: true,
                onClick: () => setPlusOpen(true),
              },
              {
                id: 'family',
                label: 'Family',
                icon: <Users className="w-full h-full text-violet-500 dark:text-violet-400" strokeWidth={2.1} />,
                isActive: pillar === 'family',
                onClick: () => setPillar('family'),
              },
              {
                id: 'chat',
                label: 'AI Chat',
                icon: <Sparkles className="w-full h-full text-amber-500 dark:text-amber-400" strokeWidth={2.1} />,
                isActive: pillar === 'chat',
                onClick: () => setPillar('chat'),
              },
            ]}
          />
        </div>
      </nav>

      {/* Quick Log Sheet */}
      <SheetModal open={plusOpen} title="Quick log" onClose={() => setPlusOpen(false)}>
        <div className="space-y-3">
          <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>LifeCare Diary</p>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { kind: 'urine' as EntryKind, label: 'Catheterisation' },
              { kind: 'leak' as EntryKind, label: 'Leak' },
              { kind: 'bowel' as EntryKind, label: 'Bowel movement' },
              { kind: 'dose' as EntryKind, label: 'Medicine dose' },
              { kind: 'water' as EntryKind, label: 'Drink' },
              { kind: 'checkin' as EntryKind, label: 'Day check-in' },
            ].map(({ kind, label }) => (
              <motion.button
                key={kind}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setPlusOpen(false);
                  openEdit(kind);
                }}
                className="group min-h-[64px] p-3 rounded-2xl border flex items-center gap-3 text-left transition-colors"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <EntryIconTile kind={kind} />
                <span className="text-xs sm:text-sm font-semibold">{label}</span>
              </motion.button>
            ))}
          </div>
          <div className="pt-2 border-t grid grid-cols-2 gap-2" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('docs');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              Analyze Docs
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('decide');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              Sort &amp; Decide
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('layers');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              Editable Layers
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('planner');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--finance)' }}
            >
              Focus &amp; Habits
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('chat');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              <MessageSquareText className="w-4 h-4" />
              AI Chat
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('voice');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              <AudioLines className="w-4 h-4" />
              Live Voice
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('sanctuary');
              }}
              className="col-span-2 min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              <Box className="w-4 h-4" />
              Open 3D Sanctuary
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusOpen(false);
                setPillar('calendar');
              }}
              className="col-span-2 min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
            >
              <CalendarDays className="w-4 h-4" />
              Open Calendar
            </button>
          </div>
        </div>
      </SheetModal>

      <EntryFormModal modal={entryModal} store={store} onClose={() => setEntryModal(null)} onSaveRow={handleSaveEntry} />

      {/* Mobile All Features & Workspace Navigation Sheet */}
      <SheetModal open={mobileNavOpen} title="All Features & Modules" onClose={() => setMobileNavOpen(false)}>
        <div className="space-y-4">
          {primaryNavGroups.map((group) => (
            <div key={group.heading} className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider px-0.5" style={{ color: 'var(--muted)' }}>
                {group.heading}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {group.items.map(({ id, label }) => {
                  const active = pillar === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPillar(id);
                        setMobileNavOpen(false);
                      }}
                      className="min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors active:scale-[0.98]"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      <PillarIconBadge pillar={id} active={active} size="xs" />
                      <span className="text-xs font-semibold truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider px-0.5" style={{ color: 'var(--muted)' }}>
              More Tools
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moreToolItems.map(({ id, label }) => {
                const active = pillar === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPillar(id);
                      setMobileNavOpen(false);
                    }}
                    className="min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors active:scale-[0.98]"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    <PillarIconBadge pillar={id} active={active} size="xs" />
                    <span className="text-xs font-semibold truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => {
                setPillar('settings');
                setMobileNavOpen(false);
              }}
              className="flex-1 min-h-[46px] px-3 rounded-xl border flex items-center gap-2.5 text-left active:scale-[0.98]"
              style={{
                backgroundColor: pillar === 'settings' ? 'var(--accent-soft)' : 'var(--card-elevated)',
                borderColor: pillar === 'settings' ? 'var(--accent)' : 'var(--border)',
                color: pillar === 'settings' ? 'var(--accent)' : 'var(--text)',
              }}
            >
              <PillarIconBadge pillar="settings" active={pillar === 'settings'} size="xs" />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">Settings &amp; Cloud</div>
                <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                  {user ? (cloudSyncing ? 'Syncing…' : 'Cloud synced') : 'Backup, PIN & theme'}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setPlusOpen(true);
              }}
              className="min-h-[46px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 accent-btn"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Quick Log
            </button>
          </div>
        </div>
      </SheetModal>

      <CommandSearchModal
        open={searchOpen}
        lifecare={store}
        lifehub={lifehub}
        onClose={() => setSearchOpen(false)}
        onJump={(nextPillar, nextRoute) => {
          setPillar(nextPillar);
          if (nextRoute) setLcRoute(nextRoute as ScreenRoute);
        }}
      />

      <UndoToast
        message={toast?.msg || null}
        canUndo={Boolean(toast?.undo)}
        onUndo={() => toast?.undo?.()}
        onDismiss={() => setToast(null)}
      />
      <OfflineIndicator />
    </div>
    </MotionConfig>
  );
}
