import React, { memo } from 'react';

export const HeartArt = memo(function HeartArt() {
  return (
    <svg className="well-heart" aria-hidden="true" viewBox="0 0 288 195">
      <defs>
        <radialGradient id="well-ruby" cx=".34" cy=".24" r=".76">
          <stop stopColor="#ffaf9e" />
          <stop offset=".35" stopColor="#ff656e" />
          <stop offset=".76" stopColor="#f33262" />
          <stop offset="1" stopColor="#b21652" />
        </radialGradient>
        <linearGradient id="well-cross" x2="0.6" y2="1">
          <stop stopColor="#fff" /><stop offset="1" stopColor="#86fff0" />
        </linearGradient>
        <path id="well-plus" d="M-5 -15Q-5 -17 -3 -17H3Q5 -17 5 -15V-5H15Q17 -5 17 -3V3Q17 5 15 5H5V15Q5 17 3 17H-3Q-5 17 -5 15V5H-15Q-17 5 -17 3V-3Q-17 -5 -15 -5H-5Z" />
        <path id="well-flash" d="M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12" />
        <path id="well-beat" d="M72 95H107L117 80 130 114 146 61 158 103 169 88 175 95H215" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </defs>
      <g fill="none" stroke="#cffeff" opacity=".28">
        <circle cx="145" cy="96" r="91" strokeDasharray="2 7" strokeWidth="2" />
        <ellipse cx="145" cy="97" rx="133" ry="47" transform="rotate(-23 145 97)" />
        <ellipse cx="145" cy="97" rx="138" ry="37" transform="rotate(26 145 97)" />
      </g>
      <g className="well-floating" fill="url(#well-cross)">
        <use href="#well-plus" transform="translate(45 61) rotate(-16) scale(.89)" />
        <use href="#well-plus" transform="translate(244 130) rotate(19) scale(.71)" />
      </g>
      <g className="well-shine" fill="#ffed9e">
        <use href="#well-flash" transform="translate(218 30)"/>
        <use href="#well-flash" transform="translate(78 155) scale(.9)"/>
        <use href="#well-flash" transform="translate(93 164) scale(.5)"/>
        <use href="#well-flash" transform="translate(233 43) scale(.5)"/>
      </g>
      <g className="well-pulse">
        <path d="M144 64C114 14 47 53 78 109Q91 137 144 169Q201 136 213 104C236 49 170 19 144 64" fill="#ac1852"/>
        <path d="M144 59C111 10 49 47 76 101Q89 129 144 162Q197 131 211 100C236 49 175 9 144 59" fill="url(#well-ruby)"/>
        <path d="M83 78Q88 50 114 53" fill="none" stroke="#fff5da" opacity=".7" strokeWidth="6" strokeLinecap="round"/>
        <path d="M159 56Q180 36 202 58Q178 47 159 56" fill="#ffc2b5" opacity=".7" />
        <use href="#well-beat" stroke="#a81850" opacity=".38" strokeWidth="7" transform="translate(0 3)"/>
        <use href="#well-beat" stroke="#fff7ec" strokeWidth="6" />
        <use href="#well-beat" className="well-trace" stroke="#fff" strokeWidth="8" strokeDasharray="24 270"/>
      </g>
    </svg>
  );
});

