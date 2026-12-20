import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pause, Play, Square } from 'lucide-react';

const E_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const E_INOUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

export function useCountUp(to: number, duration = 0.55): number {
  const reduce = useReducedMotion();
  const [val, setVal] = useState(reduce ? to : 0);
  const currentRef = useRef(reduce ? to : 0);
  useEffect(() => {
    if (reduce) {
      currentRef.current = to;
      setVal(to);
      return;
    }
    const ctrl = animate(currentRef.current, to, {
      duration,
      ease: E_OUT,
      onUpdate: (x) => {
        currentRef.current = x;
        setVal(x);
      },
    });
    return () => ctrl.stop();
  }, [to, duration, reduce]);
  return val;
}

export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const v = useCountUp(value);
  return (
    <>
      {Math.round(v)}
      {suffix}
    </>
  );
}

export function SegmentedPill<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl border p-1"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className="relative min-h-[42px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            style={{ color: active ? 'var(--accent-fg)' : 'var(--muted)' }}
          >
            {active && (
              <motion.span
                layoutId={`${id}-active-pill`}
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                className="absolute inset-0 rounded-lg"
                style={{
                  backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)',
                  boxShadow: '0 4px 14px -4px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.28)',
                }}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface GaugeSegment {
  key: string;
  label: string;
  count: number;
  color: string;
  hatched?: boolean;
}

export function SemicircleGauge({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: GaugeSegment[];
  centerValue: number;
  centerLabel: string;
}) {
  const rawId = useId();
  const patternId = `life-hatch-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const total = segments.reduce((s, x) => s + x.count, 0);
  const animated = useCountUp(centerValue, 0.95);
  const pathD = 'M30 116a98 98 0 0 1 196 0';

  let cursor = 0;
  const computed = segments.map((seg) => {
    const len = total > 0 ? (seg.count / total) * 100 : 0;
    const out = { ...seg, len, offset: -cursor };
    cursor += len;
    return out;
  });

  return (
    <div className="space-y-3">
      <div className="relative mx-auto w-full max-w-[260px]">
        <svg viewBox="0 0 256 132" className="w-full h-auto overflow-visible" aria-hidden="true">
          <defs>
            <pattern id={patternId} patternUnits="userSpaceOnUse" width="8" height="8">
              <rect width="8" height="8" style={{ fill: 'var(--card)' }} />
              <path d="M-2 2l4-4M0 8l8-8M6 10l4-4" style={{ stroke: 'var(--muted)', strokeWidth: 1.6, opacity: 0.45 }} />
            </pattern>
            <linearGradient id={`${patternId}-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--accent-2)" />
            </linearGradient>
          </defs>
          <path
            d={pathD}
            pathLength={100}
            fill="none"
            strokeWidth={34}
            strokeLinecap="round"
            style={{ stroke: 'var(--card-elevated)' }}
          />
          {[...computed].reverse().map((s, i) => (
            <motion.path
              key={s.key}
              d={pathD}
              pathLength={100}
              fill="none"
              strokeWidth={34}
              strokeLinecap="round"
              style={{
                stroke: s.hatched
                  ? `url(#${patternId})`
                  : s.key === 'sched'
                  ? `url(#${patternId}-grad)`
                  : s.color,
              }}
              initial={{ strokeDasharray: '0 100', strokeDashoffset: 0, opacity: 0 }}
              animate={{
                strokeDasharray: `${s.len} 100`,
                strokeDashoffset: s.offset,
                opacity: s.len < 0.6 ? 0 : 1,
              }}
              transition={{ duration: 0.9, ease: E_INOUT, delay: 0.1 + (computed.length - i) * 0.06 }}
            />
          ))}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="font-display text-3xl font-bold leading-none tabular-nums">
            {Math.round(animated)}%
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
            {centerLabel}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
        {segments.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 tabular-nums">
            <span
              className={`w-2.5 h-2.5 rounded-full ${s.hatched ? 'life-hatch' : ''}`}
              style={s.hatched ? undefined : { backgroundColor: s.color }}
            />
            <span>{s.label}:</span>
            <strong style={{ color: 'var(--text)' }}>{s.count}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DayBarItem {
  key: string;
  shortLabel: string;
  fullLabel: string;
  value: number | null; // null = No entry (never zero!)
  unit: string;
  pct: number; // 0..100 visual height; 18% hatched if null
}

export function WeeklyBarStrip({ items, title, subtitle }: { items: DayBarItem[]; title: string; subtitle: string }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const defaultIdx = Math.max(0, items.length - 1);
  const [sel, setSel] = useState(defaultIdx);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);

  const safeIdx = Math.min(sel, Math.max(0, items.length - 1));
  const current = items[safeIdx];

  useLayoutEffect(() => {
    const place = () => {
      const w = wrapRef.current;
      const b = barRefs.current[safeIdx];
      const t = tipRef.current;
      if (!w || !b || !t) return;
      const wr = w.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      setPos({
        x: Math.min(Math.max(4, br.left + br.width / 2 - wr.left - t.offsetWidth / 2), wr.width - t.offsetWidth - 4),
        y: Math.max(0, br.top - wr.top - t.offsetHeight - 8),
      });
    };
    place();
    const w = wrapRef.current;
    if (!w) return;
    const ro = new ResizeObserver(place);
    ro.observe(w);
    return () => ro.disconnect();
  }, [safeIdx, ready, items]);

  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 450);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <section
      className="rounded-2xl border p-5 space-y-3 glass-surface"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold">{title}</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>{subtitle}</p>
        </div>
        {current && (
          <span
            className="text-xs font-mono-num font-semibold shrink-0 px-2.5 py-1 rounded-full"
            style={{
              backgroundColor: current.value === null ? 'var(--card-elevated)' : 'var(--accent-soft)',
              color: current.value === null ? 'var(--muted)' : 'var(--accent)',
            }}
          >
            {current.fullLabel}: {current.value === null ? 'No entry' : `${current.value} ${current.unit}`}
          </span>
        )}
      </div>

      <div
        ref={wrapRef}
        className="relative pt-8 touch-pan-y"
        onTouchMove={(e) => {
          const t = e.touches[0];
          const w = wrapRef.current;
          if (!t || !w || items.length === 0) return;
          const wr = w.getBoundingClientRect();
          const ratio = Math.min(0.999, Math.max(0, (t.clientX - wr.left) / Math.max(1, wr.width)));
          setSel(Math.floor(ratio * items.length));
        }}
      >
        <div className="grid grid-cols-7 gap-2 sm:gap-3 h-[148px] items-end">
          {items.map((item, idx) => {
            const active = idx === safeIdx;
            const isEmpty = item.value === null;
            return (
              <div key={item.key} className="flex flex-col items-center h-full justify-end gap-2">
                <button
                  ref={(el) => {
                    barRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-label={`${item.fullLabel}: ${isEmpty ? 'No entry' : `${item.value} ${item.unit}`}`}
                  aria-pressed={active}
                  onPointerEnter={() => setSel(idx)}
                  onPointerDown={() => setSel(idx)}
                  onFocus={() => setSel(idx)}
                  onClick={() => setSel(idx)}
                  className="relative w-full max-w-[44px] h-full flex items-end justify-center rounded-full overflow-visible focus:outline-none"
                >
                  <motion.span
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: active && !isEmpty ? 1.03 : 1 }}
                    transition={{ duration: 0.6, ease: E_OUT, delay: 0.06 + idx * 0.045 }}
                    style={{
                      height: `${Math.max(16, isEmpty ? 22 : item.pct)}%`,
                      transformOrigin: 'bottom',
                      backgroundImage: isEmpty
                        ? undefined
                        : active
                        ? 'linear-gradient(180deg, var(--accent-2) 0%, var(--accent) 100%)'
                        : 'linear-gradient(180deg, color-mix(in srgb, var(--accent-2) 55%, var(--card-elevated)) 0%, color-mix(in srgb, var(--accent) 42%, var(--card-elevated)) 100%)',
                      boxShadow: active && !isEmpty
                        ? '0 0 18px -2px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.42)'
                        : isEmpty
                        ? undefined
                        : 'inset 0 1px 0 rgba(255,255,255,0.28)',
                    }}
                    className={`w-full rounded-full transition-[box-shadow,filter] ${isEmpty ? 'life-hatch' : active ? 'shimmer-bar brightness-105' : 'opacity-85 hover:opacity-100'}`}
                  />
                </button>
                <span
                  className="text-[11px] font-medium tabular-nums"
                  style={{ color: active ? 'var(--text)' : 'var(--muted)' }}
                >
                  {item.shortLabel}
                </span>
              </div>
            );
          })}
        </div>

        {current && (
          <motion.div
            ref={tipRef}
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ x: pos.x, y: pos.y, opacity: ready ? 1 : 0, scale: ready ? 1 : 0.9 }}
            transition={{ x: { duration: 0.25, ease: E_OUT }, y: { duration: 0.25, ease: E_OUT }, opacity: { duration: 0.2 } }}
            className="pointer-events-none absolute top-0 left-0 px-2 py-0.5 rounded-md border text-[11px] font-semibold font-mono-num whitespace-nowrap shadow-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {current.value === null ? 'No entry' : `${current.value} ${current.unit}`}
          </motion.div>
        )}
      </div>
    </section>
  );
}

