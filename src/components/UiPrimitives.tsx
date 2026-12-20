import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, Undo2, X } from 'lucide-react';
import { LifeCareBrandMark } from './AppIcons';

export function LifeCareLogo({ size = 28 }: { size?: number }) {
  return <LifeCareBrandMark size={size} />;
}

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <p
      className={`text-xs leading-snug flex items-center gap-2 ${compact ? 'py-1' : 'px-3.5 py-2.5 rounded-xl border glass-surface'}`}
      style={{
        color: 'var(--muted)',
        borderColor: compact ? undefined : 'var(--border)',
        backgroundColor: compact ? undefined : 'var(--card)',
      }}
    >
      <Info className="w-3.5 h-3.5 shrink-0 opacity-75" />
      <span>Personal diary only — not medical advice. Share recorded numbers with your doctor.</span>
    </p>
  );
}

export function SheetModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="sheet-panel"
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 390, damping: 32 }}
            className="w-full max-w-[620px] max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border p-5 pt-3 sm:pt-5 shadow-2xl glass-surface"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)',
            }}
          >
            <div aria-hidden="true" className="sm:hidden w-10 h-1 rounded-full mx-auto mb-3 opacity-60" style={{ backgroundColor: 'var(--border-strong)' }} />
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06, rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                transition={{ duration: 0.18 }}
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card-elevated)', color: 'var(--muted)' }}
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function UndoToast({
  message,
  canUndo,
  onUndo,
  onDismiss,
}: {
  message: string | null;
  canUndo?: boolean;
  onUndo?: () => void;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key="undo-toast"
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-8 z-50 w-[calc(100%-28px)] max-w-[540px] flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-2xl glass-surface"
          style={{
            backgroundColor: 'var(--card-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
          role="status"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <CheckCircle2 className="w-4 h-4" />
            </span>
            <span className="text-sm font-medium truncate">{message}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canUndo && onUndo && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={onUndo}
                className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 accent-btn"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </motion.button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors"
              style={{ color: 'var(--muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
