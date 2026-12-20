import DOMPurify from 'dompurify';

export interface SvgLayerInfo {
  index: number;
  id: string;
  label: string;
  visible: boolean;
  fill?: string;
}

export interface SvgTextNodeInfo {
  index: number;
  text: string;
  fill?: string;
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg || !rawSvg.trim()) return '';
  if (typeof window === 'undefined') {
    return rawSvg;
  }
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ['use'],
  });
}

export function parseSvgLayersAndTexts(sanitizedSvg: string): {
  layers: SvgLayerInfo[];
  texts: SvgTextNodeInfo[];
} {
  if (typeof window === 'undefined' || !sanitizedSvg.trim()) {
    return { layers: [], texts: [] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizedSvg, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return { layers: [], texts: [] };

  const directGroups = Array.from(svgEl.children).filter(
    (el) => el.tagName.toLowerCase() === 'g'
  );
  const groups =
    directGroups.length > 0
      ? directGroups
      : Array.from(svgEl.querySelectorAll('g')).slice(0, 24);

  const layers: SvgLayerInfo[] = groups.map((g, idx) => {
    const id = g.getAttribute('id') || `layer-${idx + 1}`;
    const aria = g.getAttribute('aria-label') || g.getAttribute('data-name');
    const firstText = g.querySelector('text')?.textContent?.trim();
    const label = aria || (firstText ? `${id} (${firstText.slice(0, 22)})` : id);
    const display = g.getAttribute('display');
    const style = g.getAttribute('style') || '';
    const hidden = display === 'none' || /display\s*:\s*none/i.test(style);
    const fill =
      g.getAttribute('fill') ||
      g.querySelector('[fill]')?.getAttribute('fill') ||
      undefined;
    return { index: idx, id, label, visible: !hidden, fill };
  });

  const texts: SvgTextNodeInfo[] = Array.from(svgEl.querySelectorAll('text')).map(
    (el, idx) => ({
      index: idx,
      text: el.textContent || '',
      fill: el.getAttribute('fill') || undefined,
    })
  );

  return { layers, texts };
}

export function mutateSvgDocument(
  sanitizedSvg: string,
  mutator: (svgEl: SVGSVGElement, doc: Document) => void
): string {
  if (typeof window === 'undefined' || !sanitizedSvg.trim()) return sanitizedSvg;
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizedSvg, 'image/svg+xml');
  const svgEl = doc.querySelector('svg') as SVGSVGElement | null;
  if (!svgEl) return sanitizedSvg;
  mutator(svgEl, doc);
  const serialized = new XMLSerializer().serializeToString(svgEl);
  return sanitizeSvgMarkup(serialized);
}

export function getEditableGroups(svgEl: SVGSVGElement): Element[] {
  const direct = Array.from(svgEl.children).filter(
    (el) => el.tagName.toLowerCase() === 'g'
  );
  return direct.length > 0 ? direct : Array.from(svgEl.querySelectorAll('g')).slice(0, 24);
}

export function toggleSvgLayerVisibility(sanitizedSvg: string, layerIdx: number): string {
  return mutateSvgDocument(sanitizedSvg, (svgEl) => {
    const groups = getEditableGroups(svgEl);
    const target = groups[layerIdx];
    if (!target) return;
    const isHidden = target.getAttribute('display') === 'none';
    if (isHidden) {
      target.removeAttribute('display');
    } else {
      target.setAttribute('display', 'none');
    }
  });
}

export function moveSvgLayer(
  sanitizedSvg: string,
  layerIdx: number,
  direction: -1 | 1
): string {
  return mutateSvgDocument(sanitizedSvg, (svgEl) => {
    const groups = getEditableGroups(svgEl);
    const target = groups[layerIdx];
    const swapWith = groups[layerIdx + direction];
    if (!target || !swapWith || target.parentNode !== swapWith.parentNode) return;
    const parent = target.parentNode!;
    if (direction === -1) {
      parent.insertBefore(target, swapWith);
    } else {
      parent.insertBefore(swapWith, target);
    }
  });
}

export function updateSvgTextCopy(
  sanitizedSvg: string,
  textIdx: number,
  nextValue: string
): string {
  return mutateSvgDocument(sanitizedSvg, (svgEl) => {
    const texts = Array.from(svgEl.querySelectorAll('text'));
    const node = texts[textIdx];
    if (node) {
      node.textContent = nextValue;
    }
  });
}

export function recolorSvgLayer(
  sanitizedSvg: string,
  layerIdx: number,
  nextColor: string
): string {
  return mutateSvgDocument(sanitizedSvg, (svgEl) => {
    const groups = getEditableGroups(svgEl);
    const g = groups[layerIdx];
    if (!g) return;
    g.setAttribute('fill', nextColor);
    const children = Array.from(g.querySelectorAll('path, rect, circle, ellipse, polygon, text'));
    for (const child of children) {
      const currFill = child.getAttribute('fill');
      if (currFill && currFill !== 'none' && currFill !== 'transparent') {
        child.setAttribute('fill', nextColor);
      }
      const currStroke = child.getAttribute('stroke');
      if (currStroke && currStroke !== 'none') {
        child.setAttribute('stroke', nextColor);
      }
    }
  });
}

export const STARTER_SVG_TEMPLATES: Array<{ id: string; title: string; svg: string }> = [
  {
    id: 'emergency-card',
    title: 'Emergency Care Card',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <g id="background-card" aria-label="Card Background">
    <rect x="8" y="8" width="624" height="344" rx="24" fill="#0f172a" stroke="#2dd4bf" stroke-width="3"/>
  </g>
  <g id="header-badge" aria-label="Header Badge">
    <rect x="32" y="32" width="180" height="34" rx="17" fill="#2dd4bf"/>
    <text x="122" y="54" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#090e13">MEDICAL PROFILE</text>
  </g>
  <g id="patient-title" aria-label="Name and Condition">
    <text x="32" y="114" font-family="sans-serif" font-size="30" font-weight="700" fill="#f8fafc">Shibin Kuriakose</text>
    <text x="32" y="146" font-family="sans-serif" font-size="16" fill="#94a3b8">T7 Paraplegia · Intermittent Catheterisation (every 4h)</text>
  </g>
  <g id="critical-details" aria-label="Blood Group and Alerts">
    <rect x="32" y="176" width="276" height="140" rx="16" fill="#1e293b"/>
    <text x="52" y="210" font-family="sans-serif" font-size="13" font-weight="700" fill="#2dd4bf">BLOOD GROUP &amp; ALLERGIES</text>
    <text x="52" y="242" font-family="sans-serif" font-size="22" font-weight="700" fill="#f8fafc">O+ Positive</text>
    <text x="52" y="274" font-family="sans-serif" font-size="14" fill="#cbd5e1">No known drug allergies</text>
    <text x="52" y="298" font-family="sans-serif" font-size="13" fill="#94a3b8">Wayanad, Kerala (IST)</text>
  </g>
  <g id="care-instructions" aria-label="Care Notes">
    <rect x="332" y="176" width="276" height="140" rx="16" fill="#1e293b"/>
    <text x="352" y="210" font-family="sans-serif" font-size="13" font-weight="700" fill="#f59e0b">CARE NOTES</text>
    <text x="352" y="242" font-family="sans-serif" font-size="15" font-weight="600" fill="#f8fafc">12Fr Hydrophilic Catheter</text>
    <text x="352" y="272" font-family="sans-serif" font-size="14" fill="#cbd5e1">Check autonomic signs if BP spikes</text>
    <text x="352" y="298" font-family="sans-serif" font-size="13" fill="#94a3b8">Personal diary card — not advice</text>
  </g>
</svg>`,
  },
  {
    id: 'daily-schedule',
    title: 'Daily Routine Poster',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <g id="canvas-backdrop" aria-label="Poster Backdrop">
    <rect x="0" y="0" width="640" height="360" rx="20" fill="#111827"/>
    <circle cx="560" cy="70" r="90" fill="#1e293b"/>
  </g>
  <g id="title-block" aria-label="Schedule Title">
    <text x="36" y="56" font-family="sans-serif" font-size="26" font-weight="700" fill="#f9fafb">Daily 4-Hour Care Schedule</text>
    <text x="36" y="84" font-family="sans-serif" font-size="14" fill="#9ca3af">Hydration Goal: 2,000 ml · 5 Scheduled Catheterisations</text>
  </g>
  <g id="morning-slots" aria-label="Morning Slots">
    <rect x="36" y="116" width="176" height="96" rx="14" fill="#1f2937" stroke="#38bdf8" stroke-width="2"/>
    <text x="54" y="148" font-family="sans-serif" font-size="13" font-weight="700" fill="#38bdf8">07:00 AM</text>
    <text x="54" y="176" font-family="sans-serif" font-size="15" font-weight="600" fill="#f9fafb">First Routine</text>
    <text x="54" y="196" font-family="sans-serif" font-size="12" fill="#9ca3af">Water 300 ml + Meds</text>
  </g>
  <g id="midday-slots" aria-label="Midday Slots">
    <rect x="232" y="116" width="176" height="96" rx="14" fill="#1f2937" stroke="#2dd4bf" stroke-width="2"/>
    <text x="250" y="148" font-family="sans-serif" font-size="13" font-weight="700" fill="#2dd4bf">11:00 AM &amp; 3:00 PM</text>
    <text x="250" y="176" font-family="sans-serif" font-size="15" font-weight="600" fill="#f9fafb">Daytime Checks</text>
    <text x="250" y="196" font-family="sans-serif" font-size="12" fill="#9ca3af">Target under 400 ml</text>
  </g>
  <g id="evening-slots" aria-label="Evening Slots">
    <rect x="428" y="116" width="176" height="96" rx="14" fill="#1f2937" stroke="#a78bfa" stroke-width="2"/>
    <text x="446" y="148" font-family="sans-serif" font-size="13" font-weight="700" fill="#a78bfa">7:00 PM &amp; 11:00 PM</text>
    <text x="446" y="176" font-family="sans-serif" font-size="15" font-weight="600" fill="#f9fafb">Evening Wind-Down</text>
    <text x="446" y="196" font-family="sans-serif" font-size="12" fill="#9ca3af">Before sleep check</text>
  </g>
  <g id="footer-bar" aria-label="Footer Strip">
    <rect x="36" y="242" width="568" height="82" rx="14" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
    <text x="58" y="278" font-family="sans-serif" font-size="15" font-weight="600" fill="#e2e8f0">Remember: Record delays, urine appearance, and fluid totals honestly.</text>
    <text x="58" y="302" font-family="sans-serif" font-size="12" fill="#94a3b8">LifeOS Personal Health Diary · Exportable SVG</text>
  </g>
</svg>`,
  },
];
