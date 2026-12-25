import React, { memo } from 'react';

// The silhouettes are reused down the ridges. Keep the spacing stable across renders.
function Pines({ from, to, step, y, size, color }: {
  from: number; to: number; step: number; y: (x: number) => number; size: number; color: string;
}) {
  return (
    <g fill={color}>
      {Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => {
        const x = from + i * step + Math.sin(i * 23) * step / 3;
        const scale = size * (0.7 + Math.cos(x * 1.7) * 0.25 + Math.sin(i * 0.84) * 0.14);
        return <use key={i} href="#life-pine" transform={`translate(${x.toFixed(1)} ${y(x).toFixed(1)}) scale(${scale.toFixed(2)})`} />;
      })}
    </g>
  );
}

function Cabin() {
  return (
    <g transform="translate(972 146)">
      <path className="life-smoke" d="M67 9 Q60 1 69 -8 T65 -27 T74 -44" stroke="#fff3dc" fill="none" strokeWidth="4" strokeLinecap="round" />
      <path d="M62 28 V1 H72 V28" fill="#603f39" />
      <path d="M60 1 V-2 H74 V1" fill="#312e30" />
      <path d="M2 83 V39 L35 7 H93 L121 46 V83Z" fill="#6e3930" />
      <path d="M2 83 V39 L35 7 64 44 V83Z" fill="#ad562c" />
      <path d="M2 80 V40 L35 9 64 43 V80 H57 V45 L35 18 7 44 V80Z" fill="#e58640" />
      <path d="M-10 48 L34 0 H99 L137 48 H62 L34 12 -3 48Z" fill="#253c3d" />
      <path d="M-10 48 L34 0 H99 L101 3 H35 L-5 48Z" fill="#ffb455" />
      <path d="M34 5 L66 47 H132 L98 5Z" fill="#345054" />
      <path d="M46 7 L75 44 M60 7 L89 44 M74 7 L103 44 M88 7 L117 44" stroke="#497071" strokeWidth="2" />
      <path d="M-4 83 H135 V89 H-4Z" fill="#172e31" />
      <path d="M8 47 H56 V83 H8Z M70 52 H114 V75 H70Z M25 26 H42 V43 H25Z" fill="#402b26" />
      <path d="M11 50 H23 V71 H11Z M27 50 H38 V81 H27Z M42 50 H53 V71 H42Z M73 55 H90 V72 H73Z M95 55 H111 V72 H95Z M28 29 H39 V40 H28Z" fill="url(#life-window)" />
      <path d="M12 59 H52 M73 63 H111 M82 55 V72 M103 55 V72 M33 29 V40 M28 34 H39" stroke="#713420" strokeWidth="1.8" />
      <path d="M58 78 H132 M66 73 H132 M65 73 V84 M78 73 V84 M91 73 V84 M104 73 V84 M117 73 V84 M130 73 V84" stroke="#372922" strokeWidth="3" />
      <circle cx="31" cy="59" r="46" fill="url(#life-glow)" opacity=".38" />
    </g>
  );
}

