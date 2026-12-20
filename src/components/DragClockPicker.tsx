import React, { useRef, useState } from 'react';
import { formatTime12 } from '../lib/calculations';

interface DragClockPickerProps {
  value: string; // HH:MM (24-hour)
  onChange: (hm: string) => void;
  label?: string;
}

export function DragClockPicker({ value, onChange, label = 'Time' }: DragClockPickerProps) {
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const dialRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const match = /^(\d{2}):(\d{2})$/.exec(value || '12:00');
  const hour24 = match ? Number(match[1]) : 12;
  const minute = match ? Number(match[2]) : 0;
  const isPM = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const commit = (nextH24: number, nextMin: number) => {
    const h = ((nextH24 % 24) + 24) % 24;
    const m = ((nextMin % 60) + 60) % 60;
    onChange(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  const setPeriod = (pm: boolean) => {
    if (pm && hour24 < 12) commit(hour24 + 12, minute);
    if (!pm && hour24 >= 12) commit(hour24 - 12, minute);
  };

  const updateFromPointer = (clientX: number, clientY: number, isFinal: boolean) => {
    const svg = dialRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (angle < 0) angle += 360;

    if (mode === 'hour') {
      const idx = Math.round(angle / 30) % 12; // 0..11
      const nextH24 = isPM ? (idx === 0 ? 12 : idx + 12) : idx;
      commit(nextH24, minute);
      if (isFinal) setMode('minute');
    } else {
      const m = Math.round(angle / 6) % 60;
      commit(hour24, m);
    }
  };

  const handAngleDeg = mode === 'hour' ? (hour12 % 12) * 30 : minute * 6;
  const handRad = ((handAngleDeg - 90) * Math.PI) / 180;
  const handR = 74;
  const hx = 100 + handR * Math.cos(handRad);
  const hy = 100 + handR * Math.sin(handRad);

  const dialNumbers =
    mode === 'hour'
      ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
      : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  return (
    <div
      className="rounded-xl border p-3"
      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('hour')}
            className="min-h-[40px] px-2.5 rounded-lg text-lg font-display font-semibold tabular-nums border transition-colors"
            style={{
              backgroundColor: mode === 'hour' ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: mode === 'hour' ? 'var(--accent)' : 'var(--border)',
              color: mode === 'hour' ? 'var(--accent)' : 'var(--text)',
            }}
            aria-label="Pick hour on clock"
          >
            {hour12}
          </button>
          <span className="text-lg font-semibold" style={{ color: 'var(--muted)' }}>:</span>
          <button
            type="button"
            onClick={() => setMode('minute')}
            className="min-h-[40px] px-2.5 rounded-lg text-lg font-display font-semibold tabular-nums border transition-colors"
            style={{
              backgroundColor: mode === 'minute' ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: mode === 'minute' ? 'var(--accent)' : 'var(--border)',
              color: mode === 'minute' ? 'var(--accent)' : 'var(--text)',
            }}
            aria-label="Pick minute on clock"
          >
            {String(minute).padStart(2, '0')}
          </button>
          <div className="flex rounded-lg overflow-hidden border ml-1" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => setPeriod(false)}
              className="min-h-[40px] px-2.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: !isPM ? 'var(--accent)' : 'var(--card)',
                color: !isPM ? 'var(--accent-fg)' : 'var(--muted)',
              }}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => setPeriod(true)}
              className="min-h-[40px] px-2.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: isPM ? 'var(--accent)' : 'var(--card)',
                color: isPM ? 'var(--accent-fg)' : 'var(--muted)',
              }}
            >
              PM
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center">
        <svg
          ref={dialRef}
          viewBox="0 0 200 200"
          className="w-48 h-48 touch-none select-none cursor-pointer"
          role="slider"
          aria-label={`Clock face ${mode} picker, currently ${formatTime12(value)}`}
          aria-valuetext={formatTime12(value)}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromPointer(e.clientX, e.clientY, false);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromPointer(e.clientX, e.clientY, false);
          }}
          onPointerUp={(e) => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            updateFromPointer(e.clientX, e.clientY, true);
          }}
        >
          <circle cx="100" cy="100" r="94" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
          <line x1="100" y1="100" x2={hx} y2={hy} stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="100" cy="100" r="4" fill="var(--accent)" />
          <circle cx={hx} cy={hy} r="15" fill="var(--accent)" opacity="0.24" />
          <circle cx={hx} cy={hy} r="4.5" fill="var(--accent)" />
          {dialNumbers.map((num, idx) => {
            const a = ((idx * 30 - 90) * Math.PI) / 180;
            const nx = 100 + 74 * Math.cos(a);
            const ny = 100 + 74 * Math.sin(a);
            const active = mode === 'hour' ? num === hour12 : num === minute;
            return (
              <text
                key={num}
                x={nx}
                y={ny}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="12"
                fontWeight={active ? '700' : '500'}
                fill={active ? 'var(--accent)' : 'var(--text)'}
                className="tabular-nums pointer-events-none"
              >
                {mode === 'minute' ? String(num).padStart(2, '0') : num}
              </text>
            );
          })}
        </svg>

        <div className="flex items-center justify-between w-full mt-2 gap-2">
          <button
            type="button"
            onClick={() => {
              const total = hour24 * 60 + minute - 5;
              const wrapped = ((total % 1440) + 1440) % 1440;
              commit(Math.floor(wrapped / 60), wrapped % 60);
            }}
            className="min-h-[40px] px-3 rounded-lg border text-xs font-medium"
            style={{ borderColor: 'var(--border)', color: 'var(--text)', backgroundColor: 'var(--card)' }}
          >
            -5 min
          </button>
          <span className="text-xs tabular-nums font-medium" style={{ color: 'var(--muted)' }}>
            Drag dial · {formatTime12(value)}
          </span>
          <button
            type="button"
            onClick={() => {
              const total = hour24 * 60 + minute + 5;
              const wrapped = ((total % 1440) + 1440) % 1440;
              commit(Math.floor(wrapped / 60), wrapped % 60);
            }}
            className="min-h-[40px] px-3 rounded-lg border text-xs font-medium"
            style={{ borderColor: 'var(--border)', color: 'var(--text)', backgroundColor: 'var(--card)' }}
          >
            +5 min
          </button>
        </div>
      </div>
    </div>
  );
}
