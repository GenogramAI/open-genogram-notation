/**
 * Person badges and marks drawn by the GenogramAI editor canvas (components/GenogramCanvas.tsx),
 * which are not in a shared app library and so cannot be vendored as code: religion and
 * education badges, the social-class dollar scale, the immigration squiggle and the classic
 * recovery line. Data the canvas keeps as literals (heritage tiles, education badge colours, the
 * lucide icon geometry) IS vendored, into ./app/canvasMarks.ts by scripts/genogram-symbols/vendor-app.ts.
 *
 * Shared by the dataset generator (scripts/genogram-symbols/build.ts) and the reference renderer
 * (render.ts), so the published SVGs and rendered charts both match the editor (OGN 1.0.2).
 * Coordinates are in person units: a person symbol is 40 wide (half-size 20), centred on (0,0).
 * Icons are self-contained vectors: no icon fonts and no Unicode symbol glyphs.
 */
import { EDUCATION_BADGES, LUCIDE } from './app/canvasMarks.js';
import { recoveryLineWidth } from './app/medicalShading.js';

const INK = '#0f172a';
const FONT = 'Inter, Helvetica, Arial, sans-serif';

/** Corner badge offset (GenogramCanvas badgeTransform): 24 units from the centre on each axis. */
export const BADGE_OFFSET = 24;
/** Religion badges: indigo glyph in a pale ring (renderReligionIcon). */
export const RELIGION_INK = '#6366f1';

const lucide = (name: string, size = 10) =>
  `<g transform="scale(${size / 24})" fill="none" stroke="${RELIGION_INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LUCIDE[name]}</g>`;
/** Canvas StarOfDavidIcon (size 10): two interlaced triangles. */
const starOfDavid = (size = 10) => {
  const c = size / 2, w = c * 0.9, r = (n: number) => +n.toFixed(3);
  return `<g transform="translate(${c},${c})" stroke="${RELIGION_INK}" fill="none" stroke-width="${r(size / 9)}" stroke-linejoin="round">` +
    `<polygon points="0,${-c} ${r(w)},${r(c * 0.55)} ${r(-w)},${r(c * 0.55)}"/><polygon points="0,${c} ${r(-w)},${r(-c * 0.55)} ${r(w)},${r(-c * 0.55)}"/></g>`;
};
/** Canvas DharmaWheelIcon (size 10): rim, hub and four spokes. */
const dharmaWheel = (size = 10) => {
  const c = size / 2, rr = c * 0.9, hub = c * 0.3, d = rr * 0.7071, r = (n: number) => +n.toFixed(3);
  return `<g transform="translate(${c},${c})" stroke="${RELIGION_INK}" fill="none" stroke-width="${r(size / 11)}">` +
    `<circle r="${r(rr)}"/><circle r="${r(hub)}"/><line x1="0" y1="${r(-rr)}" x2="0" y2="${r(rr)}"/><line x1="${r(-rr)}" y1="0" x2="${r(rr)}" y2="0"/>` +
    `<line x1="${r(-d)}" y1="${r(-d)}" x2="${r(d)}" y2="${r(d)}"/><line x1="${r(-d)}" y1="${r(d)}" x2="${r(d)}" y2="${r(-d)}"/></g>`;
};
/** Canvas OrthodoxCrossIcon (size 10): upright, short top bar, main bar, slanted foot bar. */
const orthodoxCross = (size = 10) => {
  const u = size / 10, r = (n: number) => +(n * u).toFixed(3);
  return `<g stroke="${RELIGION_INK}" stroke-width="${r(1.1)}" stroke-linecap="round">` +
    `<line x1="${r(5)}" y1="${r(0.5)}" x2="${r(5)}" y2="${r(9.5)}"/><line x1="${r(3.4)}" y1="${r(2)}" x2="${r(6.6)}" y2="${r(2)}"/>` +
    `<line x1="${r(1.8)}" y1="${r(4)}" x2="${r(8.2)}" y2="${r(4)}"/><line x1="${r(3.2)}" y1="${r(7.8)}" x2="${r(6.8)}" y2="${r(6.6)}"/></g>`;
};
/** Canvas letter glyphs: bold indigo text, also stroked in indigo by the badge group (so slightly heavier). */
const letters = (t: string) =>
  `<text x="5" y="8.6" text-anchor="middle" font-size="10" font-weight="bold" font-family="${FONT}" fill="${RELIGION_INK}" stroke="${RELIGION_INK}" stroke-width="1">${t}</text>`;
