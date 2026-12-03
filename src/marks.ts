/**
 * Open Genogram Notation marks that the standard draws itself (not vendored from the app):
 * religion and education badges, the immigration squiggle and the medical recovery and
 * suspected treatments. Shared by the dataset generator (scripts/genogram-symbols/build.ts)
 * and the reference renderer (render.ts), so the published SVGs and rendered charts agree.
 *
 * Rules these follow (OGN 1.0.1):
 *  - Pure vector or short Latin letters only. No Unicode symbol glyphs, which render as
 *    emoji or missing-glyph boxes depending on the font.
 *  - Every mark is distinct in shape or text, never by colour alone (rule A1), and stays
 *    readable in greyscale at 48px.
 * Coordinates are in person units: a person symbol is 40 wide (half-size 20).
 */
const INK = '#0f172a';
const FONT = 'Arial, Helvetica, sans-serif';

const letters = (t: string, color: string, size: number) =>
  `<text x="0" y="${(size * 0.36).toFixed(2)}" text-anchor="middle" font-size="${size}" font-weight="700" font-family="${FONT}" fill="${color}">${t}</text>`;

/** Religion badge glyphs, drawn inside a ring of radius RELIGION_R centred on (0,0). */
const RELIGION_GLYPH: Record<string, string> = {
  // Latin cross.
  'religion-christianity': `<path d="M0,-7 V7 M-4.6,-2.6 H4.6" fill="none" stroke="${INK}" stroke-width="2.2"/>`,
  // Lettered: a separate cross would be ambiguous with Christian.
  'religion-catholic': letters('CA', INK, 9),
  // Orthodox (three-bar) cross: short top bar, main bar, slanted foot bar.
  'religion-orthodox': `<path d="M0,-7.5 V7.5 M-2.4,-4.8 H2.4 M-4.6,-1.6 H4.6 M-3.2,5.4 L3.2,2.6" fill="none" stroke="${INK}" stroke-width="1.7"/>`,
  'religion-mormon': letters('M', INK, 11),
  'religion-jehovah-witness': letters('JW', INK, 9),
  // Star of David: two interlaced triangles.
  'religion-judaism': `<path d="M0,-7 L6.06,3.5 H-6.06 Z M0,7 L6.06,-3.5 H-6.06 Z" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
  // Crescent and star.
  'religion-islam': `<path d="M2.6,-5.2 A6.3,6.3 0 1 0 2.6,5.2 A5,5 0 1 1 2.6,-5.2 Z" fill="${INK}"/><path d="M5,-2.3 L5.6,-0.6 L7.4,-0.6 L5.9,0.4 L6.5,2.1 L5,1.1 L3.5,2.1 L4.1,0.4 L2.6,-0.6 L4.4,-0.6 Z" fill="${INK}"/>`,
  // Dharma wheel: rim, hub and eight spokes.
  'religion-buddhism': `<circle r="6" fill="none" stroke="${INK}" stroke-width="1.5"/><circle r="1.7" fill="${INK}"/><path d="M0,-6 V6 M-6,0 H6 M-4.24,-4.24 L4.24,4.24 M-4.24,4.24 L4.24,-4.24" stroke="${INK}" stroke-width="1"/>`,
  // Lettered: the Om and Khanda are too detailed to stay legible at badge size.
  'religion-hinduism': letters('HI', INK, 9),
  'religion-sikhism': letters('SK', INK, 9),
  // Four-point star.
  'religion-spiritual': `<path d="M0,-7.5 Q1.1,-1.1 7.5,0 Q1.1,1.1 0,7.5 Q-1.1,1.1 -7.5,0 Q-1.1,-1.1 0,-7.5 Z" fill="${INK}"/>`,
  // Empty set: no religion.
  'religion-none': `<circle r="4.8" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M-6,6 L6,-6" stroke="${INK}" stroke-width="1.6"/>`,
  'religion-other': letters('?', INK, 12),
};
export const RELIGION_R = 11;
export const RELIGION_IDS = Object.keys(RELIGION_GLYPH);
/** Short text used in the dataset's drawing description for each religion badge. */
export const RELIGION_GLYPH_TEXT: Record<string, string> = {
  'religion-christianity': 'a Latin cross', 'religion-catholic': 'the letters CA', 'religion-orthodox': 'a three-bar Orthodox cross',
  'religion-mormon': 'the letter M', 'religion-jehovah-witness': 'the letters JW', 'religion-judaism': 'a Star of David',
  'religion-islam': 'a crescent and star', 'religion-buddhism': 'a Dharma wheel', 'religion-hinduism': 'the letters HI',
  'religion-sikhism': 'the letters SK', 'religion-spiritual': 'a four-point star', 'religion-none': 'an empty-set sign (a slashed circle)',
  'religion-other': 'a question mark',
};

