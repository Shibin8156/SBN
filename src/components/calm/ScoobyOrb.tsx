import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Check, Mic, ShieldAlert, Volume2 } from 'lucide-react';

export type ScoobyOrbMode = 'idle' | 'listening' | 'thinking' | 'speaking' | 'confirming' | 'saved';

const MODE_PALETTE: Record<
  ScoobyOrbMode,
  { coreA: string; coreB: string; ring: string; glow: string; bar: string }
> = {
  idle: {
    coreA: '#38bdf8',
    coreB: '#2563eb',
    ring: 'rgba(56, 189, 248, 0.36)',
    glow: 'rgba(56, 189, 248, 0.24)',
    bar: 'rgba(56, 189, 248, 0.65)',
  },
  listening: {
    coreA: '#2dd4bf',
    coreB: '#0284c7',
    ring: 'rgba(45, 212, 191, 0.65)',
    glow: 'rgba(45, 212, 191, 0.42)',
    bar: 'rgba(45, 212, 191, 0.92)',
  },
  thinking: {
    coreA: '#818cf8',
    coreB: '#6366f1',
    ring: 'rgba(129, 140, 248, 0.60)',
    glow: 'rgba(99, 102, 241, 0.36)',
    bar: 'rgba(165, 180, 252, 0.90)',
  },
  speaking: {
    coreA: '#38bdf8',
    coreB: '#14b8a6',
    ring: 'rgba(56, 189, 248, 0.72)',
    glow: 'rgba(14, 165, 233, 0.45)',
    bar: 'rgba(125, 211, 252, 0.95)',
  },
  confirming: {
    coreA: '#fbbf24',
    coreB: '#d97706',
    ring: 'rgba(251, 191, 36, 0.65)',
    glow: 'rgba(245, 158, 11, 0.36)',
    bar: 'rgba(252, 211, 77, 0.90)',
  },
  saved: {
    coreA: '#34d399',
    coreB: '#059669',
    ring: 'rgba(52, 211, 153, 0.72)',
    glow: 'rgba(16, 185, 129, 0.42)',
    bar: 'rgba(110, 231, 183, 0.95)',
  },
};

/**
 * Animated Jarvis-inspired acoustic core for SCOOBY.
 * Draws radial frequency bars reacting to live microphone energy (zero external deps, 100% free).
 */
export function ScoobyOrb({
  mode,
  getMicLevel,
  size = 216,
  className = '',
  onClick,
  ariaLabel,
}: {
  mode: ScoobyOrbMode;
  getMicLevel?: () => number;
  size?: number;
  className?: string;
  onClick?: () => void;
  ariaLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<ScoobyOrbMode>(mode);
  const micFnRef = useRef(getMicLevel);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    micFnRef.current = getMicLevel;
  }, [getMicLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0;

    const drawFrame = () => {
      const m = modeRef.current;
      const pal = MODE_PALETTE[m];
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.25;

      const rawMic = m === 'listening' ? (micFnRef.current?.() ?? 0.22) : 0;
      const synthLevel =
        m === 'speaking'
          ? 0.34 + Math.abs(Math.sin(phase * 2.4)) * 0.36 + Math.abs(Math.cos(phase * 4.1)) * 0.16
          : m === 'thinking'
            ? 0.22 + Math.abs(Math.sin(phase * 1.9)) * 0.18
            : m === 'listening'
              ? Math.max(0.14 + Math.abs(Math.sin(phase * 1.6)) * 0.14, rawMic)
              : m === 'saved'
                ? 0.28
                : m === 'confirming'
                  ? 0.18
                  : 0.06;

      smoothLevel += (synthLevel - smoothLevel) * 0.2;
      phase += prefersReduced ? 0 : m === 'speaking' ? 0.055 : m === 'thinking' ? 0.048 : m === 'listening' ? 0.036 : 0.018;

      ctx.clearRect(0, 0, size, size);

      // Soft ambient aura
      const aura = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, size * 0.49);
      aura.addColorStop(0, pal.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // Segmented outer HUD arc (counter-rotating)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-phase * 0.45);
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = 1.6;
      const arcR = size * 0.44;
      for (let i = 0; i < 3; i++) {
        const start = i * ((Math.PI * 2) / 3) + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, start, start + Math.PI * 0.46);
        ctx.stroke();
      }
      ctx.restore();

      // Radial acoustic bars
      const bars = 40;
      const barBaseR = size * 0.31;
      const maxBarLen = size * 0.115;
      ctx.strokeStyle = pal.bar;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 + phase * 0.12;
        const harmonic =
          0.35 +
          0.35 * Math.sin(angle * 4 + phase * 2.2) +
          0.3 * Math.cos(angle * 6 - phase * 1.6);
        const len = 3 + harmonic * smoothLevel * maxBarLen;
        const x1 = cx + Math.cos(angle) * barBaseR;
        const y1 = cy + Math.sin(angle) * barBaseR;
        const x2 = cx + Math.cos(angle) * (barBaseR + len);
        const y2 = cy + Math.sin(angle) * (barBaseR + len);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Inner precision ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.85);
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR + 6 + smoothLevel * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Core glowing sphere
      const sphereR = baseR * (1 + smoothLevel * 0.12);
      const grad = ctx.createRadialGradient(
        cx - sphereR * 0.32,
        cy - sphereR * 0.32,
        sphereR * 0.1,
        cx,
        cy,
        sphereR
      );
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.24, pal.coreA);
      grad.addColorStop(1, pal.coreB);
      ctx.beginPath();
      ctx.arc(cx, cy, sphereR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [size]);

  const CenterIcon =
    mode === 'speaking'
      ? Volume2
      : mode === 'confirming'
        ? ShieldAlert
        : mode === 'saved'
          ? Check
          : Mic;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      className={`relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer shrink-0 ${className}`}
      style={className ? undefined : { width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none block w-full h-full"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white drop-shadow-md">
        <CenterIcon className={mode === 'listening' ? 'w-7 h-7 md:w-8 md:h-8' : 'w-6 h-6 md:w-7 md:h-7'} strokeWidth={2.2} />
      </span>
    </motion.button>
  );
}

/** Compact animated SCOOBY emblem used on the floating trigger button. */
export function ScoobyMiniOrb({ active = false }: { active?: boolean }) {
  return (
    <span className="relative inline-flex items-center justify-center w-5 h-5 shrink-0" aria-hidden="true">
      <span
        className={`absolute inset-0 rounded-full border border-sky-200/70 ${active ? 'animate-ping' : ''}`}
      />
      <span className="relative w-3.5 h-3.5 rounded-full bg-gradient-to-br from-cyan-200 via-sky-300 to-teal-400 shadow-[0_0_8px_rgba(125,211,252,0.85)]" />
    </span>
  );
}