/**
 * The canvas draws Hindu and Sikh as 12px text (U+0950 Om, U+262C Khanda), which depends on the
 * viewer's fonts. These are the same characters as vector outlines, centred on the badge:
 * Om from Mukta Bold, Khanda from Mukta Mahee Bold (Ek Type, SIL Open Font License 1.1).
 */
const OM = 'M2.02 2.86Q2.64 2.86 3.05 2.41Q3.47 1.96 3.47 1.15Q3.47 0.43 3.22 0.07Q2.98 -0.29 2.52 -0.29Q2.24 -0.29 2.06 -0.1Q1.87 0.1 1.72 0.38Q1.57 0.66 1.44 1Q1.31 1.33 1.14 1.61Q0.97 1.9 0.74 2.09Q0.52 2.28 0.17 2.28Q0 2.28 -0.08 2.25Q-0.17 2.22 -0.23 2.17L-0.25 2.2Q-0.23 2.29 -0.22 2.39Q-0.2 2.48 -0.2 2.56Q-0.2 3.01 -0.38 3.4Q-0.56 3.79 -0.9 4.08Q-1.24 4.37 -1.72 4.54Q-2.21 4.7 -2.81 4.7Q-3.44 4.7 -4 4.49Q-4.55 4.28 -4.97 3.94L-4.28 3.02Q-3.97 3.29 -3.62 3.41Q-3.28 3.54 -2.92 3.54Q-2.4 3.54 -2.06 3.27Q-1.73 3 -1.73 2.5Q-1.73 2.02 -2.06 1.68Q-2.4 1.34 -3.12 1.34H-3.84V0.2H-3.25Q-2.6 0.2 -2.28 -0.05Q-1.96 -0.31 -1.96 -0.76Q-1.96 -1.15 -2.22 -1.39Q-2.48 -1.62 -2.99 -1.62Q-3.23 -1.62 -3.5 -1.55Q-3.78 -1.48 -4.06 -1.31L-4.62 -2.28Q-4.32 -2.51 -3.82 -2.65Q-3.32 -2.78 -2.83 -2.78Q-2.33 -2.78 -1.9 -2.66Q-1.46 -2.53 -1.14 -2.29Q-0.82 -2.04 -0.64 -1.67Q-0.46 -1.3 -0.46 -0.82Q-0.46 -0.28 -0.77 0.13Q-1.08 0.54 -1.49 0.7Q-1.33 0.76 -1.16 0.85Q-1 0.94 -0.85 1.07Q-0.72 1.13 -0.5 1.13Q-0.25 1.13 -0.08 0.94Q0.08 0.74 0.23 0.46Q0.37 0.17 0.54 -0.16Q0.71 -0.49 0.95 -0.78Q1.2 -1.07 1.58 -1.26Q1.96 -1.45 2.52 -1.45Q3.17 -1.45 3.63 -1.24Q4.09 -1.02 4.39 -0.66Q4.68 -0.3 4.82 0.17Q4.97 0.64 4.97 1.14Q4.97 1.78 4.75 2.31Q4.54 2.84 4.15 3.23Q3.76 3.61 3.23 3.82Q2.7 4.03 2.09 4.03Q1.72 4.03 1.4 3.95Q1.09 3.88 0.98 3.83L1.33 2.75Q1.43 2.78 1.6 2.82Q1.78 2.86 2.02 2.86ZM0.61 -4.08Q0.61 -4.32 0.77 -4.51Q0.92 -4.7 1.2 -4.7Q1.48 -4.7 1.63 -4.51Q1.78 -4.32 1.78 -4.08Q1.78 -3.83 1.63 -3.64Q1.48 -3.44 1.2 -3.44Q0.92 -3.44 0.77 -3.64Q0.61 -3.83 0.61 -4.08ZM3.31 -4.04Q3.31 -3.52 3.14 -3.14Q2.98 -2.76 2.69 -2.51Q2.4 -2.27 2.02 -2.15Q1.64 -2.03 1.22 -2.03Q0.78 -2.03 0.39 -2.15Q0 -2.28 -0.29 -2.53Q-0.59 -2.78 -0.76 -3.16Q-0.92 -3.54 -0.92 -4.04H0.1Q0.14 -3.44 0.43 -3.19Q0.72 -2.93 1.2 -2.93Q1.67 -2.93 1.96 -3.2Q2.26 -3.47 2.29 -4.04Z';
const KHANDA = 'M-1.25 3.86Q-1.43 3.86 -1.55 3.74Q-1.66 3.62 -1.66 3.46Q-1.66 3.32 -1.58 3.22Q-1.49 3.11 -1.36 3.04Q-1.16 2.95 -0.94 2.84Q-0.71 2.73 -0.46 2.62Q-0.73 2.48 -1.01 2.32Q-1.3 2.17 -1.54 2.02L-2.13 2.79Q-2.51 2.26 -2.89 1.69Q-3.27 1.12 -3.52 0.52Q-3.76 -0.09 -3.76 -0.73Q-3.76 -1.4 -3.42 -1.98Q-3.08 -2.56 -2.38 -3.01Q-2.63 -2.67 -2.81 -2.31Q-2.98 -1.95 -2.98 -1.28Q-2.98 -0.65 -2.73 -0.07Q-2.48 0.52 -1.88 1.09Q-1.29 1.66 -0.25 2.23L-0.23 1.61Q-0.4 1.52 -0.56 1.42Q-0.73 1.31 -0.85 1.23Q-0.77 1.05 -0.7 0.83Q-1.33 0.64 -1.79 0.13Q-2.25 -0.39 -2.25 -1.23Q-2.25 -1.99 -1.81 -2.48Q-1.37 -2.97 -0.76 -3.16Q-0.83 -3.38 -0.92 -3.53Q-0.61 -3.69 -0.37 -3.95Q-0.13 -4.21 0.02 -4.41Q0.16 -4.21 0.41 -3.95Q0.65 -3.69 0.95 -3.53Q0.87 -3.38 0.8 -3.16Q1.41 -2.95 1.83 -2.44Q2.25 -1.94 2.25 -1.23Q2.25 -0.41 1.8 0.1Q1.35 0.62 0.74 0.81Q0.81 1.04 0.88 1.23Q0.75 1.33 0.57 1.43Q0.39 1.54 0.21 1.64L0.22 2.24Q1.28 1.67 1.88 1.1Q2.48 0.53 2.73 -0.06Q2.98 -0.65 2.98 -1.28Q2.98 -1.95 2.81 -2.31Q2.63 -2.67 2.38 -3.01Q3.09 -2.56 3.43 -1.98Q3.76 -1.4 3.76 -0.73Q3.76 -0.09 3.52 0.52Q3.27 1.12 2.89 1.69Q2.51 2.26 2.13 2.79L1.54 2.02Q1.3 2.17 1.01 2.33Q0.71 2.49 0.45 2.62Q0.7 2.73 0.92 2.84Q1.15 2.95 1.34 3.04Q1.47 3.11 1.55 3.22Q1.64 3.32 1.64 3.46Q1.64 3.62 1.52 3.74Q1.41 3.86 1.23 3.86Q1.05 3.86 0.94 3.75Q0.82 3.64 0.82 3.49Q0.82 3.43 0.85 3.37Q0.88 3.31 0.89 3.29Q0.76 3.22 0.59 3.13Q0.41 3.04 0.22 2.96L0.23 3.56Q0.44 3.7 0.44 3.95Q0.44 4.15 0.31 4.28Q0.17 4.41 -0.01 4.41Q-0.2 4.41 -0.33 4.28Q-0.46 4.15 -0.46 3.95Q-0.46 3.7 -0.26 3.57L-0.25 2.96Q-0.44 3.04 -0.61 3.13Q-0.79 3.22 -0.92 3.29Q-0.89 3.31 -0.87 3.37Q-0.85 3.43 -0.85 3.49Q-0.85 3.64 -0.96 3.75Q-1.07 3.86 -1.25 3.86ZM-1.48 -1.23Q-1.48 -0.69 -1.22 -0.32Q-0.97 0.04 -0.55 0.19Q-0.49 -0.14 -0.45 -0.5Q-0.41 -0.86 -0.41 -1.24Q-0.41 -1.53 -0.46 -1.87Q-0.51 -2.21 -0.58 -2.54Q-0.98 -2.39 -1.23 -2.06Q-1.48 -1.72 -1.48 -1.23ZM0.45 -1.24Q0.45 -0.86 0.49 -0.5Q0.52 -0.14 0.58 0.19Q1 0.05 1.25 -0.31Q1.49 -0.67 1.49 -1.23Q1.49 -1.7 1.25 -2.03Q1 -2.37 0.62 -2.53Q0.53 -2.2 0.49 -1.87Q0.45 -1.53 0.45 -1.24Z';
const outlineGlyph = (d: string) => `<path transform="translate(5,5)" d="${d}" fill="${RELIGION_INK}" stroke="${RELIGION_INK}" stroke-width="1" stroke-linejoin="round"/>`;

