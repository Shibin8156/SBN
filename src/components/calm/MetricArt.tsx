import React from 'react';

type MetricKind = 'water' | 'steps' | 'reading' | 'budget';

export function MetricArt({ kind }: { kind: MetricKind }) {
  const prefix = React.useId();
  const paint = (name: string) => `url(#${prefix}-${name})`;
  const gradient = (name: string, colors: string[], diagonal = false) => (
    <linearGradient id={`${prefix}-${name}`} x2={diagonal ? '80%' : '0%'} y2="100%">
      {colors.map((color, index) => (
        <stop key={index} offset={index / (colors.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  );

  const book = (transform: string, cover: string, spine: string, edge: string) => (
    <g transform={transform}>
      <path fill={edge} d="M7 23 35 10l37 11v11q0 2-2 3L45 48q-2 1-5 0L9 37q-4-1-4-7t2-7Z" />
      <path fill={paint('paper')} d="m43 37 27-14q-2 5 0 9L44 46Z" />
      <path stroke="#b8a9d4" strokeWidth="1.1" d="m47 41 21-11m-14 5 11-6" />
      <path fill={spine} d="M9 23q-5 1-4 8t6 7l31 11q-3-6 1-13Z" />
      <path fill={paint(cover)} d="M7 24 33 10q2-1 5 0l32 10q4 1 1 3L43 38 9 26q-3-1-2-2Z" />
      <path stroke="#efeaff" strokeWidth="1.5" opacity=".68" d="m9 26 34 12 27-14" />
      <path stroke="#d3c4ff" strokeWidth="2" opacity=".65" d="M14 30q-1 3 0 6m21 1q-1 3 0 6" />
    </g>
  );

  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'water' && (
        <>
          <defs>
            {gradient('glass', ['#fff', '#b7edff', '#71c4f9'], true)}
            {gradient('water', ['#57e2ff', '#159cf7', '#2469d4'])}
            {gradient('surface', ['#e2ffff', '#64ecff', '#35bafa'], true)}
          </defs>
          <ellipse cx="40" cy="70" rx="23" ry="4" fill="#3183c7" opacity=".14" />
          <g transform="rotate(-6 38 40)">
            <path fill={paint('glass')} stroke="#75c6ee" strokeWidth="1.6" d="M13 16h48l-6 47c-1 10-35 10-36 0Z" />
            <ellipse cx="37" cy="16" rx="24" ry="7" fill="#baebff" stroke="#76bfe9" strokeWidth="1.5" />
            <ellipse cx="37" cy="16" rx="22.5" ry="6" stroke="white" strokeWidth="2" />
            <path fill={paint('water')} d="M17 31c8-5 16-4 23-2s11 2 17-2l-4 33c-1 8-31 8-32 0Z" />
            <path fill={paint('surface')} d="M17 31c8-7 14-6 23-3s11 2 17-2c0 10-34 13-40 5Z" />
            <path stroke="white" strokeWidth="1.5" d="M18 31q8-7 21-3t17-1" />
            <path stroke="white" strokeWidth="3.2" opacity=".8" d="m20 23 3 22m1 6 .5 5" />
            <path stroke="#bdf5ff" strokeWidth="2" opacity=".7" d="m54 37-2 15M26 65q10 3 21 0" />
            <g fill="#adf5ff">
              <circle cx="43" cy="41" r="3.5" />
              <circle cx="34" cy="49" r="2.5" />
              <circle cx="45" cy="55" r="1.8" />
              <circle cx="30" cy="40" r="1.4" />
            </g>
            <circle cx="42" cy="40" r="1.5" fill="#fff" />
          </g>
          <path fill={paint('water')} d="M70 10c-1 6 3 10-1 14-3 3-9 1-8-4 0-3 5-6 9-10Z" />
          <path stroke="#e4ffff" strokeWidth="2" d="m64 20 1-2" />
          <circle cx="68" cy="33" r="2.7" fill="#3abef9" />
          <circle cx="9" cy="39" r="3.7" fill={paint('water')} />
        </>
      )}
      {kind === 'steps' && (
        <>
          <defs>
            {gradient('mesh', ['#98fbd7', '#39dbad', '#00aa8c'], true)}
            {gradient('trim', ['#13bc98', '#007368'], true)}
            {gradient('sole', ['#fff', '#ecfffa', '#9edbd2'])}
          </defs>
          <ellipse cx="38" cy="67" rx="29" ry="4" fill="#006b5a" opacity=".14" />
          <g transform="rotate(-9 40 42)">
            <path stroke="#04856f" strokeWidth="4" d="M12 34 7 23q6-1 11 10" />
            <path fill="#045e59" d="M11 30c8-8 10 4 17 2 5-2 5-11 9-11l8 13-30 8Z" />
            <path fill="#016558" d="m6 52 69-3c3 14-16 16-31 15l-2-3-7 2-3-2H10q-6 0-4-9Z" />
            <path fill={paint('sole')} stroke="#67b9a6" d="M6 44q25 4 43 4t24-3c8 11-3 15-21 15-14 0-17-4-30-3L9 58q-8-1-3-14Z" />
            <path fill={paint('mesh')} d="M6 44q0-8 6-15c5-4 10 9 17 6q4-2 6-13l8 4c14 22 26 12 31 21-7 7-21 8-36 4-16-5-21 1-32-3Z" />
            <path fill={paint('trim')} d="M6 48q-1-9 4-16c5 8 7 6 14 9l6 8q-12 2-24-1Zm27-18 4-11q7 0 7 7l16 16-6 3Z" />
            <path fill="#bcffdf" d="M18 38c5 3 10 4 18-3l5 4c-7 7-17 7-23-1Zm11 10q7-1 14-8l4 3q-8 8-18 5Z" />
            <path fill="#049e88" d="M54 53c7-4 9-8 12-11q7 1 8 5-7 7-20 6Z" />
            <path stroke="#007867" strokeWidth="5.5" d="m34 31 8-4m-2 8 7-3m-1 7 6-3m0 7 5-4" />
            <path stroke="white" strokeWidth="3.6" d="m34 30 8-4m-2 8 7-3m-1 7 6-3m0 7 5-4" />
            <path stroke="#83dac3" strokeWidth="2.4" d="M10 53h11" />
            <path stroke="#fff" strokeWidth="1.7" d="M9 49c14 2 19-2 30 2s24 4 33-2" />
          </g>
        </>
      )}
      {kind === 'reading' && (
        <>
          <defs>
            {gradient('paper', ['#e5ddfa', '#fffaf0', '#ede6ff'])}
            {gradient('blue', ['#918aff', '#4e55d0'], true)}
            {gradient('lilac', ['#f1cdff', '#c182f4'], true)}
            {gradient('violet', ['#c2a4ff', '#966aff', '#7034d8'], true)}
          </defs>
          <ellipse cx="39" cy="69" rx="27" ry="5" fill="#532ca8" opacity=".15" />
          {book('translate(2 23)', 'blue', '#4d43bf', '#49379c')}
          {book('translate(-2 11)', 'lilac', '#a15fdd', '#8741bd')}
          {book('translate(1 -2)', 'violet', '#7135c9', '#51229e')}
          <path stroke="#d6bdff" strokeWidth="1.4" d="m15 23 21-11 28 9-21 11Z" />
          <path fill="#ffdf84" d="m29 20 12-6 15 5-12 6Z" />
          <path fill="#ff8f32" d="m54 35 9-5q4 0 4 4v15l-5-2-5 7V39q0-4-3-4Z" />
          <path fill="#ffca4e" d="m54 35 8-4q3 0 3 4v13l-4-2-4 6V39q0-4-3-4Z" />
        </>
      )}
      {kind === 'budget' && (
        <>
          <defs>
            {gradient('leather', ['#ffdb82', '#fcae42', '#db6b23'], true)}
            {gradient('tab', ['#ffca66', '#ed8e2e'])}
            {gradient('card', ['#65e4cb', '#149e91', '#087770'], true)}
          </defs>
          <ellipse cx="41" cy="68" rx="30" ry="5" fill="#ba5f17" opacity=".15" />
          <g transform="rotate(-6 40 40)">
            <path fill="#d27124" d="M7 29q0-7 7-8l46-7q9-1 9 7v30H9Z" />
            <path fill="#943c19" d="M9 29q0-5 6-6l46-6q5 0 5 5v17H9Z" />
            <g transform="rotate(15 42 26)">
              <rect x="18" y="12" width="46" height="30" rx="5" fill={paint('card')} />
              <path stroke="#a2ffea" strokeWidth="1.3" d="M20 14q1-1 4-1h35" />
              <rect x="23" y="17" width="10" height="7" rx="2" fill="#ffe093" />
              <path stroke="#d29a3b" d="M23 20h10m-7-3v7m4-7v7" />
              <path stroke="#b3ffeb" strokeWidth="2" d="M48 18h10" />
            </g>
            <path fill="#b95719" d="M7 27q1 4 9 4h48q6 0 6 7v23q0 7-7 7H16q-9 0-9-9Z" />
            <path fill={paint('leather')} d="M7 26q1 4 9 4h48q6 0 6 7v21q0 7-7 7H16q-9 0-9-9Z" />
            <path stroke="#fff0c1" strokeWidth="1.6" d="M9 29q2 2 7 2h47" />
            <path stroke="#be5e22" strokeWidth="1.4" strokeDasharray="2 3" d="M12 34q2 1 6 1h43q4 0 4 4v18q0 4-4 4H19q-7 0-7-6Z" />
            <path fill="#a34c18" d="M57 41h16v16H57a8 8 0 0 1 0-16Z" />
            <path fill={paint('tab')} stroke="#c46a22" d="M57 39h13q4 0 4 4v10q0 2-3 2H57a8 8 0 0 1 0-16Z" />
            <circle cx="58" cy="47" r="4.4" fill="#ab5319" />
            <circle cx="58" cy="46.5" r="3.2" fill="#ffea98" />
            <circle cx="57" cy="45.5" r="1.2" fill="white" />
          </g>
        </>
      )}
    </svg>
  );
}
