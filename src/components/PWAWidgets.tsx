import React, { useState } from 'react';
import { CheckCircle2, Download, MoreVertical, PlusSquare, Share, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';
import { SheetModal } from './UiPrimitives';

export function PWAInstallButton({ onInstalled }: { onInstalled?: () => void }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install().then((ok) => {
            if (ok) onInstalled?.();
          });
        }}
        aria-label="Install LifeOS app"
        className="min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 accent-btn shrink-0"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          aria-label="Install on iPhone or iPad"
          className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Install</span>
        </button>

        <SheetModal open={showGuide} title="Install LifeOS on iPhone / iPad" onClose={() => setShowGuide(false)}>
          <div className="space-y-4 text-sm">
            <p style={{ color: 'var(--muted)' }}>
              Safari doesn&apos;t show a popup install button, so add LifeOS to your home screen in two taps:
            </p>
            <ol className="space-y-3">
              <li className="flex items-start gap-3 p-3 rounded-xl border" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                <Share className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <span>
                  Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-xl border" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                <PlusSquare className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl text-sm font-semibold accent-btn"
            >
              Got it
            </button>
          </div>
        </SheetModal>
      </>
    );
  }

  return null;
}

export function PWAInstallCard({ onToast }: { onToast?: (msg: string) => void }) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  return (
    <section
      className="rounded-2xl border p-5 space-y-3 glass-surface"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
            style={{ backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)' }}
          >
            <Smartphone className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Install on Phone or Desktop</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {isInstalled
                ? 'Running as an installed app'
                : 'Add LifeOS to your home screen for full-screen access and offline use'}
            </p>
          </div>
        </div>
      </div>

      {isInstalled ? (
        <div
          className="p-3 rounded-xl border flex items-center gap-2 text-xs font-medium"
          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          LifeOS is installed on this device.
        </div>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={() => {
            void install().then((ok) => {
              if (ok) onToast?.('LifeOS installed');
            });
          }}
          className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 accent-btn"
        >
          <Download className="w-4 h-4" />
          Install LifeOS App
        </button>
      ) : isIOS ? (
        <div
          className="p-3.5 rounded-xl border space-y-2 text-xs leading-relaxed"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
            <Share className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            Install in Safari (iPhone / iPad)
          </div>
          <p>
            1. Open this link in <strong>Safari</strong> (not inside another app).<br />
            2. Tap the <strong>Share</strong> icon in the toolbar.<br />
            3. Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.
          </p>
        </div>
      ) : (
        <div
          className="p-3.5 rounded-xl border space-y-2 text-xs leading-relaxed"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
            <MoreVertical className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            {isAndroid ? 'Install in Chrome (Android)' : 'Install from your browser menu'}
          </div>
          <p>
            {isAndroid ? (
              <>
                1. Open this link in <strong>Chrome</strong> (not an in-app browser).<br />
                2. Tap the <strong>⋮ menu</strong> (top right).<br />
                3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </>
            ) : (
              <>
                Use your browser&apos;s address bar install icon or menu (<strong>Install app</strong> / <strong>Add to Home screen</strong>). On phones, open the published link in Chrome (Android) or Safari (iPhone).
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
      style={{ backgroundColor: '#d97706' }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Offline — saved diary stays available
    </div>
  );
}