function RollingDigit({ d }: { d: number }) {
  return (
    <span className="inline-block h-[1.15em] overflow-hidden leading-[1.15] align-top">
      <motion.span
        className="grid"
        initial={{ y: '0%' }}
        animate={{ y: `${-d * 10}%` }}
        transition={{ duration: 0.45, ease: E_OUT }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n} className="h-[1.15em]">
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export function formatHms(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}

export function FocusTimerCard({
  onLogSession,
}: {
  onLogSession: (label: string, seconds: number) => void;
}) {
  const [label, setLabel] = useState('Therapy / Focus session');
  const [accumulated, setAccumulated] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const running = startedAt !== null;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsed = Math.floor(accumulated + (startedAt !== null ? Math.max(0, now - startedAt) / 1000 : 0));
  const digits = formatHms(elapsed).replace(/:/g, '').split('').map(Number);

  const toggle = () => {
    const t = Date.now();
    setNow(t);
    if (startedAt !== null) {
      setAccumulated((prev) => prev + (t - startedAt) / 1000);
      setStartedAt(null);
    } else {
      setStartedAt(t);
    }
  };

  const stopAndLog = () => {
    const total = elapsed;
    setStartedAt(null);
    setAccumulated(0);
    if (total > 0) {
      onLogSession(label.trim() || 'Focus session', total);
    }
  };

  return (
    <section className="life-swirl rounded-2xl p-5 flex flex-col justify-between gap-4 min-h-[210px] shadow-md">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#f1f8f4]">Session Timer</h2>
          <span className="text-[11px] font-medium text-[#d1e9dc]">
            {running ? 'Running' : elapsed > 0 ? 'Paused' : 'Ready'}
          </span>
        </div>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          aria-label="Session label"
          placeholder="Label (e.g. Physio stretches, Reading)"
          className="w-full min-h-[36px] px-3 rounded-xl text-xs bg-white/10 text-white placeholder:text-white/60 border border-white/15 focus:outline-none focus:border-white/40"
        />
      </div>

      <div
        role="timer"
        aria-label={`Elapsed time ${formatHms(elapsed)}`}
        className="relative font-mono-num text-4xl font-bold tracking-tight flex justify-center text-[#f4fbf7] py-2"
      >
        {running && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: [0.35, 0.72, 0.35], scale: [0.95, 1.08, 0.95] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-x-6 inset-y-0 rounded-full blur-2xl pointer-events-none"
            style={{ background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }}
          />
        )}
        <span aria-hidden="true" className="relative flex drop-shadow-sm">
          {digits.map((d, i) => (
            <span key={i} className="flex">
              {(i === 2 || i === 4) && <span className="px-0.5 opacity-80">:</span>}
              <RollingDigit d={d} />
            </span>
          ))}
        </span>
      </div>

      <div className="flex items-center justify-center gap-3">
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={toggle}
          aria-label={running ? 'Pause timer' : 'Start timer'}
          className="w-12 h-12 rounded-full bg-[#f1f8f3] text-[#0b1f15] flex items-center justify-center shadow"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={running ? 'pause' : 'play'}
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.65, opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {running ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5 translate-x-0.5" fill="currentColor" />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={stopAndLog}
          aria-label="Stop and log session"
          className="w-12 h-12 rounded-full bg-[#d63a3a] text-white flex items-center justify-center shadow"
        >
          <Square className="w-4 h-4" fill="currentColor" />
        </motion.button>
      </div>
    </section>
  );
}

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  displayValue: string;
  color: string;
}

export function DonutRingCard({
  title,
  subtitle,
  segments,
  totalLabel,
  totalDisplay,
  badgeText,
  badgeTone = 'accent',
  emptyText = 'No entry recorded yet.',
}: {
  title: string;
  subtitle?: string;
  segments: DonutSegment[];
  totalLabel: string;
  totalDisplay: string;
  badgeText?: string;
  badgeTone?: 'accent' | 'good' | 'warn';
  emptyText?: string;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cursor = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const share = total > 0 ? s.value / total : 0;
      const len = share * circumference;
      const out = { ...s, share, len, offset: -cursor };
      cursor += len;
      return out;
    });

  const activeSeg = activeKey ? arcs.find((a) => a.key === activeKey) || null : null;
  const badgeColor =
    badgeTone === 'good'
      ? 'var(--dose)'
      : badgeTone === 'warn'
      ? 'var(--leak)'
      : 'var(--accent)';
  const badgeBg =
    badgeTone === 'good'
      ? 'var(--dose-soft)'
      : badgeTone === 'warn'
      ? 'var(--leak-soft)'
      : 'var(--accent-soft)';

  return (
    <section
      className="rounded-2xl border p-5 flex flex-col justify-between gap-4 glass-surface"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold">{title}</h2>
          {subtitle && (
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {badgeText && (
          <span
            className="text-[11px] font-semibold font-mono-num px-2 py-0.5 rounded-full shrink-0"
            style={{ backgroundColor: badgeBg, color: badgeColor }}
          >
            {badgeText}
          </span>
        )}
      </div>

      {total <= 0 ? (
        <div
          className="flex-1 flex items-center justify-center rounded-xl border border-dashed py-8 px-4 text-center text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          {emptyText}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative mx-auto w-[156px] h-[156px] flex items-center justify-center">
            <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                strokeWidth="16"
                style={{ stroke: 'var(--card-elevated)' }}
              />
              {arcs.map((arc, idx) => {
                const isActive = activeKey === arc.key;
                const dimmed = activeKey !== null && !isActive;
                return (
                  <motion.circle
                    key={arc.key}
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    strokeWidth={isActive ? 20 : 16}
                    strokeLinecap="butt"
                    style={{
                      stroke: arc.color,
                      opacity: dimmed ? 0.28 : 1,
                      cursor: 'pointer',
                      filter: isActive ? `drop-shadow(0 0 8px ${arc.color})` : undefined,
                      transition: 'stroke-width 200ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease, filter 200ms ease',
                    }}
                    initial={{ strokeDasharray: `0 ${circumference}`, strokeDashoffset: arc.offset }}
                    animate={{
                      strokeDasharray: `${Math.max(1, arc.len - 2)} ${circumference}`,
                      strokeDashoffset: arc.offset,
                    }}
                    transition={{ duration: 0.72, ease: E_INOUT, delay: idx * 0.05 }}
                    onMouseEnter={() => setActiveKey(arc.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() => setActiveKey((prev) => (prev === arc.key ? null : arc.key))}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeSeg ? activeSeg.key : 'total'}
                  initial={{ opacity: 0, scale: 0.9, y: 3 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -3 }}
                  transition={{ duration: 0.16, ease: E_OUT }}
                  className="flex flex-col items-center"
                >
                  <span className="font-display text-base font-bold font-mono-num leading-tight truncate max-w-[96px]">
                    {activeSeg ? activeSeg.displayValue : totalDisplay}
                  </span>
                  <span className="text-[10px] leading-tight mt-0.5 truncate max-w-[92px]" style={{ color: 'var(--muted)' }}>
                    {activeSeg ? `${Math.round(activeSeg.share * 100)}% share` : totalLabel}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="space-y-1.5">
            {arcs.slice(0, 5).map((arc) => {
              const isActive = activeKey === arc.key;
              return (
                <button
                  key={arc.key}
                  type="button"
                  onMouseEnter={() => setActiveKey(arc.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  onClick={() => setActiveKey((prev) => (prev === arc.key ? null : arc.key))}
                  className="w-full min-h-[42px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors text-left active:scale-[0.985]"
                  style={{
                    backgroundColor: isActive ? 'var(--card-elevated)' : 'transparent',
                  }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: arc.color }} />
                    <span className="truncate font-medium">{arc.label}</span>
                  </span>
                  <span className="font-mono-num shrink-0 tabular-nums" style={{ color: 'var(--muted)' }}>
                    {Math.round(arc.share * 100)}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

