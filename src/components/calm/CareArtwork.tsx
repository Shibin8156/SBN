import React, { memo } from 'react';

export const CareArtwork = memo(function CareArtwork() {
  return (
    <svg className="diary-art" aria-hidden="true" viewBox="0 0 440 214">
      <defs>
        <linearGradient id="diary-shell" x1=".3" x2=".63" y2="1">
          <stop stopColor="#ffffff"/><stop offset=".58" stopColor="#ecf5ff"/><stop offset="1" stopColor="#abc9f4"/>
        </linearGradient>
        <linearGradient id="diary-side" x2="0" y2="1">
          <stop stopColor="#d9f8ff"/><stop offset=".46" stopColor="#7299ea"/><stop offset="1" stopColor="#4450ac"/>
        </linearGradient>
        <linearGradient id="diary-rose" x2=".35" y2="1">
          <stop stopColor="#ffaaa7"/><stop offset=".3" stopColor="#ff676e"/><stop offset="1" stopColor="#ec2051"/>
        </linearGradient>
        <linearGradient id="diary-chrome">
          <stop stopColor="#5970a6"/><stop offset=".22" stopColor="#efffff"/>
          <stop offset=".55" stopColor="#a1c4e8"/><stop offset=".75" stopColor="white"/><stop offset="1" stopColor="#6180b6"/>
        </linearGradient>
        <path id="diary-aid" d="M-13 -29Q-13 -34 -8 -34H8Q13 -34 13 -29V-12H29Q34 -12 34 -7V7Q34 12 29 12H13V29Q13 34 8 34H-8Q-13 34 -13 29V12H-29Q-34 12 -34 7V-7Q-34 -12 -29 -12H-13Z"/>
        <path id="diary-star" d="M0 -13Q1 -1 10 0Q1 1 0 13Q-1 1 -10 0Q-1 -1 0 -13"/>
        <path id="diary-tube" d="M314 99C304 148 340 189 372 174C402 161 400 116 373 116C340 116 354 155 321 161L287 165"/>
      </defs>
      <g fill="none" stroke="#e8feff" opacity=".38">
        <ellipse cx="235" cy="108" rx="185" ry="62" transform="rotate(-14 235 108)" />
        <ellipse cx="235" cy="108" rx="201" ry="75" transform="rotate(14 235 108)" strokeDasharray="3 8"/>
      </g>
      <g className="diary-spark" fill="#fff6a9">
        <use href="#diary-star" x="121" y="47"/><use href="#diary-star" x="387" y="76"/>
        <use href="#diary-star" transform="translate(401 87) scale(.5)"/>
        <use href="#diary-star" transform="translate(68 161) scale(.7)"/>
        <use href="#diary-star" transform="translate(85 62) scale(.6)"/>
      </g>
      <g transform="translate(61 118) rotate(35)">
        <g className="diary-capsule">
          <rect x="-12" y="-30" width="24" height="60" rx="12" fill="url(#diary-shell)"/>
          <path d="M-12 0V-18A12 12 0 0 1 12 -18V0Z" fill="url(#diary-rose)"/>
          <path d="M-6 -19V-8" stroke="white" opacity=".6" strokeWidth="4" strokeLinecap="round"/>
        </g>
      </g>
      <g transform="rotate(-8 213 108)">
        <path d="M178 69V45Q178 28 196 28H237Q255 28 255 45V69" fill="none" stroke="#af2859" strokeWidth="16"/>
        <path d="M175 66V44Q175 25 193 25H234Q252 25 252 44V66" fill="none" stroke="url(#diary-rose)" strokeWidth="13"/>
        <rect x="126" y="57" width="190" height="128" rx="27" fill="url(#diary-side)"/>
        <rect x="114" y="57" width="184" height="127" rx="26" fill="#4e6fb2"/>
        <rect x="108" y="54" width="184" height="127" rx="26" fill="url(#diary-shell)" stroke="#eefaff" strokeWidth="2"/>
        <path d="M114 80Q115 59 137 59H267" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
        <rect x="136" y="51" width="22" height="16" rx="5" fill="url(#diary-chrome)"/>
        <rect x="242" y="51" width="22" height="16" rx="5" fill="url(#diary-chrome)"/>
        <g transform="translate(197 115)" className="diary-emblem">
          <use href="#diary-aid" y="6" fill="#b42452"/>
          <use href="#diary-aid" fill="url(#diary-rose)"/>
          <path d="M-9 -15V-27Q-9 -30 -5 -30H6" stroke="#ffd9c9" strokeLinecap="round" strokeWidth="3" fill="none"/>
        </g>
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M296 24Q287 18 280 32L278 59M348 32Q359 30 357 47L353 71" stroke="url(#diary-chrome)" strokeWidth="8"/>
        <path d="M292 23L301 25M352 33L343 31" stroke="#27356c" strokeWidth="11"/>
        <path d="M278 55C272 108 337 130 353 68" stroke="#1e2966" strokeWidth="12"/>
        <use href="#diary-tube" stroke="#19245e" strokeWidth="12"/>
        <use href="#diary-tube" stroke="#4657a2" strokeWidth="3" transform="translate(-2 -2)"/>
      </g>
      <circle cx="274" cy="161" r="25" fill="#34458e"/>
      <circle cx="270" cy="158" r="24" fill="url(#diary-chrome)"/>
      <circle cx="270" cy="158" r="18" fill="#273c75"/>
      <circle cx="270" cy="158" r="13" fill="url(#diary-shell)"/>
      <circle cx="267" cy="154" r="5" fill="white" opacity=".7"/>
    </svg>
  );
});
