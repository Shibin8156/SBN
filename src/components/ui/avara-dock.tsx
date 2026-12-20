"use client";

import gsap from "gsap";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../../lib/utils";

// ---- inlined from src/components/custom/blocks/motion-curves.ts ----
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  if (x1 === y1 && x2 === y2) return (t: number) => t;
  const a = (p1: number, p2: number) => 1 - 3 * p2 + 3 * p1;
  const b = (p1: number, p2: number) => 3 * p2 - 6 * p1;
  const c = (p1: number) => 3 * p1;
  const at = (t: number, p1: number, p2: number) =>
    ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t;
  const slope = (t: number, p1: number, p2: number) =>
    3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1);
  const solveX = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const s = slope(t, x1, x2);
      if (Math.abs(s) < 1e-6) break;
      const err = at(t, x1, x2) - x;
      if (Math.abs(err) < 1e-7) return t;
      t -= err / s;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30 && hi - lo > 1e-7; i++) {
      const value = at(t, x1, x2);
      if (value < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : at(solveX(x), y1, y2));
}

export const MOTION_EASE = {
  linear: [0, 0, 1, 1],
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
  circIn: [0.55, 0, 1, 0.45],
  circOut: [0.55, 0, 0.45, 1],
  circInOut: [0.85, 0, 0.15, 1],
  backIn: [0.31, 0.01, 0.66, -0.59],
  backOut: [0.33, 1.53, 0.69, 0.99],
  anticipate: [0.66, -0.56, 0.34, 1.35],
} as const;

export const LAYOUT_TRANSITION = { duration: 0.45, ease: [0.4, 0, 0.1, 1] as const };

export interface SpringOptions {
  stiffness?: number;
  damping?: number;
  mass?: number;
  velocity?: number;
  restDelta?: number;
}

export function springAt(options: SpringOptions = {}) {
  const { stiffness = 100, damping = 10, mass = 1, velocity = 0 } = options;
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const omega0 = Math.sqrt(stiffness / mass);
  const delta = 1;
  const v0 = -velocity;
  if (zeta < 1) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    return (t: number) => {
      const envelope = Math.exp(-zeta * omega0 * t);
      return (
        1 -
        envelope *
          (((v0 + zeta * omega0 * delta) / omegaD) * Math.sin(omegaD * t) +
            delta * Math.cos(omegaD * t))
      );
    };
  }
  if (zeta === 1) {
    return (t: number) => 1 - Math.exp(-omega0 * t) * (delta + (v0 + omega0 * delta) * t);
  }
  const omegaD = omega0 * Math.sqrt(zeta * zeta - 1);
  return (t: number) => {
    const envelope = Math.exp(-zeta * omega0 * t);
    const freq = Math.min(omegaD * t, 300);
    return (
      1 -
      (envelope *
        ((v0 + zeta * omega0 * delta) * Math.sinh(freq) + omegaD * delta * Math.cosh(freq))) /
        omegaD
    );
  };
}

export function springDuration(options: SpringOptions = {}) {
  const at = springAt(options);
  const restDelta = options.restDelta ?? 0.001;
  const step = 1 / 240;
  let lastOutside = 0;
  for (let t = 0; t <= 10; t += step) {
    if (Math.abs(1 - at(t)) > restDelta) lastOutside = t;
    else if (t - lastOutside > 0.1) break;
  }
  return Math.max(lastOutside + step, step);
}

export function springEase(options: SpringOptions = {}) {
  const duration = springDuration(options);
  const at = springAt(options);
  return {
    duration,
    ease: (progress: number) => (progress >= 1 ? 1 : at(progress * duration)),
  };
}

export function springLinear(options: SpringOptions = {}, pointsPerSecond = 60) {
  const duration = springDuration(options);
  const at = springAt(options);
  const count = Math.max(Math.ceil(duration * pointsPerSecond), 8);
  const points: string[] = [];
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * duration;
    points.push(String(Math.round((i === count ? 1 : at(t)) * 10000) / 10000));
  }
  return { easing: `linear(${points.join(", ")})`, duration: Math.round(duration * 1000) };
}

export interface FrameTicker {
  add: (callback: (deltaMs: number) => void) => () => void;
}

