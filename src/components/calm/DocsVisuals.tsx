import React, { useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import {
  Award,
  Car,
  CreditCard,
  FileText,
  GraduationCap,
  HeartPulse,
  IdCard,
  Landmark,
  Laptop,
  Lock,
  MailOpen,
  Receipt,
  RotateCw,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import docsVaultHeroImg from '../../assets/images/docs_vault_hero_1797851170696.jpg';
import type { OrganizedDocument } from '../../lib/calmLifeTypes';
import {
  getCategoryTheme,
  getDocExpiryMeta,
  type DocIconKind,
  type DocsSummary,
  type FolderSummary,
} from '../../lib/docsHelpers';
import { AnimatedNumber, ProgressRing } from './CalmPrimitives';

export function DocCategoryIcon({ kind, className = 'w-4 h-4' }: { kind: DocIconKind; className?: string }) {
  switch (kind) {
    case 'identity':
      return <IdCard className={className} />;
    case 'medical':
      return <HeartPulse className={className} />;
    case 'bank':
      return <Landmark className={className} />;
    case 'card':
      return <CreditCard className={className} />;
    case 'insurance':
      return <ShieldCheck className={className} />;
    case 'vehicle':
      return <Car className={className} />;
    case 'device':
      return <Laptop className={className} />;
    case 'warranty':
      return <Award className={className} />;
    case 'education':
      return <GraduationCap className={className} />;
    case 'family':
      return <Users className={className} />;
    case 'letter':
      return <MailOpen className={className} />;
    case 'receipt':
      return <Receipt className={className} />;
    default:
      return <FileText className={className} />;
  }
}

/** Editorial 3D Docs Vault hero banner with floating layered glass folio stack & live KPIs. */
export function DocsVaultHeroBanner({ summary }: { summary: DocsSummary }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/70 dark:border-slate-800 min-h-[225px] sm:min-h-[250px] flex items-end shadow-xl shadow-indigo-950/15 dark:shadow-black/45 group">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-teal-950">
        {!imgFailed && (
          <motion.img
            src={docsVaultHeroImg}
            alt="Translucent glass document folios with colorful sapphire, teal, violet, and amber dividers"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            initial={{ scale: 1.09, opacity: 0.72 }}
            animate={{ scale: 1.02, opacity: 1 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full object-cover object-[50%_46%]"
          />
        )}
      </div>

      {/* Measured contrast scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/50 to-slate-950/18"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-indigo-950/75 via-transparent to-teal-950/45"
      />

      {/* Ambient prismatic drifting motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="animate-pollen absolute top-10 left-[48%] w-1.5 h-1.5 rounded-full bg-cyan-200/70" />
        <span
          className="animate-pollen absolute top-16 left-[64%] w-1.5 h-1.5 rounded-full bg-violet-200/70"
          style={{ animationDelay: '1.6s' }}
        />
        <span
          className="animate-pollen absolute top-9 left-[78%] w-1 h-1 rounded-full bg-amber-200/75"
          style={{ animationDelay: '3.1s' }}
        />
      </div>

      {/* Decorative 3D floating folio stack (desktop top-right corner, clear of text) */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:flex items-center justify-center absolute top-5 right-10 w-56 h-32"
        style={{ perspective: 900 }}
      >
        <div
          className="relative w-32 h-22 transition-transform duration-500 ease-out group-hover:-translate-y-1.5"
          style={{ transformStyle: 'preserve-3d', transform: 'rotateX(14deg) rotateY(-16deg)' }}
        >
          <div
            className="absolute inset-0"
            style={{ transform: 'translateZ(-32px) translateX(-34px) translateY(8px) rotate(-14deg)' }}
          >
            <motion.div
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="w-full h-full rounded-2xl bg-gradient-to-br from-violet-400/80 to-fuchsia-500/70 backdrop-blur-sm border border-white/35 shadow-xl"
            />
          </div>
          <div
            className="absolute inset-0"
            style={{ transform: 'translateZ(-16px) translateX(30px) translateY(6px) rotate(11deg)' }}
          >
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
              className="w-full h-full rounded-2xl bg-gradient-to-br from-teal-300/80 to-cyan-500/70 backdrop-blur-sm border border-white/40 shadow-xl"
            />
          </div>
          <div className="absolute inset-0" style={{ transform: 'translateZ(10px)' }}>
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
              className="w-full h-full rounded-2xl bg-gradient-to-br from-white/45 via-sky-200/35 to-indigo-300/45 backdrop-blur-md border border-white/55 shadow-2xl p-3 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="w-7 h-1.5 rounded-full bg-white/85" />
                <ShieldCheck className="w-4 h-4 text-emerald-200" />
              </div>
              <div className="space-y-1.5">
                <span className="block h-1.5 w-3/4 rounded-full bg-white/70" />
                <span className="block h-1.5 w-1/2 rounded-full bg-white/45" />
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Foreground Copy + Live Glass KPIs */}
      <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-lg">
          <div className="text-xs font-medium text-cyan-200 mb-1">
            Personal archive &amp; 3D vault
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-medium text-white leading-tight">
            Every important paper, neatly layered.
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90">
            Tilt cards to inspect depth, flip for file details, and track renewal dates across every folder.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none">
              <AnimatedNumber value={summary.total} />
            </div>
            <div className="mt-1 text-[11px] text-sky-200 whitespace-nowrap">Records</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div
              className={`font-mono-num text-xl sm:text-2xl font-bold leading-none ${
                summary.expired > 0 ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              <AnimatedNumber value={summary.expiringSoon} />
            </div>
            <div className="mt-1 text-[11px] text-amber-100 whitespace-nowrap">Due ≤45d</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-violet-300">
              <AnimatedNumber value={summary.locked} />
            </div>
            <div className="mt-1 text-[11px] text-violet-100 whitespace-nowrap">Locked</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.26, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-emerald-300">
              <AnimatedNumber value={summary.foldersCount} />
            </div>
            <div className="mt-1 text-[11px] text-emerald-100 whitespace-nowrap">Folders</div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/** Colorful animated category distribution bar showing vault balance. */
export function DocsCategoryBar({ summary }: { summary: DocsSummary }) {
  if (summary.categorySegments.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-800 dark:text-slate-100">Archive distribution</span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          {summary.categorySegments.slice(0, 5).map((seg) => (
            <span key={seg.category} className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.colorHex }}
                aria-hidden="true"
              />
              <span className="text-slate-700 dark:text-slate-200 font-medium">{seg.labelShort}</span>
              <span>{seg.count}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5 p-0.5">
        {summary.categorySegments.map((seg, i) => (
          <motion.div
            key={seg.category}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            style={{
              width: `${Math.max(5, seg.pct)}%`,
              backgroundColor: seg.colorHex,
              transformOrigin: 'left center',
            }}
            title={`${seg.category}: ${seg.count} (${seg.pct}%)`}
            className="h-full rounded-full progress-shimmer"
          />
        ))}
      </div>
    </div>
  );
}

/** Tactile 3D angled folder carousel with raised folder tabs & peeking paper sheets. */
export function Folder3DCarousel({
  folders,
  activeFolder,
  onSelect,
}: {
  folders: FolderSummary[];
  activeFolder: string;
  onSelect: (folder: string) => void;
}) {
  return (
    <div
      className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pt-3 pb-2 px-1"
      style={{ perspective: 900 }}
      role="tablist"
      aria-label="Document folders"
    >
      {folders.map((f) => {
        const isActive = activeFolder === f.name;
        return (
          <motion.button
            key={f.name}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(f.name)}
            whileHover={{ y: -5, rotateX: 8, scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 24 }}
            className="group relative shrink-0 w-[132px] h-[84px] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-2xl"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Active soft halo */}
            {isActive && (
              <motion.span
                layoutId="docsActiveFolderHalo"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="absolute -inset-1 rounded-[18px] bg-gradient-to-r from-sky-400/35 via-indigo-400/35 to-teal-400/35 blur-xs pointer-events-none"
              />
            )}

            {/* Back folder tab */}
            <span
              aria-hidden="true"
              className={`absolute left-0 -top-2 h-4 w-14 rounded-t-xl ${f.backClass} opacity-95`}
            />
            <span
              aria-hidden="true"
              className={`absolute inset-0 rounded-2xl ${f.backClass} shadow-md`}
            />

            {/* Peeking crisp white paper sheets inside the folder */}
            <span
              aria-hidden="true"
              className="absolute inset-x-2.5 top-1.5 h-6 rounded-t-lg bg-white/85 dark:bg-slate-200/80 shadow-xs transition-transform duration-300 ease-out group-hover:-translate-y-2.5 group-hover:rotate-[-2deg]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-3.5 top-2 h-5 rounded-t-lg bg-sky-50/90 transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:rotate-[2deg]"
            />

            {/* Front glossy 3D folder flap */}
            <div
              className={`absolute inset-x-0 bottom-0 top-3.5 rounded-2xl bg-gradient-to-br ${f.gradientClass} px-3.5 py-2.5 flex flex-col justify-between shadow-lg border border-white/25 transition-transform duration-300 ease-out ${
                isActive ? 'ring-2 ring-white/80' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-white truncate">{f.name}</span>
                {f.lockedCount > 0 && <Lock className="w-3 h-3 text-white/85 shrink-0" />}
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/90 tabular-nums">
                <span>
                  {f.count} {f.count === 1 ? 'doc' : 'docs'}
                </span>
                {f.expiringCount > 0 && (
                  <span className="font-semibold text-amber-100">{f.expiringCount}!</span>
                )}
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}

/** Interactive 3D perspective-tilt & Y-axis flipping document card with holographic sheen. */
export function DocCard3D({
  doc,
  idx,
  isHidden,
  onToggleUnlock,
  confirmDeleteId,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  doc: OrganizedDocument;
  idx: number;
  isHidden: boolean;
  onToggleUnlock: () => void;
  confirmDeleteId: string | null;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const theme = getCategoryTheme(doc.category);
  const expiryMeta = getDocExpiryMeta(doc.expiryDate);

  // Smooth compositor-only pointer tilt
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const rotateY = useSpring(0, { stiffness: 280, damping: 24 });
  const rotateX = useSpring(0, { stiffness: 280, damping: 24 });
  const glareX = useSpring(50, { stiffness: 240, damping: 26 });
  const glareY = useSpring(50, { stiffness: 240, damping: 26 });
  const glareOpacity = useSpring(0, { stiffness: 220, damping: 26 });
  const glareBg = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22), transparent 68%)`;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mouseX.set(px);
    mouseY.set(py);
    rotateY.set((px - 0.5) * 12);
    rotateX.set((0.5 - py) * 10);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handleLeave = () => {
    rotateY.set(0);
    rotateX.set(0);
    glareOpacity.set(0);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.96 }}
      transition={{ duration: 0.34, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: 1100 }}
      className="h-full"
    >
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative h-full min-h-[214px] w-full"
      >
        <div className={`flip-card-inner h-full ${flipped ? 'is-flipped' : ''}`}>
          {/* ===== FRONT FACE ===== */}
          <div className="flip-card-face h-full rounded-3xl bg-white dark:bg-[#131c31] border border-slate-200/80 dark:border-slate-800 shadow-lg shadow-slate-900/5 dark:shadow-black/35 overflow-hidden flex flex-col justify-between relative">
            {/* Vibrant category 3D top spine bar */}
            <div className={`h-1.5 w-full bg-gradient-to-r ${theme.spineClass}`} aria-hidden="true" />

            {/* Cursor-tracked glass specular sheen */}
            <motion.div
              aria-hidden="true"
              style={{ background: glareBg, opacity: glareOpacity }}
              className="pointer-events-none absolute inset-0 z-10"
            />

            <div className="relative z-20 p-5 flex-1 flex flex-col justify-between gap-3">
              {/* Top Row: Icon tile + Title + Expiry ring */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <motion.div
                    whileHover={{ scale: 1.09, rotate: -4 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${theme.gradientClass} shadow-md flex items-center justify-center shrink-0`}
                  >
                    <DocCategoryIcon kind={theme.kind} className="w-5 h-5" />
                  </motion.div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {doc.title}
                    </h3>
                    <p className={`text-[11px] font-medium truncate ${theme.textClass}`}>
                      {theme.labelShort}
                      <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400 font-normal">{doc.folder}</span>
                    </p>
                  </div>
                </div>

                {expiryMeta ? (
                  <ProgressRing
                    value={expiryMeta.ringPct}
                    max={1}
                    size={42}
                    stroke={4}
                    color={expiryMeta.colorHex}
                  >
                    <span className={`font-mono-num text-[10px] font-bold ${expiryMeta.textClass}`}>
                      {expiryMeta.status === 'expired'
                        ? '!'
                        : expiryMeta.days > 99
                          ? `${Math.round(expiryMeta.days / 30)}m`
                          : `${expiryMeta.days}d`}
                    </span>
                  </ProgressRing>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleUnlock}
                    disabled={!doc.locked}
                    aria-label={doc.locked ? (isHidden ? 'Unlock private details' : 'Lock private details') : 'Document unlocked'}
                    className={`p-2 rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                      doc.locked
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 hover:bg-amber-100'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  >
                    {isHidden ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* Body preview or 3D Vault Lock shutter */}
              {isHidden ? (
                <button
                  type="button"
                  onClick={onToggleUnlock}
                  className={`w-full rounded-2xl border border-amber-200/70 dark:border-amber-900/50 ${theme.softBgClass} px-3.5 py-3 text-left flex items-center gap-2.5 transition-transform hover:scale-[1.01] cursor-pointer`}
                >
                  <span className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                    Private vault locked · tap to unlock details
                  </span>
                </button>
              ) : (
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {doc.notes ? (
                    <p className="line-clamp-2 leading-relaxed">{doc.notes}</p>
                  ) : (
                    <p className="text-slate-400 dark:text-slate-500">Flip card to view metadata and actions.</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                    {expiryMeta && (
                      <span className={`font-medium ${expiryMeta.textClass}`}>
                        {expiryMeta.label}
                      </span>
                    )}
                    {expiryMeta && doc.renewalReminder && (
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    )}
                    {doc.renewalReminder && (
                      <span className="text-slate-500 dark:text-slate-400">
                        Renew {doc.renewalReminder}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Footer controls */}
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400 tabular-nums">Added {doc.createdAt}</span>
                <div className="flex items-center gap-1.5">
                  {doc.locked && expiryMeta && (
                    <button
                      type="button"
                      onClick={onToggleUnlock}
                      aria-label={isHidden ? 'Unlock private details' : 'Lock private details'}
                      className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                    >
                      {isHidden ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    aria-label={`Flip ${doc.title} card for details`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCw className="w-3 h-3" />
                    Flip
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ===== BACK FACE (3D flipped metadata & actions) ===== */}
          <div className="flip-card-face flip-card-back h-full rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border border-white/15 shadow-2xl overflow-hidden flex flex-col justify-between">
            <div className={`h-1.5 w-full bg-gradient-to-r ${theme.spineClass}`} aria-hidden="true" />
            <div className="p-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-cyan-200 truncate">{doc.category}</span>
                <button
                  type="button"
                  onClick={() => setFlipped(false)}
                  aria-label={`Flip ${doc.title} card back to front`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  Front
                </button>
              </div>

              <div className="space-y-1.5 text-xs text-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Folder</span>
                  <span className="font-medium">{doc.folder}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Expiry</span>
                  <span className="font-mono-num font-medium">{doc.expiryDate || 'None set'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Renewal</span>
                  <span className="font-mono-num font-medium">{doc.renewalReminder || 'None set'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">File</span>
                  <span className="truncate max-w-[155px] font-medium">
                    {doc.fileName
                      ? `${doc.fileName}${doc.fileSizeKb ? ` · ${doc.fileSizeKb} KB` : ''}`
                      : 'Metadata only'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={onToggleUnlock}
                disabled={!doc.locked}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 disabled:text-slate-500 font-medium cursor-pointer disabled:cursor-default"
              >
                {isHidden ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {doc.locked ? (isHidden ? 'Unlock' : 'Lock') : 'Unlocked'}
              </button>

              {confirmDeleteId === doc.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onConfirmDelete}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={onCancelDelete}
                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onRequestDelete}
                  className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Animated 3D floating folio illustration for empty Docs filter states. */
export function DocsEmpty3D({ text }: { text: string }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center text-center gap-4">
      <div style={{ perspective: 700 }} aria-hidden="true">
        <div
          className="relative w-28 h-20"
          style={{ transformStyle: 'preserve-3d', transform: 'rotateX(14deg) rotateY(-18deg)' }}
        >
          <div
            className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500/40 to-violet-500/40 border border-white/25 animate-float-gentle"
            style={{ transform: 'translateZ(-16px) translateX(10px) translateY(8px)' }}
          />
          <div
            className="absolute inset-0 rounded-2xl bg-gradient-to-br from-sky-400/50 to-teal-400/45 border border-white/30 animate-float-gentle"
            style={{ transform: 'translateZ(-4px) translateX(4px) translateY(3px)', animationDelay: '0.35s' }}
          />
          <div
            className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/85 to-slate-100/80 dark:from-slate-800 dark:to-slate-900 border border-slate-200/80 dark:border-slate-700 shadow-xl flex items-center justify-center animate-float-gentle"
            style={{ transform: 'translateZ(10px)', animationDelay: '0.7s' }}
          >
            <FileText className="w-7 h-7 text-indigo-500 dark:text-cyan-400" />
          </div>
        </div>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">{text}</p>
    </div>
  );
}