/** Ring of a religion badge. Non-practicing = dashed grey ring (rule: the faith stays, the ring changes). */
const religionRing = (practicing: boolean) => practicing
  ? `<circle r="${RELIGION_R}" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`
  : `<circle r="${RELIGION_R}" fill="#fff" stroke="#64748b" stroke-width="1.6" stroke-dasharray="3 2.2"/>`;

/** A religion badge centred on (0,0). Unknown ids fall back to the "other" mark. */
export function religionBadge(id: string, practicing = true): string {
  return religionRing(practicing) + (RELIGION_GLYPH[id] ?? RELIGION_GLYPH['religion-other']);
}
/** The non-practicing modifier on its own: a dashed ring around an empty (placeholder) badge. */
export const nonPracticingBadge = () => religionRing(false) + `<circle r="5.5" fill="#e2e8f0"/>`;

/** Education badges: a pill with a short international code. Colour is a second cue only. */
export const EDUCATION: Record<string, { code: string; color: string }> = {
  'education-no-formal': { code: '', color: '#64748b' },
  'education-primary': { code: 'PRI', color: '#c2410c' },
  'education-secondary': { code: 'HS', color: '#1d4ed8' },
  'education-trade-vocational': { code: 'VOC', color: '#b45309' },
  'education-some-college': { code: 'SC', color: '#0e7490' },
  'education-associate': { code: 'AA', color: '#047857' },
  'education-bachelor': { code: 'BA', color: '#4338ca' },
  'education-master': { code: 'MA', color: '#6d28d9' },
  'education-doctorate': { code: 'PhD', color: '#7e22ce' },
  'education-professional': { code: 'PRO', color: '#be123c' },
};
export const EDUCATION_H = 15;
/** An education badge centred on (0,0). */
export function educationBadge(id: string): string {
  const e = EDUCATION[id];
  if (!e) return '';
  const w = e.code.length >= 3 ? 30 : 23;
  const pill = `<rect x="${-w / 2}" y="${-EDUCATION_H / 2}" width="${w}" height="${EDUCATION_H}" rx="${EDUCATION_H / 2}" fill="#fff" stroke="${e.color}" stroke-width="1.6"/>`;
  const body = e.code ? letters(e.code, e.color, e.code.length >= 3 ? 9 : 9.5) : `<path d="M-5,0 H5" stroke="${e.color}" stroke-width="2.2" stroke-linecap="round"/>`;
  return pill + body;
}

/** One immigration squiggle (~) centred on (0,0), crossing a vertical line; white casing keeps it clear of the line. */
export function squiggle(scale = 1): string {
  const d = 'M-6,1.6 C-4.2,-3.2 -1.4,-3.2 0,0 S4.2,3.2 6,-1.6';
  const t = scale === 1 ? '' : ` transform="scale(${scale})"`;
  return `<g${t}><path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>`;
}

/** Classic shading, recovery/remission line: a bold bar in the condition colour with an ink casing,
 *  from the centre to the top edge ('up', illness in remission) or the right edge ('right', substance recovery). */
export const recoveryWidth = (h: number) => Math.max(3, Math.round(h * 0.2 * 10) / 10);
export function recoveryLineSvg(axis: 'up' | 'right', color: string, h: number): string {
  const w = recoveryWidth(h);
  const x2 = axis === 'right' ? 2 * h : 0, y2 = axis === 'up' ? -2 * h : 0;
  const seg = (stroke: string, sw: number) => `<line x1="0" y1="0" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"/>`;
  return seg(INK, w + 2) + seg(color, w);
}
/** Classic suspected: diagonal stripes in the condition colour (wider than 1.0 so they survive greyscale and small sizes). */
export const SUSPECTED_STRIPE = { size: 5, width: 2.4 };

/** Quadrant style, suspected: the faded quadrant gets a dashed ink outline so it is not a colour-only (lightness-only) cue. */
export const quadrantSuspectedOutline = (x: number, y: number, s: number) =>
  `<rect x="${x + 1.5}" y="${y + 1.5}" width="${s - 3}" height="${s - 3}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="2.6 2"/>`;