export const LakeScene = memo(function LakeScene() {
  return (
    <svg className="life-scene" aria-hidden="true" viewBox="0 0 1200 330" preserveAspectRatio="none">
      <defs>
        <linearGradient id="life-sky" x2="0" y2="1">
          <stop stopColor="#71bcc6" />
          <stop offset=".32" stopColor="#fdd28d" />
          <stop offset=".6" stopColor="#ff9b68" />
        </linearGradient>
        <radialGradient id="life-glow">
          <stop stopColor="#fffbc6" />
          <stop offset=".4" stopColor="#ffdb75" stopOpacity=".84" />
          <stop offset="1" stopColor="#ff9750" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="life-window" x2="0" y2="1">
          <stop stopColor="#fff6a3" />
          <stop offset="1" stopColor="#ff8721" />
        </linearGradient>
        <linearGradient id="life-ridge" x2=".12" y2="1">
          <stop stopColor="#466881" />
          <stop offset="1" stopColor="#edac88" />
        </linearGradient>
        <linearGradient id="life-lake" x2=".06" y2="1">
          <stop stopColor="#fac797" />
          <stop offset=".26" stopColor="#79bbb4" />
          <stop offset=".6" stopColor="#289099" />
          <stop offset="1" stopColor="#09546a" />
        </linearGradient>
        <linearGradient id="life-glitter">
          <stop stopColor="#ffb956" stopOpacity="0" />
          <stop offset=".5" stopColor="#ffea9f" />
          <stop offset="1" stopColor="#ffb956" stopOpacity="0" />
        </linearGradient>
        <path id="life-pine" d="M0 -100 L-5 -80 -2 -82 -10 -68 -5 -70 -13 -55 -6 -59 -17 -43 -9 -46 -19 -33 -12 -35 -23 -19 -15 -21 -26 -8 -2 -11 -2 0 2 0 2 -11 24 -7 15 -21 21 -18 11 -34 19 -31 8 -48 16 -44 6 -59 13 -55 5 -71 10 -68 3 -82 6 -79Z" />
        <path id="life-bird" d="M-13 -4 Q-5 -4 0 0 Q4 -6 14 -7 Q5 -3 0 4 Q-6 -1 -13 -4" />
      </defs>
      <path fill="url(#life-sky)" d="M0 0H1200V220H0Z" />
      <circle cx="813" cy="96" r="220" fill="url(#life-glow)" />
      <g fill="#fff0c4">
        <path d="M533 63 Q587 59 601 52 C608 48 629 49 636 53 C658 51 672 55 679 59 Q707 60 742 63Z" opacity=".63" />
        <path d="M859 47 Q898 44 903 39 Q917 33 937 35 Q956 20 992 31 Q1004 30 1017 37 Q1051 37 1094 44Z" opacity=".72" />
        <path d="M947 56 L1061 52 1128 56Z M708 33L767 31 812 33Z" opacity=".55" />
        <path d="M689 101L773 91 922 98 841 102Z" />
      </g>
      <circle cx="813" cy="95" r="43" fill="#fffdd6" />
      <g className="life-birds" fill="#284e51">
        <use href="#life-bird" transform="translate(703 52) rotate(10) scale(.79)" />
        <use href="#life-bird" transform="translate(732 65) rotate(8) scale(.55)" />
        <use href="#life-bird" transform="translate(751 47) rotate(-6) scale(.39)" />
        <use href="#life-bird" transform="translate(885 72) scale(.43)" />
      </g>
      {/* Bands of sunlit rock recede into the haze around the lake. */}
      <path fill="#eea476" d="M410 160 L717 105 754 122 777 111 806 132 829 126 845 115 868 121 929 77 1031 120V207H410Z" />
      <path fill="#cc8870" d="M657 147L718 111 765 138 779 134 813 152 881 119 908 135 1038 94V220H657Z" />
      <path fill="url(#life-ridge)" d="M806 186 L889 122 904 118 960 74 982 89 1008 63 1041 36 1054 51 1063 53 1138 109 1200 82 V218 H806Z" />
      <path fill="#ffcf93" d="M880 131 L960 74 982 89 1008 63 1041 36 1017 74 1020 85 996 96 973 137 985 100 952 116 963 96 959 82 915 120Z" />
      <path fill="#ffe9bd" d="M984 90 L1041 36 1054 51 1063 53 1080 67 1056 59 1053 65 1040 48 1031 65 1029 56 1009 78 1009 71Z" />
      <path fill="#627682" d="M207 124L369 63 426 84 486 27 504 47 519 50 572 95 612 71 635 87 661 70 690 101 700 98 747 139 768 142 808 176 866 210H205Z" />
      <path fill="#ffbc88" d="M486 27 L504 47 519 50 572 95 536 79 501 50 518 75 499 61 508 82Z M612 71 L634 88 660 70 690 101 700 98 747 139 699 115 682 111 660 76 669 106 650 91 626 102Z" />
      <path d="M901 146 L963 119 996 117 1041 92 1080 88 1200 54V220H747Z" fill="#426878" />
      <path d="M1200 97 L1102 103 1018 128 959 137 927 153 880 163 810 205 1200 216Z" fill="#2c5963" />
      <path d="M170 81 L434 55 501 106 563 115 612 107 684 141 717 144 829 208H170Z" fill="#376774" />
      <path d="M213 109 Q493 74 630 143 L790 206 824 213 H213Z" fill="#215560" />
      <Pines from={511} to={777} step={5.6} y={x => 148 + (x - 630) * .39} size={.17} color="#215560" />
      <path fill="#e8ae83" d="M718 199 Q769 201 801 190 T910 175 L956 220H712Z" opacity=".62" />
      <path d="M0 205H1200V330H0Z" fill="url(#life-lake)" />
      <path d="M746 205 H878 L925 326 H705Z" fill="url(#life-glitter)" opacity=".75" />
      <path fill="#579d99" opacity=".59" d="M651 258L784 216 700 211 727 206 376 210 434 286Z M852 213L1200 202 1200 300 941 267 978 255 897 240 957 238Z" />
      <g strokeLinecap="round">
        {Array.from({length: 58}, (_, i) => {
          const x = 550 + (i * 193) % 467;
          const y = 208 + (i * 37) % 120;
          return <path key={i} stroke={i % 3 ? '#b8f8e1' : '#004354'} strokeWidth={1 + i % 3 * .42}
            opacity=".42" d={`M${x} ${y}h${8 + (i * 7) % 85}`} />;
        })}
        <g className="life-glints" stroke="#fff7b1">
          {Array.from({length: 32}, (_, i) => (
            <path key={i} strokeWidth={1.4 + i % 3 * .7} d={`M${792 + Math.round(Math.sin(i * 52) * (10 + i))} ${206 + i * 3.7}h${5 + (i * 17) % 45}`} />
          ))}
        </g>
      </g>
      <path fill="#265c59" d="M851 213 L923 194 982 177 1051 175 1200 92 V211Z" />
      <Pines from={880} to={1175} step={7} y={x => 216 - (x - 880) * .33} size={.32} color="#265c59" />
      <path fill="#164541" d="M893 239 L971 211 1036 205 1200 129V244Z" />
      <Pines from={941} to={1200} step={14} y={x => 231 - (x - 941) * .32} size={.65} color="#164541" />
      <path fill="#0c4548" d="M0 33L367 49 522 142 650 188 754 219 0 229Z" />
      <Pines from={422} to={708} step={9} y={x => 161 + (x - 550) * .36} size={.36} color="#0c4548" />
      <path fill="#08353a" d="M0 27L420 100 585 219 718 260 0 269Z" />
      <Pines from={340} to={642} step={19} y={x => 217 + (x - 550) * .46} size={1.12} color="#08353a" />
      <path fill="#c48b36" d="M875 251 Q916 241 932 227 T1064 219 L1200 182 V288 L1046 275Z" />
      <Pines from={905} to={971} step={13} y={x => 248 - (x - 905) * .27} size={.51} color="#173c37" />
      <Cabin />
      <path fill="#655c2e" d="M894 251Q965 240 991 229Q1023 241 1088 227L1200 206V326Z" />
      <path fill="#ffbc5d" d="M1000 231 Q1046 232 1009 244 T1053 269 L1096 284 Q985 260 993 251 T1000 231" />
      <path fill="#083638" d="M857 252L911 241 959 246 993 264 1084 267 1127 207 1200 186V330H1052L995 294 1019 282 960 269 979 260Z" />
      <g fill="#0a3a37">
        <use href="#life-pine" transform="translate(1145 259) scale(2)" />
        <use href="#life-pine" transform="translate(1106 247) scale(1.41)" />
        <use href="#life-pine" transform="translate(967 235) scale(.81)" />
      </g>
      <path fill="#062b2e" d="M0 75L395 147 526 233Q605 286 743 302L788 330H0Z M834 330Q918 294 1049 293L1200 182V330Z" />
      <g fill="#062b2e">
        <use href="#life-pine" transform="translate(1191 268) scale(3.1)" />
        <use href="#life-pine" transform="translate(525 282) scale(1.86)" />
        <use href="#life-pine" transform="translate(578 290) scale(1.45)" />
        <use href="#life-pine" transform="translate(616 296) scale(.89)" />
        <use href="#life-pine" transform="translate(659 306) scale(.69)" />
        <use href="#life-pine" transform="translate(438 240) scale(2.68)" />
      </g>
      <g strokeLinecap="round">
        {Array.from({length: 60}, (_, i) => {
          const x = 532 + (i * 31) % 188;
          const y = 262 + (x - 532) * .32 + 15 * Math.cos(i);
          return <path key={i} stroke={['#c47e39', '#e9ad4b', '#257661', '#58aa7e'][i % 4]}
            strokeWidth={i % 3 + 1.8} d={`M${x} ${y}l${i % 11 - 5} ${-3 - i % 8}`} />;
        })}
      </g>
    </svg>
  );
});