/** Religion glyphs in the canvas's 10x10 icon box (top-left at 0,0), as renderReligionIcon draws them. */
const RELIGION_GLYPH: Record<string, string> = {
  'religion-christianity': lucide('Cross'),
  'religion-catholic': lucide('Cross') + `<circle cx="5" cy="2" r="2" fill="none" stroke="${RELIGION_INK}" stroke-width="1"/>`,
  'religion-orthodox': orthodoxCross(),
  'religion-mormon': letters('M'),
  'religion-jehovah-witness': letters('JW'),
  'religion-judaism': starOfDavid(),
  'religion-islam': lucide('MoonStar'),
  'religion-buddhism': dharmaWheel(),
  'religion-hinduism': outlineGlyph(OM),
  'religion-sikhism': outlineGlyph(KHANDA),
  'religion-spiritual': lucide('Sparkles'),
  'religion-other': lucide('HelpCircle'),
};
export const RELIGION_IDS = [...Object.keys(RELIGION_GLYPH), 'religion-none'];
/** Short text used in the dataset's drawing description for each religion badge. */
export const RELIGION_GLYPH_TEXT: Record<string, string> = {
  'religion-christianity': 'a rounded equal-armed cross', 'religion-catholic': 'a rounded cross with a small ring at its top',
  'religion-orthodox': 'a three-bar Orthodox cross', 'religion-mormon': 'the letter M', 'religion-jehovah-witness': 'the letters JW',
  'religion-judaism': 'a Star of David', 'religion-islam': 'a crescent moon and a small star', 'religion-buddhism': 'a Dharma wheel',
  'religion-hinduism': 'the Om sign', 'religion-sikhism': 'the Khanda', 'religion-spiritual': 'sparkles (a four-point star with two small crosses)',
  'religion-other': 'a question mark in a circle',
};