export const rafTicker: FrameTicker = {
  add(callback) {
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      callback(now - last);
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  },
};

export interface SpringFollower {
  set: (target: number) => void;
  jump: (value: number) => void;
  get: () => number;
  destroy: () => void;
}

export function createSpringFollower(
  initial: number,
  onUpdate: (value: number) => void,
  options: SpringOptions & { restSpeed?: number; ticker?: FrameTicker } = {}
): SpringFollower {
  const { stiffness = 100, damping = 10, mass = 1, ticker = rafTicker } = options;
  const restDelta = options.restDelta ?? 0.01;
  const restSpeed = options.restSpeed ?? 0.01;
  let value = initial;
  let target = initial;
  let velocity = 0;
  let stop: (() => void) | null = null;
  const step = (deltaMs: number) => {
    const steps = Math.min(Math.max(Math.round(deltaMs), 1), 250);
    for (let i = 0; i < steps; i++) {
      const force = -stiffness * (value - target) - damping * velocity;
      velocity += (force / mass) * 0.001;
      value += velocity * 0.001;
    }
    if (Math.abs(target - value) < restDelta && Math.abs(velocity) < restSpeed) {
      value = target;
      velocity = 0;
      stop?.();
      stop = null;
    }
    onUpdate(value);
  };
  return {
    set(next) {
      target = next;
      if (!stop && value !== target) stop = ticker.add(step);
    },
    jump(next) {
      stop?.();
      stop = null;
      value = target = next;
      velocity = 0;
      onUpdate(value);
    },
    get: () => value,
    destroy() {
      stop?.();
      stop = null;
    },
  };
}

// ---- inlined from src/components/custom/blocks/gsap-motion.ts ----
export const gsapTicker: FrameTicker = {
  add(callback) {
    const tick = (_time: number, deltaTime: number) => callback(deltaTime);
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  },
};

export const bezierEase = (curve: readonly [number, number, number, number] | readonly number[]) =>
  cubicBezier(curve[0], curve[1], curve[2], curve[3]);

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export interface DockItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  isActive?: boolean;
  badge?: string | number;
  highlight?: boolean;
}

export interface DockProps extends React.HTMLAttributes<HTMLDivElement> {
  items: DockItem[];
  baseSize?: number;
  magnification?: number;
  distance?: number;
  containerHeight?: number | string;
  gap?: number;
}

const SIZE_SPRING = { mass: 0.1, stiffness: 150, damping: 12 };
const TOOLTIP_EASE = bezierEase(MOTION_EASE.easeOut);
const DOT_EASE = bezierEase(LAYOUT_TRANSITION.ease);

type PointerBus = {
  x: number;
  listeners: Set<(x: number) => void>;
};

type DotMemory = { rect: DOMRect | null };
type Held<T> = { readonly current: T };

