import React, { useState } from 'react';

const zones = [
  { name: 'Shoulders', color: '#f7a733', shape: 'M68 38L54 41Q36 41 35 64Q44 60 49 51Z' },
  { name: 'Chest', color: '#ef5388', shape: 'M69 44L54 46Q47 49 47 60Q54 69 68 63Z' },
  { name: 'Arms', color: '#388bfa', shape: 'M44 60Q32 63 32 79Q23 92 20 109L26 111L39 87Q43 77 47 68Z' },
  { name: 'Core', color: '#15b998', shape: 'M48 64L59 68 57 84 60 98 53 92ZM61 67L69 66V75H60ZM60 77H69V86H60ZM60 88H69V107L62 98Z' },
  { name: 'Legs', color: '#8a6eef', shape: 'M52 104L67 115L63 149H51Q43 125 52 104ZM52 153H62Q62 171 58 194H52Q46 164 52 153Z' },
];

export function ExerciseMap({ counts }: { counts: Record<string, number> }) {
  const [choice, setChoice] = useState('');
  const [preview, setPreview] = useState('');
  const active = preview || choice;
  const toggle = (name: string) => setChoice(v => v === name ? '' : name);
  return (
    <div className="well-body">
      <strong>Body map</strong>
      <svg viewBox="0 0 140 210" aria-hidden="true" className="well-figure">
        <defs>
          <linearGradient id="well-shadow">
            <stop stopColor="#93aed0"/><stop offset=".5" stopColor="#e3efff"/><stop offset="1" stopColor="#99b5da"/>
          </linearGradient>
          <path id="well-half" d="M70 26H63L62 35 48 40Q34 42 33 59L30 78 24 87 18 107 13 118 19 126 25 116 27 107 40 89 47 73 51 90 46 118 50 150Q44 164 51 192L45 201Q42 205 60 204L59 191 64 160 66 148 70 121Z"/>
        </defs>
        <ellipse cx="70" cy="204" rx="37" ry="4" fill="#7766c0" opacity=".16" />
        <use href="#well-half" fill="url(#well-shadow)" />
        <use href="#well-half" fill="url(#well-shadow)" transform="translate(140) scale(-1 1)" />
        <path d="M58 18Q56 3 70 3Q84 3 82 18Q79 33 70 33Q61 33 58 18" fill="url(#well-shadow)"/>
        {zones.map(({name,color,shape}) => (
          <g key={name} fill={counts[name.toLowerCase()] || active === name ? color : '#879eba'}
            opacity={active && active !== name ? .45 : 1}
            onMouseEnter={() => setPreview(name)} onMouseLeave={() => setPreview('')}
            onClick={() => toggle(name)} className="well-zone">
            <path d={shape}/><path d={shape} transform="translate(140) scale(-1 1)"/>
          </g>
        ))}
      </svg>
      <div className="well-muscles">
        {zones.map(({name,color}) => (
          <button key={name} type="button" onClick={() => toggle(name)} aria-pressed={name === choice}
            onMouseEnter={() => setPreview(name)} onMouseLeave={() => setPreview('')}>
            <i style={{background:color}} />{name}
          </button>
        ))}
      </div>
      <span aria-live="polite">{active ? `${active} · ${counts[active.toLowerCase()]} sets` : 'Select a muscle to see your sets'}</span>
    </div>
  );
}
