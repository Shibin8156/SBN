import React, { memo } from 'react';

function Mill() {
  return (
    <g className="meadow-mill">
      <ellipse cy="1" rx="60" ry="7" fill="#234935" opacity=".35" />
      <path d="M-29 0 L-17 -87 H17 L29 0Z" fill="#fff2c8"/>
      <path d="M8 -83H17L29 0H10Z" fill="#ca9773"/>
      <path d="M-25 -84 Q-14 -109 0 -111 Q20 -105 25 -84Z" fill="#c74232"/>
      <path d="M-6 0V-14a6 6 0 0 1 12 0V0Z" fill="#473835"/>
      <path d="M-23 -64H23 M-26 -31H26" stroke="#924132" strokeWidth="4"/>
      <path d="M-4 -52h8v12h-8Z" fill="#ffaf32" stroke="#603f31" strokeWidth="2"/>
      <g transform="translate(0 -79)">
        <g className="meadow-vanes">
          {[0,90,180,270].map(angle => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path d="M0 0V-73" stroke="#743d31" strokeWidth="4"/>
              <path d="M2 -72H18L12 -14H2Z" fill="#fffbe2" stroke="#bb774e" strokeWidth="1.2"/>
              <path d="M2 -60H17 M2 -48H15 M2 -36H14 M2 -24H13" stroke="#d09f76" strokeWidth="2"/>
            </g>
          ))}
          <circle r="8" fill="#863527"/><circle r="4" fill="#ffce62"/>
        </g>
      </g>
    </g>
  );
}

function Balloon() {
  return (
    <g className="meadow-balloon">
      <g className="meadow-float">
        <path d="M-11 31L-6 55H6L11 31" stroke="#72402e" fill="none" strokeWidth="2"/>
        <path d="M-8 50H8L6 61H-6Z" fill="#854023"/><path d="M-7 51H7V54H-7Z" fill="#ffbf5d"/>
        <path d="M-10 38C-22 19 -42 5 -38 -19C-32 -62 32 -62 38 -19C42 5 22 19 10 38Z" fill="url(#meadow-red)"/>
        <path d="M-7 38C-15 19 -53 -32 -5 -49C-30 -32 -8 15 -3 38Z M7 38C15 19 53 -32 5 -49C30 -32 8 15 3 38Z" fill="#fff1bd"/>
        <path d="M-11 36H11V40H-11Z" fill="#93371f"/>
      </g>
    </g>
  );
}

