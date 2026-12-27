import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Check, Mic, ShieldAlert, Volume2 } from 'lucide-react';

export type ScoobyOrbMode = 'idle' | 'listening' | 'thinking' | 'speaking' | 'confirming' | 'saved';

const MODE_PALETTE: Record<
  ScoobyOrbMode,
  { coreA: string; coreB: string; coreC: string; halo: string; ring: string; bar: string }
> = {
  idle: {
    coreA: '#60a5fa',
    coreB: '#2563eb',
    coreC: '#1e3a8a',
    halo: 'rgba(59, 130, 246, 0.22)',
    ring: 'rgba(148, 163, 184, 0.34)',
    bar: 'rgba(96, 165, 250, 0.45)',
  },
  listening: {
    coreA: '#5eead4',
    coreB: '#0d9488',
    coreC: '#0f766e',
    halo: 'rgba(20, 184, 166, 0.28)',
    ring: 'rgba(45, 212, 191, 0.50)',
    bar: 'rgba(45, 212, 191, 0.85)',
  },
  thinking: {
    coreA: '#a5b4fc',
    coreB: '#6366f1',
    coreC: '#4338ca',
    halo: 'rgba(99, 102, 241, 0.26)',
    ring: 'rgba(129, 140, 248, 0.48)',
    bar: 'rgba(165, 180, 252, 0.82)',
  },
  speaking: {
    coreA: '#7dd3fc',
    coreB: '#0284c7',
    coreC: '#0d9488',
    halo: 'rgba(14, 165, 233, 0.32)',
    ring: 'rgba(56, 189, 248, 0.55)',
    bar: 'rgba(125, 211, 252, 0.90)',
  },
  confirming: {
    coreA: '#fde68a',
    coreB: '#d97706',
    coreC: '#b45309',
    halo: 'rgba(245, 158, 11, 0.28)',
    ring: 'rgba(251, 191, 36, 0.50)',
    bar: 'rgba(251, 191, 36, 0.82)',
  },
  saved: {
    coreA: '#6ee7b7',
    coreB: '#059669',
    coreC: '#047857',
    halo: 'rgba(16, 185, 129, 0.28)',
    ring: 'rgba(52, 211, 153, 0.52)',
    bar: 'rgba(52, 211, 153, 0.88)',
  },
};

/**
 * Refined, sculptural acoustic orb for SCOOBY.
 * Reacts smoothly to both live microphone energy and real-time outgoing voice amplitude.
 */
export function ScoobyOrb({
  mode,
  getMicLevel,
  size = 200,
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
      const baseR = size * 0.245;

      const externalLevel =
        m === 'listening' || m === 'speaking' ? (micFnRef.current?.() ?? 0.2) : 0;

      const targetLevel =
        m === 'speaking'
          ? Math.max(0.24 + Math.abs(Math.sin(phase * 2.1)) * 0.22, externalLevel * 1.1)
          : m === 'thinking'
            ? 0.2 + Math.abs(Math.sin(phase * 1.7)) * 0.14
            : m === 'listening'
              ? Math.max(0.14 + Math.abs(Math.sin(phase * 1.5)) * 0.1, externalLevel)
              : m === 'saved'
                ? 0.22
                : m === 'confirming'
                  ? 0.16
                  : 0.05;

      smoothLevel += (targetLevel - smoothLevel) * 0.16;
      phase += prefersReduced
        ? 0
        : m === 'speaking'
          ? 0.048
          : m === 'thinking'
            ? 0.04
            : m === 'listening'
              ? 0.032
              : 0.015;

      ctx.clearRect(0, 0, size, size);

      // Wide silky ambient halo
      const haloR = size * (0.45 + smoothLevel * 0.05);
      const aura = ctx.createRadialGradient(cx, cy, baseR * 0.5, cx, cy, haloR);
      aura.addColorStop(0, pal.halo);
      aura.addColorStop(0.65, pal.halo.replace(/0\.\d+\)$/, '0.07)'));
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Delicate fluid outer ribbon ring
      ctx.save();
      ctx.beginPath();
      const ringSteps = 84;
      const ribbonBase = size * 0.365 + smoothLevel * 5;
      for (let i = 0; i <= ringSteps; i++) {
        const a = (i / ringSteps) * Math.PI * 2;
        const wave =
          Math.sin(a * 3 + phase * 1.8) * (1.8 + smoothLevel * 6.5) +
          Math.cos(a * 5 - phase * 1.3) * (1.1 + smoothLevel * 3.5);
        const r = ribbonBase + wave;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = pal.bar;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Fine second harmonic ring (gives serene glass depth)
      ctx.save();
      ctx.beginPath();
      const ribbonBase2 = size * 0.39 + smoothLevel * 3;
      for (let i = 0; i <= ringSteps; i++) {
        const a = (i / ringSteps) * Math.PI * 2;
        const wave =
          Math.cos(a * 4 - phase * 1.4) * (1.2 + smoothLevel * 4.5) +
          Math.sin(a * 2 + phase * 2.1) * (0.8 + smoothLevel * 2.5);
        const r = ribbonBase2 + wave;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();

      // Sculptural glass core sphere
      const sphereR = baseR * (1 + smoothLevel * 0.085);
      const grad = ctx.createRadialGradient(
        cx - sphereR * 0.35,
        cy - sphereR * 0.36,
        sphereR * 0.08,
        cx,
        cy,
        sphereR
      );
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.22, pal.coreA);
      grad.addColorStop(0.68, pal.coreB);
      grad.addColorStop(1, pal.coreC);
      ctx.beginPath();
      ctx.arc(cx, cy, sphereR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle rim specular highlight
      ctx.beginPath();
      ctx.arc(cx, cy, sphereR - 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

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
      className={`relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer shrink-0 ${className}`}
      style={className ? undefined : { width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none block w-full h-full"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white drop-shadow-sm">
        <CenterIcon
          className={mode === 'listening' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-5 h-5 md:w-6 md:h-6'}
          strokeWidth={1.9}
        />
      </span>
    </motion.button>
  );
}

/** Compact refined SCOOBY emblem used on the launcher button. */
export function ScoobyMiniOrb({ active = false }: { active?: boolean }) {
  return (
    <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0" aria-hidden="true">
      {active && (
        <span className="absolute inset-0 rounded-full border border-sky-300/60 animate-ping" />
      )}
      <span className="relative w-3 h-3 rounded-full bg-gradient-to-br from-sky-300 via-blue-500 to-teal-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]" />
    </span>
  );
}