/**
 * Religion badge centred on (0,0), for one or more faiths (main faith first). Practicing: a white
 * circle (r 9) with a pale #e2e8f0 ring. Non-practicing: the ring is dashed grey (#94a3b8, 2.5 2)
 * and the glyph faded to 65%. Several faiths: one pill that grows to the left, 17 units per faith.
 * "religion-none" draws nothing, as in the editor. Unknown ids are skipped.
 */
export function religionBadge(ids: string | string[], practicing = true): string {
  const held = (Array.isArray(ids) ? ids : [ids]).filter((id, i, a) => RELIGION_GLYPH[id] && a.indexOf(id) === i);
  if (!held.length) return '';
  const lapsed = !practicing;
  const ring = `fill="#fff" stroke="${lapsed ? '#94a3b8' : '#e2e8f0'}" stroke-width="1"${lapsed ? ' stroke-dasharray="2.5 2"' : ''}`;
  const step = 17, extra = (held.length - 1) * step;
  const shape = held.length > 1
    ? `<rect x="${-9 - extra}" y="-9" width="${18 + extra}" height="18" rx="9" ${ring}/>`
    : `<circle r="9" ${ring}/>`;
  const glyphs = held.map((r, i) => `<g transform="translate(${-5 - (held.length - 1 - i) * step},-5)"${lapsed ? ' opacity="0.65"' : ''}>${RELIGION_GLYPH[r]}</g>`).join('');
  return shape + glyphs;
}
/** The non-practicing modifier on its own, as the editor's key draws it: a dashed grey ring. */
export const nonPracticingBadge = () => `<circle r="7" fill="none" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="2.5 2"/>`;

