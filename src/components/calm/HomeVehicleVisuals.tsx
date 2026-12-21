import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Droplets,
  Flame,
  Fuel,
  ShieldCheck,
  Tv,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import homeHeroImg from '../../assets/images/home_hero_interior_1797820177988.jpg';
import vehicleHeroImg from '../../assets/images/vehicle_hero_road_1797820178655.jpg';
import type {
  ApplianceVisualTheme,
  ExpiryMeta,
  HomeSummary,
  VehicleTotals,
} from '../../lib/homeVehicleHelpers';
import { AnimatedNumber, ProgressRing } from './CalmPrimitives';

/** Editorial sunlit home hero banner with Ken-Burns zoom and live Home KPIs. */
export function HomeHeroBanner({ summary }: { summary: HomeSummary }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/70 dark:border-slate-800 min-h-[210px] sm:min-h-[235px] flex items-end shadow-lg shadow-amber-950/10 dark:shadow-black/35">
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-900 via-teal-900 to-amber-900">
        {!imgFailed && (
          <motion.img
            src={homeHeroImg}
            alt="Sunlit modern living room interior with indoor plants"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            initial={{ scale: 1.08, opacity: 0.7 }}
            animate={{ scale: 1.01, opacity: 1 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full object-cover object-center"
          />
        )}
      </div>

      {/* Measured contrast scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-950/65 via-transparent to-amber-950/40"
      />

      {/* Ambient drifting sunlight dust motes (kept subtle in top open sky/window zone) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="animate-pollen absolute top-10 left-[55%] w-1.5 h-1.5 rounded-full bg-amber-200/70" />
        <span
          className="animate-pollen absolute top-16 left-[72%] w-1 h-1 rounded-full bg-emerald-200/70"
          style={{ animationDelay: '1.8s' }}
        />
        <span
          className="animate-pollen absolute top-8 left-[84%] w-1.5 h-1.5 rounded-full bg-amber-100/60"
          style={{ animationDelay: '3.2s' }}
        />
      </div>

      <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-lg">
          <div className="text-xs font-medium text-emerald-200 mb-1">
            Home sanctuary &amp; upkeep
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-medium text-white leading-tight">
            Keep every room running smoothly.
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90">
            Warranties, service contacts, power notes, and improvement plans in one calm space.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none">
              <AnimatedNumber value={summary.totalAppliances} />
            </div>
            <div className="mt-1 text-[11px] text-emerald-200 whitespace-nowrap">Appliances</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-amber-300">
              <AnimatedNumber value={summary.expiringSoon} />
            </div>
            <div className="mt-1 text-[11px] text-amber-100 whitespace-nowrap">Due / Alert</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white flex items-center gap-2.5"
          >
            <ProgressRing
              value={summary.doneIdeas}
              max={Math.max(1, summary.totalIdeas)}
              size={34}
              stroke={4}
              color="#34d399"
              trackColor="rgba(255,255,255,0.22)"
            >
              <span className="font-mono-num text-[9px] font-bold text-white">
                {summary.ideasPct}%
              </span>
            </ProgressRing>
            <div>
              <div className="font-mono-num text-sm font-bold leading-none">
                {summary.doneIdeas}/{summary.totalIdeas}
              </div>
              <div className="mt-1 text-[11px] text-emerald-100 whitespace-nowrap">Ideas</div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/** Editorial coastal-road Vehicle hero banner with slow parallax & animated road line. */
export function VehicleHeroBanner({
  vehicleCount,
  totalFuel,
  totalRepair,
  alertCount,
}: {
  vehicleCount: number;
  totalFuel: number;
  totalRepair: number;
  alertCount: number;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/70 dark:border-slate-800 min-h-[210px] sm:min-h-[235px] flex items-end shadow-lg shadow-blue-950/15 dark:shadow-black/40">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-amber-950">
        {!imgFailed && (
          <motion.img
            src={vehicleHeroImg}
            alt="Blue-silver SUV overlooking a coastal highway at sunset"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            initial={{ scale: 1.09, x: -8, opacity: 0.72 }}
            animate={{ scale: 1.01, x: 0, opacity: 1 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full object-cover object-[50%_72%]"
          />
        )}
      </div>

      {/* Measured contrast scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/48 to-slate-950/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/70 via-transparent to-amber-950/35"
      />

      {/* Subtle animated highway dash shimmer across the bottom edge */}
      <svg
        viewBox="0 0 600 10"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-2 w-full opacity-55"
      >
        <line
          x1="0"
          y1="5"
          x2="600"
          y2="5"
          stroke="#fbbf24"
          strokeWidth="2"
          strokeDasharray="18 18"
          className="animate-path-flow"
        />
      </svg>

      <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-lg">
          <div className="text-xs font-medium text-amber-200 mb-1">
            Garage &amp; road readiness
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-medium text-white leading-tight">
            Ready for every mile ahead.
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90">
            Insurance, pollution checks, service logs, tyre care, and fuel history at a glance.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none">
              <AnimatedNumber value={vehicleCount} />
            </div>
            <div className="mt-1 text-[11px] text-sky-200 whitespace-nowrap">
              {vehicleCount === 1 ? 'Vehicle' : 'Vehicles'}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-amber-300">
              $<AnimatedNumber value={Math.round(totalFuel)} />
            </div>
            <div className="mt-1 text-[11px] text-amber-100 whitespace-nowrap">Fuel spent</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.35 }}
            className="rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2.5 text-white"
          >
            <div
              className={`font-mono-num text-xl sm:text-2xl font-bold leading-none ${
                alertCount > 0 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              $<AnimatedNumber value={Math.round(totalRepair)} />
            </div>
            <div className="mt-1 text-[11px] text-slate-200 whitespace-nowrap">
              {alertCount > 0 ? `Repairs · ${alertCount}!` : 'Repairs'}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/** Colorful icon tile matched to the appliance category. */
export function ApplianceIconTile({ theme }: { theme: ApplianceVisualTheme }) {
  const Icon =
    theme.kind === 'climate'
      ? Wind
      : theme.kind === 'kitchen'
      ? Droplets
      : theme.kind === 'laundry'
      ? Flame
      : theme.kind === 'power'
      ? Zap
      : theme.kind === 'media'
      ? Tv
      : Wrench;

  return (
    <motion.span
      whileHover={{ scale: 1.08, rotate: -4 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${theme.tileClass} shadow-md flex items-center justify-center shrink-0`}
    >
      <Icon className="w-5 h-5" />
    </motion.span>
  );
}

/** Animated circular expiry meter for vehicle checkpoints (Insurance, PUC, Service, Tyres). */
export function VehicleCheckpointDial({
  label,
  dateIso,
  meta,
  accent,
}: {
  label: string;
  dateIso?: string;
  meta: ExpiryMeta | null;
  accent: string;
}) {
  const ringColor =
    meta?.status === 'expired'
      ? '#f43f5e'
      : meta?.status === 'soon'
      ? '#f59e0b'
      : meta
      ? accent
      : 'rgba(148, 163, 184, 0.35)';

  const textTone =
    meta?.status === 'expired'
      ? 'text-rose-600 dark:text-rose-400'
      : meta?.status === 'soon'
      ? 'text-amber-600 dark:text-amber-400'
      : meta
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-slate-400';

  return (
    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/55 border border-slate-100 dark:border-slate-800 p-3 flex items-center gap-3">
      <ProgressRing
        value={meta ? meta.ringPct : 0}
        max={1}
        size={44}
        stroke={4.5}
        color={ringColor}
      >
        <ShieldCheck className={`w-3.5 h-3.5 ${textTone}`} />
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </div>
        <div className="font-mono-num text-xs font-semibold text-slate-900 dark:text-white truncate">
          {dateIso || 'Not set'}
        </div>
        <div className={`text-[11px] font-medium truncate ${textTone}`}>
          {meta ? meta.label : 'Add date'}
        </div>
      </div>
    </div>
  );
}

/** Animated Fuel vs Repair split bar with count-up currency labels. */
export function VehicleSpendBar({ totals }: { totals: VehicleTotals }) {
  return (
    <div className="rounded-2xl bg-gradient-to-r from-amber-50/70 via-slate-50 to-indigo-50/70 dark:from-amber-950/20 dark:via-slate-800/40 dark:to-indigo-950/25 border border-slate-100 dark:border-slate-800 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
          <Fuel className="w-3.5 h-3.5 text-amber-500" />
          Spend breakdown
        </span>
        <div className="flex items-center gap-3 tabular-nums text-[11px] font-medium">
          <span className="text-amber-600 dark:text-amber-400">
            Fuel $<AnimatedNumber value={Math.round(totals.fuel)} />
            {totals.total > 0 ? ` (${totals.fuelPct}%)` : ''}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span className="text-indigo-600 dark:text-indigo-400">
            Repairs $<AnimatedNumber value={Math.round(totals.repair)} />
            {totals.total > 0 ? ` (${totals.repairPct}%)` : ''}
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden flex gap-0.5 p-0.5">
        {totals.total > 0 ? (
          <>
            {totals.fuel > 0 && (
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                style={{ width: `${Math.max(4, totals.fuelPct)}%`, transformOrigin: 'left center' }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 progress-shimmer"
              />
            )}
            {totals.repair > 0 && (
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                style={{ width: `${Math.max(4, totals.repairPct)}%`, transformOrigin: 'left center' }}
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
              />
            )}
          </>
        ) : (
          <div className="h-full w-full rounded-full bg-slate-300/40 dark:bg-slate-700/40" />
        )}
      </div>
    </div>
  );
}

/** Friendly animated inline SVG illustration for empty Home or Garage lists. */
export function AnimatedEmptyScene({ kind, text }: { kind: 'home' | 'car'; text: string }) {
  return (
    <div className="py-8 flex flex-col items-center justify-center text-center gap-3">
      {kind === 'home' ? (
        <svg viewBox="0 0 120 74" className="w-28 h-16" aria-hidden="true">
          <g className="animate-cloud" opacity="0.7">
            <ellipse cx="32" cy="18" rx="14" ry="5" fill="#93c5fd" />
            <ellipse cx="40" cy="14" rx="8" ry="4" fill="#bfdbfe" />
          </g>
          <path d="M36 42 L60 22 L84 42 Z" fill="#10b981" className="animate-float-gentle" />
          <rect x="42" y="42" width="36" height="22" rx="3" fill="#fde68a" />
          <rect x="55" y="49" width="10" height="15" rx="2" fill="#f59e0b" />
          <line x1="18" y1="64" x2="102" y2="64" stroke="rgba(148,163,184,0.45)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 140 74" className="w-32 h-16" aria-hidden="true">
          <g className="animate-cloud" opacity="0.65">
            <ellipse cx="96" cy="18" rx="15" ry="5" fill="#93c5fd" />
          </g>
          <g className="animate-walker">
            <path d="M34 46 L44 31 L84 31 L98 46 Z" fill="#38bdf8" />
            <rect x="26" y="44" width="80" height="14" rx="6" fill="#2563eb" />
            <circle cx="44" cy="58" r="6" fill="#0f172a" />
            <circle cx="88" cy="58" r="6" fill="#0f172a" />
          </g>
          <line
            x1="12"
            y1="65"
            x2="128"
            y2="65"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeDasharray="10 10"
            className="animate-path-flow"
          />
        </svg>
      )}
      <p className="text-sm text-slate-500 dark:text-slate-400">{text}</p>
    </div>
  );
}
