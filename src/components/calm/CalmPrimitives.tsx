import React, { useEffect, useRef, useState } from 'react';

export function ProgressRing({
  value,
  max,
  size = 56,
  stroke = 5,
  color = '#2563eb',
  trackColor = 'rgba(148, 163, 184, 0.22)',
  children,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}) {
  const safeMax = max <= 0 ? 1 : max;
  const pct = Math.max(0, Math.min(1, value / safeMax));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = circ * pct;
  const complete = pct >= 1;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full ${complete ? 'animate-ring-complete' : ''}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
          style={complete ? { filter: `drop-shadow(0 0 6px ${color}66)` } : undefined}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Smoothly counts a numeric KPI up/down when its value changes. */
export function AnimatedNumber({
  value,
  duration = 520,
  format = (n) => String(Math.round(n)),
  className = '',
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || fromRef.current === value) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = fromRef.current;
    const diff = value - startVal;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + diff * eased;
      setDisplay(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={className}>{format(display)}</span>;
}

const CONFETTI_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

/** Lightweight CSS-only radial particle burst triggered whenever `trigger` increments (> 0). */
export function ConfettiBurst({
  trigger,
  count = 12,
  radius = 44,
  className = '',
}: {
  trigger: number;
  count?: number;
  radius?: number;
  className?: string;
}) {
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (trigger <= 0) return;
    setBurstKey(trigger);
    const id = window.setTimeout(() => setBurstKey(0), 820);
    return () => window.clearTimeout(id);
  }, [trigger]);

  if (!burstKey) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30 ${className}`}
    >
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.14);
        const dist = radius * (0.72 + ((i * 17) % 10) * 0.05);
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist - 12;
        const rot = (i % 2 === 0 ? 1 : -1) * (120 + (i % 5) * 45);
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        const isCircle = i % 3 === 0;
        return (
          <span
            key={i}
            className="animate-confetti absolute left-1/2 top-1/2"
            style={
              {
                width: isCircle ? 7 : 8,
                height: isCircle ? 7 : 4.5,
                borderRadius: isCircle ? 9999 : 2,
                backgroundColor: color,
                '--tx': `${tx.toFixed(1)}px`,
                '--ty': `${ty.toFixed(1)}px`,
                '--rot': `${rot}deg`,
                animationDelay: `${(i % 4) * 18}ms`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export function CalmSectionHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="calm-stagger flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-serif-editorial text-3xl sm:text-[42px] leading-[1.08] font-medium tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2 flex-wrap">{right}</div>}
    </div>
  );
}

export function CalmCard({
  children,
  className = '',
  id,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  delay?: number;
}) {
  return (
    <section
      id={id}
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
      className={`calm-card calm-stagger calm-card-interactive p-5 sm:p-6 transition-shadow duration-200 ${className}`}
    >
      {children}
    </section>
  );
}

export function formatHourLabel(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.round((hourFloat - Math.floor(hourFloat)) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