export const Dock = React.forwardRef<HTMLDivElement, DockProps>(
  (
    {
      items,
      baseSize = 48,
      magnification = 74,
      distance = 132,
      containerHeight = 64,
      gap = 10,
      className,
      style,
      onMouseMove,
      onMouseLeave,
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
      ...props
    },
    ref
  ) => {
    const bus = useRef<PointerBus>({ x: Infinity, listeners: new Set() });
    const dot = useRef<DotMemory>({ rect: null });
    const [screenTier, setScreenTier] = useState<"desktop" | "tablet" | "mobile">("desktop");

    useEffect(() => {
      const handleResize = () => {
        const w = window.innerWidth;
        if (w < 480) {
          setScreenTier("mobile");
        } else if (w < 640) {
          setScreenTier("tablet");
        } else {
          setScreenTier("desktop");
        }
      };
      handleResize();
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, []);

    const isSmallMobile = screenTier === "mobile";
    const isTablet = screenTier === "tablet";
    const isMobile = isSmallMobile || isTablet;
    const isCrowded = items.length >= 7;

    const effectiveBaseSize =
      isSmallMobile && isCrowded
        ? Math.min(baseSize, 32)
        : isSmallMobile
        ? Math.min(baseSize, 34)
        : isMobile
        ? Math.min(baseSize, 36)
        : baseSize;
    const effectiveMagnification =
      isSmallMobile && isCrowded
        ? Math.min(magnification, 42)
        : isMobile
        ? Math.min(magnification, 46)
        : magnification;
    const effectiveDistance =
      isSmallMobile && isCrowded
        ? Math.min(distance, 84)
        : isMobile
        ? Math.min(distance, 108)
        : distance;
    const effectiveGap =
      isSmallMobile && isCrowded
        ? Math.min(gap, 4)
        : isMobile
        ? Math.min(gap, 6)
        : gap;
    const dynamicHeight =
      typeof containerHeight === "number"
        ? `${
            isSmallMobile
              ? Math.min(containerHeight, 58)
              : isMobile
              ? Math.min(containerHeight, 60)
              : containerHeight
          }px`
        : containerHeight;

    const publish = (x: number) => {
      bus.current.x = x;
      bus.current.listeners.forEach((listener) => listener(x));
    };

    return (
      <div
        ref={ref}
        onMouseMove={(e) => {
          publish(e.clientX);
          onMouseMove?.(e);
        }}
        onMouseLeave={(e) => {
          publish(Infinity);
          onMouseLeave?.(e);
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) publish(t.clientX);
          onTouchStart?.(e);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) publish(t.clientX);
          onTouchMove?.(e);
        }}
        onTouchEnd={(e) => {
          publish(Infinity);
          onTouchEnd?.(e);
        }}
        onTouchCancel={(e) => {
          publish(Infinity);
          onTouchCancel?.(e);
        }}
        style={{
          height: dynamicHeight,
          gap: `${effectiveGap}px`,
          backgroundColor: "var(--nav-bg)",
          borderColor: "var(--border-strong)",
          boxShadow:
            "0 10px 30px -10px rgba(15, 23, 42, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
          ...style,
        }}
        className={cn(
          "mx-auto flex items-end justify-center rounded-[1.5rem] sm:rounded-[1.75rem] border backdrop-blur-xl transition-[height,gap,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          "px-2.5 pt-1.5 pb-1 sm:px-4 sm:pt-2.5 sm:pb-2",
          "w-fit max-w-[calc(100%-0.5rem)] sm:max-w-full overflow-visible touch-pan-y select-none",
          className
        )}
        {...props}
      >
        {items.map((item) => (
          <DockIcon
            key={item.id}
            item={item}
            busRef={bus}
            dotRef={dot}
            baseSize={effectiveBaseSize}
            magnification={effectiveMagnification}
            distance={effectiveDistance}
            isMobile={isMobile}
          />
        ))}
      </div>
    );
  }
);
Dock.displayName = "Dock";

interface DockIconProps {
  item: DockItem;
  busRef: Held<PointerBus>;
  dotRef: Held<DotMemory>;
  baseSize: number;
  magnification: number;
  distance: number;
  isMobile: boolean;
}

