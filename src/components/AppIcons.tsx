import React from 'react';
import {
  Activity,
  AudioLines,
  Box,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Droplets,
  FileSearch,
  HeartPulse,
  LayoutGrid,
  Layers,
  MessageSquareText,
  Pill,
  Scale,
  Settings,
  Users,
  Wallet,
  Waves,
} from 'lucide-react';
import type { PillarKey } from './OverviewView';
import type { EntryKind } from './EntryForms';

export function LifeCareBrandMark({ size = 32 }: { size?: number }) {
  const gradId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-sm transition-transform duration-200 group-hover:scale-105"
    >
      <defs>
        <linearGradient id={`lc-bg-${gradId}`} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-2)" />
        </linearGradient>
        <linearGradient id={`lc-sheen-${gradId}`} x1="4" y1="2" x2="26" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="33" height="33" rx="10.5" fill={`url(#lc-bg-${gradId})`} />
      <rect x="2" y="2" width="32" height="32" rx="10" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" />
      <path d="M5 10C5 6.686 7.686 4 11 4H25C28.314 4 31 6.686 31 10V13C24 17 12 17 5 13V10Z" fill={`url(#lc-sheen-${gradId})`} />
      <path
        d="M18 27.6C18 27.6 8.2 21.3 8.2 14.3C8.2 11.1 10.7 8.6 13.8 8.6C15.6 8.6 17.1 9.5 18 10.8C18.9 9.5 20.4 8.6 22.2 8.6C25.3 8.6 27.8 11.1 27.8 14.3C27.8 21.3 18 27.6 18 27.6Z"
        fill="#ffffff"
        fillOpacity="0.20"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 13.6C18 13.6 15.2 17.0 15.2 18.9C15.2 20.45 16.45 21.7 18 21.7C19.55 21.7 20.8 20.45 20.8 18.9C20.8 17.0 18 13.6 18 13.6Z"
        fill="#ffffff"
        fillOpacity="0.92"
      />
    </svg>
  );
}

const PILLAR_STYLES: Record<
  PillarKey,
  { bg: string; color: string; glow: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }
> = {
  overview: {
    bg: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
    color: '#ffffff',
    glow: 'var(--accent-glow)',
    Icon: LayoutGrid,
  },
  calendar: {
    bg: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
    color: '#ffffff',
    glow: 'rgba(2, 132, 199, 0.35)',
    Icon: CalendarDays,
  },
  lifecare: {
    bg: 'linear-gradient(135deg, #059669 0%, #14b8a6 100%)',
    color: '#ffffff',
    glow: 'rgba(5, 150, 105, 0.35)',
    Icon: Activity,
  },
  finance: {
    bg: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
    color: '#ffffff',
    glow: 'rgba(37, 99, 235, 0.35)',
    Icon: Wallet,
  },
  family: {
    bg: 'linear-gradient(135deg, #9333ea 0%, #ec4899 100%)',
    color: '#ffffff',
    glow: 'rgba(147, 51, 234, 0.35)',
    Icon: Users,
  },
  planner: {
    bg: 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)',
    color: '#ffffff',
    glow: 'rgba(13, 148, 136, 0.35)',
    Icon: CheckSquare,
  },
  docs: {
    bg: 'linear-gradient(135deg, #0891b2 0%, #2563eb 100%)',
    color: '#ffffff',
    glow: 'rgba(8, 145, 178, 0.35)',
    Icon: FileSearch,
  },
  decide: {
    bg: 'linear-gradient(135deg, #d97706 0%, #e11d48 100%)',
    color: '#ffffff',
    glow: 'rgba(217, 119, 6, 0.35)',
    Icon: Scale,
  },
  layers: {
    bg: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
    color: '#ffffff',
    glow: 'rgba(124, 58, 237, 0.35)',
    Icon: Layers,
  },
  chat: {
    bg: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    color: '#ffffff',
    glow: 'rgba(79, 70, 229, 0.35)',
    Icon: MessageSquareText,
  },
  voice: {
    bg: 'linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%)',
    color: '#ffffff',
    glow: 'rgba(14, 165, 233, 0.35)',
    Icon: AudioLines,
  },
  sanctuary: {
    bg: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
    color: '#ffffff',
    glow: 'rgba(13, 148, 136, 0.35)',
    Icon: Box,
  },
  settings: {
    bg: 'linear-gradient(135deg, #475569 0%, #64748b 100%)',
    color: '#ffffff',
    glow: 'rgba(71, 85, 105, 0.30)',
    Icon: Settings,
  },
};