export const Meadow = memo(function Meadow() {
  return (
    <svg aria-hidden="true" className="meadow" viewBox="0 0 1200 420" preserveAspectRatio="none">
      <defs>
        <linearGradient id="meadow-sky" x2="0" y2="1">
          <stop stopColor="#1989eb"/><stop offset=".36" stopColor="#64d8fb"/><stop offset=".61" stopColor="#ffe7a7"/>
        </linearGradient>
        <linearGradient id="meadow-night" x2="0" y2="1">
          <stop stopColor="#101546"/><stop offset=".36" stopColor="#4149ad"/><stop offset=".63" stopColor="#f49bb0"/>
        </linearGradient>
        <linearGradient id="meadow-fields" x2="0" y2="1">
          <stop stopColor="#d1ed55"/><stop offset=".5" stopColor="#6fc143"/><stop offset="1" stopColor="#068373"/>
        </linearGradient>
        <linearGradient id="meadow-red"><stop stopColor="#c12d43"/><stop offset=".64" stopColor="#ff6746"/><stop offset="1" stopColor="#ffad40"/></linearGradient>
        <linearGradient id="meadow-lake" x2=".2" y2="1">
          <stop stopColor="#ceffed"/><stop offset=".32" stopColor="#4ee4e4"/><stop offset="1" stopColor="#087ad2"/>
        </linearGradient>
        <radialGradient id="meadow-glow">
          <stop stopColor="#fff4ae"/><stop offset=".38" stopColor="#fff8a6" stopOpacity=".78"/><stop offset="1" stopColor="#fff5b0" stopOpacity="0"/>
        </radialGradient>
        <g id="meadow-cloud">
          <path fill="#edfbff" d="M0 0 Q2 -16 31 -15 C37 -46 65 -50 84 -38 C109 -92 170 -57 165 -24 Q194 -36 210 -10 Q250 -9 256 0Z"/>
          <path fill="#c6ecff" d="M18 0 Q46 -12 74 -7 Q100 -36 132 -19 Q180 -14 183 -7 L223 0Z"/>
        </g>
        <g id="meadow-tree">
          <path d="M0 -72L-9 -42L-5 -43L-15 -24L-10 -26L-20 -5L-2 -5V0H2V-5H20L10 -26L15 -24L5 -43L9 -42Z" fill="currentColor"/>
          <path d="M0 -72L-9 -42L-5 -43L-15 -24L-10 -26L-20 -5L0 -8Z" fill="#083c55" opacity=".33"/>
        </g>
        <g id="meadow-bloom">
          <path d="M0 0Q-3 9 3 20M0 13L-8 7" stroke="#9bcb33" strokeWidth="2"/>
          <path d="M0 -2V2M-2 0H2" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/>
          <circle r="2" fill="#ffaf28"/>
        </g>
        <path id="meadow-swift" d="M-15 -5Q-6 -6 0 0Q8 -9 17 -7Q7 -4 0 5Q-6 -2 -15 -5"/>
      </defs>
      <path fill="url(#meadow-sky)" d="M0 0H1200V420H0Z"/>
      <g className="meadow-night">
        <path fill="url(#meadow-night)" d="M0 0H1200V420H0Z"/>
        {Array.from({length:80},(_,i)=><circle key={i} cx={i*137%1200} cy={i*53%198} r={.65+i%3*.45} fill="#fff"/>)}
      </g>
      <g className="meadow-orb">
        <g className="meadow-day">
          <circle className="meadow-pulse" r="166" fill="url(#meadow-glow)"/>
          <circle r="49" fill="#fff7a6"/><circle r="42" fill="#ffdf55"/>
          <g className="meadow-rays">{Array.from({length:16},(_,i)=><path key={i} transform={`rotate(${i*22.5})`} d="M0 -59V-76" stroke="#fff8bd" strokeWidth={i%2?3:6} strokeLinecap="round"/>)}</g>
        </g>
        <g className="meadow-night">
          <circle r="76" fill="#b8ebff" opacity=".1"/><circle r="55" fill="#b8ebff" opacity=".2"/>
          <path d="M15 -44A46 46 0 1 0 45 18A42 42 0 0 1 15 -44Z" fill="#fffde1"/>
        </g>
      </g>
      <g className="meadow-clouds">
        <use href="#meadow-cloud" transform="translate(331 127) scale(.85)"/>
        <use href="#meadow-cloud" transform="translate(686 165) scale(.55)"/>
        <use href="#meadow-cloud" transform="translate(903 123) scale(1.15)"/>
        <use href="#meadow-cloud" transform="translate(25 75) scale(.76)"/>
      </g>
      <g className="meadow-terrain">
        <path fill="#81cbdc" d="M0 282L395 139 475 206 545 153 595 194 617 180 688 227 755 184 806 205 925 133 1010 190 1140 134 1200 180V335H0Z"/>
        <path fill="#4295bc" d="M235 275L421 218 520 238 642 138 729 230 758 221 795 237 891 187 1008 254 1158 185 1200 212V335Z"/>
        <path fill="#c3f1f7" d="M520 238L642 138 616 190 588 200 565 228Z M891 187L805 235 866 223Z M853 177L925 133 901 172Z"/>
        <path fill="#fffdf1" d="M589 181L642 138 687 186 647 166 639 179 629 163 619 176 611 171Z M881 160L925 133 963 158 926 146 914 161 910 151Z"/>
        <path fill="#248c95" d="M0 223Q306 156 514 241T901 238T1200 236V354H0Z"/>
        <path fill="#67bd61" d="M0 282Q391 157 670 252T1200 210V390H0Z"/>
        <path fill="url(#meadow-fields)" d="M0 318Q276 204 558 283T935 274T1200 213V420H0Z"/>
        <path fill="#b8dc3c" d="M780 310Q962 251 1200 303V351Z"/>
        <path fill="#f6da59" d="M989 290Q1109 260 1200 269V283Q1120 272 989 290"/>
        <path fill="url(#meadow-lake)" d="M952 293C645 293 613 322 753 341S788 382 475 420H1023C1185 360 496 324 952 293Z"/>
        <g className="meadow-glints" stroke="#effffe" strokeWidth="2" strokeLinecap="round">
          <path d="M754 311h46m-88 8h20m27 16h31m47 14h50m-20 8h32m-7 10h47m-143 17h62m49 1h45m-188 12h44m8 7h20"/>
        </g>
        <path fill="#128867" d="M0 244Q265 207 469 302T800 370Q660 414 206 420H0Z M926 333Q1100 346 1200 300V420H1004Q1060 388 926 333"/>
        <path fill="#bae036" d="M399 300Q582 225 779 304Q682 302 534 351Z"/>
        <path fill="#ecbd55" d="M663 285Q536 319 640 334Q705 341 694 359L643 359Q667 351 594 336Q523 313 663 285Z"/>
        <path fill="#086858" d="M0 350Q356 246 622 383L746 420H0Z M867 420Q1109 355 1200 355V420Z"/>
        {[[490,310,.85],[519,306,.59],[542,303,.76],[730,296,.56],[746,296,.4],[881,285,.47],[899,283,.83],[926,281,.64],[1124,339,1.4],[1160,345,1.8],[1200,378,2.4],[482,371,1.38],[449,369,1.8],[514,370,.93]].map(([x,y,s])=>(
          <use key={x} href="#meadow-tree" color={s>1?'#09564f':'#168261'} transform={`translate(${x} ${y}) scale(${s})`}/>
        ))}
        <Mill/>
        <g className="meadow-flowers">
          {Array.from({length:76},(_,i)=>{
            const x=350+i*113%865;
            if(x>675&&x<968)return null;
            return <use key={i} href="#meadow-bloom" color={['#fff7d7','#ff7278','#ffe453','#ffb1d6'][i%4]}
              transform={`translate(${x} ${379+i*73%43+Math.round(14*Math.sin(x/90))}) scale(${.5+i%5*.21})`}/>;
          })}
        </g>
      </g>
      <g className="meadow-birds" fill="#133965">
        <use href="#meadow-swift" transform="translate(668 66) scale(.78)"/>
        <use href="#meadow-swift" transform="translate(693 49) scale(.55)"/>
        <use href="#meadow-swift" transform="translate(649 45) scale(.4)"/>
      </g>
      <Balloon/>
      <g className="meadow-sparks">
        {Array.from({length:18},(_,i)=><path key={i} d="M0 -6L1 -1 5 0 1 1 0 6 -1 1 -5 0 -1 -1Z" fill="#fffbb4"
          transform={`translate(${(i*137)%1180} ${286+i*53%127})`} style={{animationDelay:`-${i*1.7}s`}}/>)}
      </g>
    </svg>
  );
});