const DockIcon: React.FC<DockIconProps> = ({
  item,
  busRef,
  dotRef,
  baseSize,
  magnification,
  distance,
  isMobile,
}) => {
  const iconRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const sizing = useRef({ baseSize, magnification, distance });
  useLayoutEffect(() => {
    sizing.current = { baseSize, magnification, distance };
  });

  const retarget = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const icon = iconRef.current;
    const bus = busRef.current;
    if (!icon) return;
    const apply = (size: number) => {
      icon.style.width = `${size}px`;
      icon.style.height = `${size}px`;
    };
    const target = (x: number) => {
      const { baseSize: base, magnification: peak, distance: reach } = sizing.current;
      if (!Number.isFinite(x)) return base;
      const bounds = icon.getBoundingClientRect();
      const offset = Math.abs(x - bounds.x - bounds.width / 2);
      if (offset >= reach) return base;
      return peak + (base - peak) * (offset / reach);
    };
    const spring = createSpringFollower(target(bus.x), apply, {
      ...SIZE_SPRING,
      ticker: gsapTicker,
    });
    apply(spring.get());
    const listener = (x: number) => spring.set(target(x));
    retarget.current = () => listener(bus.x);
    bus.listeners.add(listener);
    return () => {
      bus.listeners.delete(listener);
      spring.destroy();
    };
  }, [busRef]);

  useEffect(() => {
    retarget.current();
  }, [baseSize, magnification, distance]);

  useLayoutEffect(() => {
    const tip = tooltipRef.current;
    if (!tip) return;
    gsap.killTweensOf(tip);
    if (isHovered && !isMobile) {
      gsap.fromTo(
        tip,
        { autoAlpha: 0, y: 10, scale: 0.8 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.15, ease: TOOLTIP_EASE }
      );
    } else if (gsap.getProperty(tip, "opacity") !== 0) {
      gsap.to(tip, { autoAlpha: 0, y: 5, scale: 0.8, duration: 0.15, ease: TOOLTIP_EASE });
    }
  }, [isHovered, isMobile]);

  const shortCaption = item.label.split(" ")[0];

  return (
    <div className={cn("relative flex flex-col items-center shrink-0", isMobile && "min-w-[46px]")}>
      {/* Floating Tooltip (Desktop / Pointer Hover) */}
      <div
        ref={tooltipRef}
        aria-hidden={!isHovered || isMobile}
        style={{
          opacity: 0,
          visibility: "hidden",
          backgroundColor: "var(--card)",
          color: "var(--text)",
          borderColor: "var(--border)",
        }}
        className="hidden sm:block absolute -top-9 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap pointer-events-none shadow-md z-50"
      >
        {item.label}
      </div>

      {/* Interactive Dock Button */}
      <button
        ref={iconRef}
        type="button"
        style={{
          width: baseSize,
          height: baseSize,
          ...(item.highlight
            ? {
                backgroundImage: "linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)",
                color: "var(--accent-fg)",
                boxShadow: "0 8px 18px -6px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.32)",
              }
            : item.isActive
            ? {
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
                borderColor: "var(--accent)",
                boxShadow: "0 6px 16px -8px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.16)",
              }
            : {
                backgroundColor: "var(--card-elevated)",
                color: "var(--text)",
                borderColor: "var(--border)",
                boxShadow: "0 2px 8px -4px rgba(15, 23, 42, 0.2), inset 0 1px 0 rgba(255,255,255,0.12)",
              }),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => {
          if (item.onClick) item.onClick();
          setIsHovered(false);
        }}
        aria-label={item.label}
        aria-current={item.isActive ? "page" : undefined}
        className={cn(
          "relative flex items-center justify-center rounded-2xl border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none shrink-0 motion-reduce:transition-none",
          "active:scale-[0.94]"
        )}
      >
        {/* Notification Badge */}
        {item.badge !== undefined && item.badge !== null && item.badge !== "" && (
          <span
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold shadow-sm font-mono-num"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-fg)",
              border: "2px solid var(--card)",
            }}
          >
            {item.badge}
          </span>
        )}

        {/* Scaled Icon Container */}
        <div className="flex items-center justify-center w-[56%] h-[56%] pointer-events-none">
          {item.icon}
        </div>
      </button>

      {/* Mobile Label + Active Indicator OR Desktop Active Dot */}
      {isMobile ? (
        <span
          className="mt-1 text-[10px] leading-none tracking-tight whitespace-nowrap"
          style={{
            color: item.highlight
              ? "var(--accent)"
              : item.isActive
              ? "var(--accent)"
              : "var(--muted)",
            fontWeight: item.isActive || item.highlight ? 700 : 500,
          }}
        >
          {item.id === "chat" ? "AI Chat" : item.id === "quick-log" ? "Log" : shortCaption}
        </span>
      ) : (
        <div className="h-1.5 w-full flex items-center justify-center mt-1">
          {item.isActive && <ActiveDot memoryRef={dotRef} />}
        </div>
      )}
    </div>
  );
};

function ActiveDot({ memoryRef }: { memoryRef: Held<DotMemory> }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const memory = memoryRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const from = memory.rect;
    if (from && (from.x !== rect.x || from.y !== rect.y)) {
      gsap.fromTo(
        el,
        { x: from.x - rect.x, y: from.y - rect.y },
        { x: 0, y: 0, duration: LAYOUT_TRANSITION.duration, ease: DOT_EASE }
      );
    }
    memory.rect = rect;
    return () => {
      memory.rect = el.getBoundingClientRect();
    };
  }, [memoryRef]);
  return (
    <div
      ref={ref}
      className="w-1.5 h-1.5 rounded-full shadow-sm"
      style={{ backgroundColor: "var(--accent)" }}
    />
  );
}

export default Dock;