function Reef({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`well-reef well-${side}`} viewBox="0 0 330 255" aria-hidden="true">
      <defs>
        <linearGradient id={`sea-leaf-${side}`} x2=".3" y2="1">
          <stop stopColor="#71f9c4" /><stop offset="1" stopColor="#008092" />
        </linearGradient>
        <linearGradient id={`sea-fish-${side}`} x2=".15" y2="1">
          <stop stopColor={side === 'left' ? '#ffe460' : '#ffd798'}/>
          <stop offset=".65" stopColor={side === 'left' ? '#ff9131' : '#ff7760'}/>
          <stop offset="1" stopColor={side === 'left' ? '#e9532b' : '#d53360'}/>
        </linearGradient>
        <g id={`sea-plant-${side}`}>
          <path d="M0 0C-66 -47 21 -77 -12 -151C42 -113 -27 -55 0 0" fill={`url(#sea-leaf-${side})`}/>
          <path d="M3 0C-20 -46 43 -46 34 -111C65 -54 10 -47 3 0M-5 0Q-50 -43 -40 -95Q-76 -58 -5 0" fill="#13c1aa"/>
          <path d="M0 0Q11 -50 52 -63Q24 -28 0 0M0 0Q-12 -56 -56 -57Z" fill="#00788d"/>
        </g>
        <g id={`sea-swimmer-${side}`}>
          <path d="M-20 -4Q-30 -14 -42 -12L-38 -2 -42 14Q-31 15 -20 3M-12 -9Q-5 -28 10 -12M-12 10Q-5 24 3 12" fill="#ef6539"/>
          <path d="M-26 0C-5 -27 23 -16 27 0C23 16 -6 27 -26 0" fill={`url(#sea-fish-${side})`}/>
          <path d="M-13 -11Q-19 0 -11 12L-6 14Q-13 0 -7 -14ZM3 -16Q-2 0 6 16L12 14Q4 0 10 -15Z" fill="#fff7e7"/>
          <circle cx="16" cy="-3" r="4.5" fill="#fff"/><circle cx="17" cy="-3" r="2.8" fill="#143e61"/>
          <circle cx="18" cy="-4" r="1" fill="#fff"/>
          <path d="M16 5Q19 8 23 4" stroke="#993145" strokeWidth="1.3" fill="none" strokeLinecap="round"/>
        </g>
      </defs>
      <g transform={side === 'right' ? 'translate(330 0) scale(-1 1)' : undefined}>
        <g opacity=".3" fill="#00628c">
          {Array.from({length:6},(_,i)=>(
            <path key={i} transform={`translate(${48+i*34} ${70+Math.sin(i*17)*18}) scale(${.65+i%3*.15})`}
              d="M-9 0Q0 -10 13 0Q0 10 -9 0L-15 5V-5Z"/>
          ))}
        </g>
        <use href={`#sea-plant-${side}`} transform="translate(65 251) rotate(-9) scale(1.1)" opacity=".76"/>
        <use href={`#sea-plant-${side}`} transform="translate(162 263) rotate(23) scale(.67)" opacity=".8"/>
        <path fill="#0576a2" d="M0 203Q29 169 78 219Q138 202 194 248L300 255H0Z"/>
        <path d="M115 249Q114 218 126 178M118 221Q96 214 99 192M121 203Q151 195 145 173M125 223Q147 224 153 205" stroke="#ff9072" strokeWidth="8" strokeLinecap="round" fill="none"/>
        <use href={`#sea-plant-${side}`} transform="translate(29 269) rotate(15) scale(.84)"/>
        <path d="M0 220Q49 211 76 242Q107 211 132 239Q175 222 208 255H0Z" fill="#075885"/>
        <g transform={side === 'left' ? 'translate(192 119)' : 'translate(191 158)'}>
          <g className="well-swim">
            <use href={`#sea-swimmer-${side}`} />
            <use href={`#sea-swimmer-${side}`} transform="translate(-55 25) scale(.62)"/>
          </g>
        </g>
        {Array.from({length:10},(_,i)=>(
          <g key={i} transform={`translate(${22+i*61%245} ${75+i*49%150})`}>
            <circle className="well-bubble" r={3+i%4*1.4} fill="#fff" fillOpacity=".16" stroke="#efffff" strokeWidth="1.3"
              style={{animationDelay:`-${i*1.1}s`}} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export const Lagoon = memo(function Lagoon() {
  return (
    <div className="well-sea" aria-hidden="true">
      <div className="well-light" />
      <Reef side="left" /><Reef side="right" />
    </div>
  );
});