/** Education badges (EDUCATION_BADGE_MAP), keyed by dataset id. */
export const EDUCATION: Record<string, { code: string; color: string; label: string }> = Object.fromEntries(
  Object.entries(EDUCATION_BADGES).map(([k, v]) => [`education-${k.toLowerCase().replace(/_/g, '-')}`, { code: v.badge, color: v.color, label: v.label }]));
/** An education badge centred on (0,0): a white circle (r 9) ringed in the level's colour with its code. */
export function educationBadge(id: string): string {
  const e = EDUCATION[id];
  if (!e) return '';
  const circle = `<circle r="9" fill="#fff" stroke="${e.color}" stroke-width="1.5"/>`;
  if (id === 'education-no-formal') return circle + `<text x="0" y="4" text-anchor="middle" font-size="10" font-weight="bold" font-family="${FONT}" fill="${e.color}">${e.code}</text>`;
  return circle + `<text x="0" y="3.5" text-anchor="middle" font-size="${e.code.length > 2 ? 6 : 7}" font-weight="bold" font-family="${FONT}" fill="${e.color}">${e.code}</text>`;
}

/** Social class: a five-slot $ scale, N filled green (#059669) and the rest grey, white halo; centred on x=0, baseline y=4. */
export const SOCIAL_LEVEL: Record<string, number> = {
  'social-class-poverty': 1, 'social-class-working': 2, 'social-class-middle': 3, 'social-class-upper-middle': 4, 'social-class-upper': 5,
};
export function socialScale(id: string, fontSize = 10): string {
  const n = SOCIAL_LEVEL[id] ?? 1;
  return `<text x="0" y="4" text-anchor="middle" font-size="${fontSize}" font-weight="bold" font-family="sans-serif" letter-spacing="-0.5" stroke="#fff" stroke-width="3" paint-order="stroke">` +
    [0, 1, 2, 3, 4].map(i => `<tspan fill="${i < n ? '#059669' : '#d1d5db'}">$</tspan>`).join('') + '</text>';
}

/** One immigration squiggle (~) centred on (0,0), crossing a vertical line; white casing keeps it clear of the line. */
export function squiggle(scale = 1): string {
  const d = 'M-6,1.6 C-4.2,-3.2 -1.4,-3.2 0,0 S4.2,3.2 6,-1.6';
  const t = scale === 1 ? '' : ` transform="scale(${scale})"`;
  return `<g${t}><path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>`;
}

/** Classic shading, recovery/remission line as the canvas draws it: a plain line in the condition colour,
 *  recoveryLineWidth(h) wide, from the centre past the top edge ('up') or the right edge ('right'); the symbol's clip trims it. */
export function recoveryLineSvg(axis: 'up' | 'right', color: string, h: number): string {
  const reach = h * 1.6;
  return `<line x1="0" y1="0" x2="${axis === 'right' ? reach : 0}" y2="${axis === 'up' ? -reach : 0}" stroke="${color}" stroke-width="${recoveryLineWidth(h)}"/>`;
}
