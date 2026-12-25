import React from 'react';

// The paper calendar always shows the selected local date.
export function CalendarArtwork({ date }: { date: Date }) {
  const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  return (
    <svg className="agenda-art" aria-hidden="true" viewBox="0 0 440 200">
      <defs>
        <linearGradient id="agenda-paper" x2=".25" y2="1">
          <stop stopColor="#fff"/><stop offset=".75" stopColor="#f4f6ff"/><stop offset="1" stopColor="#c6d1ff"/>
        </linearGradient>
        <linearGradient id="agenda-binding" x2=".1" y2="1">
          <stop stopColor="#ffab80"/><stop offset=".5" stopColor="#ff716a"/><stop offset="1" stopColor="#e53459"/>
        </linearGradient>
        <linearGradient id="agenda-gold" x2=".9" y2=".3">
          <stop stopColor="#ff9319"/><stop offset=".43" stopColor="#ffed95"/><stop offset=".76" stopColor="#ffbd2e"/><stop offset="1" stopColor="#fa8025"/>
        </linearGradient>
        <linearGradient id="agenda-rim" x2=".75" y2="1">
          <stop stopColor="#a7fff5"/><stop offset=".47" stopColor="#4ee3ef"/><stop offset="1" stopColor="#1470cd"/>
        </linearGradient>
        <path id="agenda-star" d="M0 -15 Q2 -2 13 0 Q2 2 0 15 Q-2 2 -13 0 Q-2 -2 0 -15" />
      </defs>
      <g className="agenda-starlight" fill="#ffef98">
        <use href="#agenda-star" x="155" y="78" />
        <use href="#agenda-star" x="379" y="42" />
        <use href="#agenda-star" transform="translate(359 23) scale(.48)" />
        <use href="#agenda-star" transform="translate(141 159) scale(.55)" />
        <use href="#agenda-star" transform="translate(403 120) scale(.52)" />
      </g>
      <path d="M-20 129 C25 165 134 158 103 121 S45 173 159 118 Q235 79 362 76 T453 164" stroke="#e5f6ff" opacity=".68" strokeDasharray="5 7" strokeLinecap="round" strokeWidth="2" fill="none"/>
      <g className="agenda-plane">
        <path fill="#e6fcff" d="M25 65L122 31 88 99 70 77Z"/>
        <path fill="#97d2ff" d="M25 65L122 31 60 74 70 77 88 99 80 73Z"/>
        <path fill="#5a85e3" d="M60 74L122 31 71 80 56 91Z"/>
        <path fill="#b2eeff" d="M56 91L71 80 76 85Z"/>
      </g>
      <g transform="rotate(-9 256 100)">
        <path d="M292 55L322 40 362 155 270 155Z" fill="#5660b4"/>
        <path d="M314 51L325 49 362 155H348Z" fill="#a9baff"/>
        <rect x="186" y="44" width="148" height="127" rx="21" fill="#8497d9"/>
        <rect x="182" y="40" width="148" height="127" rx="21" fill="#c4cefd"/>
        <rect x="178" y="35" width="148" height="128" rx="21" fill="url(#agenda-paper)"/>
        <path d="M178 82V56Q178 35 199 35H305Q326 35 326 56V82Z" fill="url(#agenda-binding)"/>
        <path d="M179 80H325" stroke="#ad214d" strokeWidth="3" opacity=".45"/>
        {[202,302].map(x => (
          <g key={x}>
            <circle cx={x} cy="49" r="8" fill="#993558"/>
            <rect x={x-5} y="21" width="10" height="32" rx="5" fill="url(#agenda-gold)"/>
          </g>
        ))}
        <text x="252" y="67" fill="#fff" textAnchor="middle" fontSize="22" fontWeight="800" letterSpacing="3">{month}</text>
        <text key={date.getTime()} className="agenda-number" x="250" y="145" fill="#233d85" textAnchor="middle" fontSize="72" fontWeight="700">{date.getDate()}</text>
      </g>
      <g transform="translate(340 135) rotate(12)">
        <circle cy="5" r="45" fill="#2156b4"/>
        <circle r="45" fill="url(#agenda-rim)"/>
        <circle r="37" fill="#235fba"/><circle cy="2" r="36" fill="url(#agenda-paper)"/>
        {Array.from({length:12},(_,i)=><path key={i} d="M0 -30V-26" transform={`rotate(${i*30})`} strokeWidth="3" strokeLinecap="round" stroke="#6985bf"/>)}
        <path d="M-13 -10L0 0 15 -15" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" stroke="#193d7f"/>
        <path className="agenda-hand" d="M0 4V-23" strokeWidth="2" stroke="#ef4558"/>
        <circle r="4" fill="#f44358"/>
      </g>
    </svg>
  );
}