export function PillarIconBadge({
  pillar,
  active = false,
  size = 'sm',
}: {
  pillar: PillarKey;
  active?: boolean;
  size?: 'xs' | 'sm' | 'md';
}) {
  const cfg = PILLAR_STYLES[pillar];
  const Icon = cfg.Icon;
  const dims =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg'
      : size === 'md'
      ? 'w-10 h-10 rounded-xl'
      : 'w-8 h-8 rounded-xl';
  const iconDims = size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className={`icon-tile shrink-0 ${dims}`}
      style={{
        background: active ? cfg.bg : 'var(--card-elevated)',
        color: active ? cfg.color : 'var(--muted)',
        boxShadow: active
          ? `0 6px 16px -6px ${cfg.glow}, inset 0 1px 0 rgba(255,255,255,0.34)`
          : 'inset 0 1px 0 rgba(255,255,255,0.12)',
      }}
    >
      <Icon className={iconDims} strokeWidth={active ? 2.25 : 2} />
    </span>
  );
}

export function GradientIconTile({
  gradient,
  glow,
  size = 'md',
  children,
}: {
  gradient: string;
  glow?: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : 'w-10 h-10 rounded-xl';
  return (
    <span
      className={`icon-tile shrink-0 text-white ${dims}`}
      style={{
        background: gradient,
        boxShadow: glow
          ? `0 8px 20px -8px ${glow}, inset 0 1px 0 rgba(255,255,255,0.36)`
          : 'inset 0 1px 0 rgba(255,255,255,0.32)',
      }}
    >
      {children}
    </span>
  );
}

const ENTRY_STYLES: Record<
  EntryKind,
  { gradient: string; glow: string; label: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }
> = {
  urine: {
    gradient: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
    glow: 'rgba(217, 119, 6, 0.4)',
    label: 'Catheterisation',
    Icon: Activity,
  },
  leak: {
    gradient: 'linear-gradient(135deg, #e11d48 0%, #fb7185 100%)',
    glow: 'rgba(225, 29, 72, 0.4)',
    label: 'Leak',
    Icon: Waves,
  },
  bowel: {
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #c084fc 100%)',
    glow: 'rgba(124, 58, 237, 0.4)',
    label: 'Bowel movement',
    Icon: HeartPulse,
  },
  dose: {
    gradient: 'linear-gradient(135deg, #059669 0%, #34d399 100%)',
    glow: 'rgba(5, 150, 105, 0.4)',
    label: 'Medicine dose',
    Icon: Pill,
  },
  water: {
    gradient: 'linear-gradient(135deg, #0284c7 0%, #22d3ee 100%)',
    glow: 'rgba(2, 132, 199, 0.4)',
    label: 'Drink',
    Icon: Droplets,
  },
  checkin: {
    gradient: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
    glow: 'var(--accent-glow)',
    label: 'Day check-in',
    Icon: ClipboardCheck,
  },
};

export function EntryIconTile({ kind }: { kind: EntryKind }) {
  const cfg = ENTRY_STYLES[kind];
  const Icon = cfg.Icon;
  return (
    <GradientIconTile gradient={cfg.gradient} glow={cfg.glow} size="md">
      <Icon className="w-5 h-5" strokeWidth={2.2} />
    </GradientIconTile>
  );
}
