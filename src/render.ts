/**
 * Reference renderer: Genogram JSON -> standalone SVG in Open Genogram Notation.
 *
 * Line styles, marks, arrowheads, medical shading and symbol glyphs come from the GenogramAI
 * editor's own drawing code (./app, vendored by scripts/genogram-symbols/vendor-app.ts), and
 * badges and fills from the symbol dataset, so a rendered chart matches the editor and the
 * /notation key. Layout: ./layout.ts. Pure and deterministic.
 */
import {
  SYMBOL_BY_ID, NOTATION_VERSION, dateNum, yearOf, personLabel,
  type GenogramDoc, type GPerson,
} from './format.js';
import { layoutGenogram, H, type Layout, type Family } from './layout.js';
import { symbolsUsedBy } from './validate.js';
import * as LS from './app/lineStyles.js';
import { classicMarks, wedgePath, recoveryLineWidth, stripePatternSvg, isSubstanceCategory } from './app/medicalShading.js';
import { archPath, diamondPath, petDash, deceasedMarks, ORIENTATION_TRIANGLE } from './app/symbolGlyphs.js';

const INK = '#0f172a';
const TEXT = '#1e293b';
const MUTED = '#64748b';
const FONT = 'Inter, Helvetica, Arial, sans-serif';
const LOSSES = new Set(['status-pregnancy', 'status-miscarriage', 'status-abortion', 'status-stillbirth']);

export interface RenderOptions {
  /** Draw the key (default: doc.legend.show, else true). */
  legend?: boolean;
  /** Footer credit line (default true). */
  credit?: boolean;
}
export interface RenderResult { svg: string; width: number; height: number; people: number; symbolsUsed: string[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f2 = (n: number) => String(Math.round(n * 100) / 100);
const appValue = (id: string) => (SYMBOL_BY_ID.get(id)?.appValue ?? '').split(/[.\s]/)[1] ?? '';

/** App style key for a partner line id (handles ended and reconciled pseudo-types). */
function coupleKey(id: string): string {
  const av = SYMBOL_BY_ID.get(id)?.appValue ?? '';
  if (id === 'relationship-reconciled') return LS.RECONCILED_KEY;
  if (av.includes('+ ended')) return LS.endedStyleKey(av.split(' ')[0].split('.')[1]);
  return appValue(id) || 'MARRIAGE';
}
const emoKey = (id: string) => (id === 'emotional-connected' ? 'NONE' : appValue(id));
const childKey = (id: string) => appValue(id) || 'BIOLOGICAL';

type Shape = 'square' | 'circle' | 'diamond' | 'arch' | 'pet';
const shapeOf = (symbol: string): Shape =>
  symbol === 'person-male' || symbol === 'person-trans-male' ? 'square'
    : symbol === 'person-female' || symbol === 'person-trans-female' || symbol === 'person-intersex' ? 'circle'
      : symbol === 'person-nonbinary' ? 'arch' : symbol === 'person-pet' ? 'pet' : 'diamond';
const DIAMOND_H = H * 13 / 18 * Math.SQRT2 / Math.SQRT2; // unknown/other: a square of half-side 14.4 turned 45 degrees
const PET_H = H * 15.5 / 18;
function shapePath(shape: Shape, h = H): string {
  switch (shape) {
    case 'square': return `M ${-h} ${-h} H ${h} V ${h} H ${-h} Z`;
    case 'circle': return `M ${-h} 0 A ${h} ${h} 0 1 1 ${h} 0 A ${h} ${h} 0 1 1 ${-h} 0 Z`;
    case 'arch': return archPath(h);
    case 'pet': return diamondPath(PET_H * h / H);
    case 'diamond': return diamondPath(DIAMOND_H * h / H);
  }
}

const primsSvg = (prims: LS.Prim[], tx: number, ty: number, angleDeg = 0) =>
  `<g transform="translate(${f2(tx)},${f2(ty)})${angleDeg ? ` rotate(${f2(angleDeg)})` : ''}">${LS.primsToSvg(prims)}</g>`;

// Emotional lines routed around symbols are drawn as three segments: the mid-line glyph goes on
// the middle one and the arrowhead on the last, so derived style keys drop the rest.
const EMO = LS.EMOTIONAL_LINE_STYLES as unknown as Record<string, LS.EmotionalLineStyle>;
function emoVariant(key: string, keepMid: boolean, keepArrow: boolean): string {
  const k = `${key}__${keepMid ? 'm' : ''}${keepArrow ? 'a' : ''}`;
  if (!EMO[k]) { const s = LS.getEmotionalLineStyle(key); EMO[k] = { ...s, mid: keepMid ? s.mid : undefined, arrow: keepArrow ? s.arrow : undefined }; }
  return k;
}

function dateLine(p: GPerson, asOf?: string): string {
  const q = (e?: { qualifier?: string }) => (e?.qualifier === 'about' || e?.qualifier === 'estimated' ? 'c. ' : e?.qualifier === 'before' ? 'bef. ' : e?.qualifier === 'after' ? 'aft. ' : '');
  const b = yearOf(p.birth?.date), d = yearOf(p.death?.date);
  if (b && d) return `${q(p.birth)}${b}–${q(p.death)}${d}`;
  if (b) return `b. ${q(p.birth)}${b}`;
  if (d) return `d. ${q(p.death)}${d}`;
  void asOf;
  return '';
}
function ageOf(p: GPerson, asOf?: string): number | undefined {
  if (p.death?.age !== undefined) return p.death.age;
  const b = dateNum(p.birth?.date), d = dateNum(p.death?.date);
  if (b !== undefined && d !== undefined) return Math.floor(d - b);
  if (p.status === 'status-deceased' && d === undefined) return p.death?.age;
  if (b !== undefined && asOf && p.status !== 'status-deceased') return Math.max(0, Math.floor((dateNum(asOf) ?? b) - b));
  return p.age;
}
function wrap(text: string, max = 17, lines = 2): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/.{0,2}$/, '') + '…'; }
  return out.map(l => (l.length > max + 3 ? l.slice(0, max + 2) + '…' : l));
}

const LOSS_SET = new Set(['status-pregnancy', 'status-miscarriage', 'status-abortion', 'status-stillbirth']);
const extraText = (p: GPerson) => [...(p.conditions ?? []).map(c => c.label ? `${c.label}${c.status === 'recovery' ? ' (recovery)' : c.status === 'suspected' ? '?' : ''}` : ''), ...(p.heritage ?? []).map(h => h.label)].filter(Boolean).join(', ');
/** How far below a person's centre their label block reaches (matches the label code). */
function labelDepth(p: GPerson, doc: GenogramDoc): number {
  if (LOSS_SET.has(p.status ?? '')) return 32;
  let ly = H + 15 + (wrap(personLabel(p)).length - 1) * 13;
  if (dateLine(p, doc.asOf)) ly += 12;
  const ex = extraText(p);
  if (ex) ly += wrap(ex, 22, 2).length * 11;
  if (p.socialClass) ly += 12;
  return ly + 2;
}

/** Closed polygon with rounded corners (orthogonal outlines). */
function roundedPath(pts: [number, number][], r: number): string {
  const clean = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5; });
  const n = clean.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = clean[i], a = clean[(i + n - 1) % n], b = clean[(i + 1) % n];
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
    const s0 = [p[0] + (a[0] - p[0]) / la * ra, p[1] + (a[1] - p[1]) / la * ra];
    const e0 = [p[0] + (b[0] - p[0]) / lb * rb, p[1] + (b[1] - p[1]) / lb * rb];
    d += `${i ? 'L' : 'M'} ${f2(s0[0])} ${f2(s0[1])} Q ${f2(p[0])} ${f2(p[1])} ${f2(e0[0])} ${f2(e0[1])} `;
  }
  return d + 'Z';
}

/** Badge (religion/education) taken from the dataset's own drawing of that symbol. */
function badgeFromDataset(id: string): string | null {
  const svg = SYMBOL_BY_ID.get(id)?.svg ?? '';
  const m = svg.match(/<g transform="translate\(18,18\)">([\s\S]*?)<\/g><\/svg>$/);
  return m ? m[1] : null;
}
const HERITAGE_TILE = (id: string) => (SYMBOL_BY_ID.get(id)?.svg.match(/<pattern[^>]*>([\s\S]*?)<\/pattern>/)?.[1]) ?? '';

export function renderGenogram(doc: GenogramDoc, opts: RenderOptions = {}): RenderResult {
  const L: Layout = layoutGenogram(doc);
  const people = new Map(doc.people.map(p => [p.id, p]));
  const px = (id: string) => L.x.get(id)! - L.minX + 40;
  // Row pitch (rule L1): each row is as tall as its tallest label block plus room for the
  // sibship line of the row below, so rows are evenly compact instead of a fixed large pitch.
  const TOP = 70 + (doc.title ? 34 : 0);
  const rowY: number[] = [0];
  for (let g = 0; g < L.maxGen; g++) {
    const members = doc.people.filter(p => L.x.has(p.id) && L.gen.get(p.id) === g);
    const lab = Math.max(28, ...members.map(p => labelDepth(p, doc)));
    rowY[g + 1] = rowY[g] + Math.max(128, lab + 16 + H + 34);
  }
  const rowOf = (g: number) => rowY[g] ?? g * 150;
  const py = (id: string) => rowOf(L.gen.get(id)!) + TOP;
  const defs: string[] = [];
  const layers = { groups: [] as string[], triangles: [] as string[], structure: [] as string[], emotional: [] as string[], people: [] as string[], labels: [] as string[] };
  let uid = 0;
  const nid = (p: string) => `g${p}${++uid}`;
  const isLoss = (id: string) => LOSSES.has(people.get(id)?.status ?? '');
  const medicalStyle = doc.medicalStyle ?? 'classic';

  // ------------------------------------------------------------ partners ----
  const rowMembers = (g: number) => [...L.x.keys()].filter(id => L.gen.get(id) === g);
  const between = (a: string, b: string) => {
    const lo = Math.min(px(a), px(b)), hi = Math.max(px(a), px(b));
    return rowMembers(L.gen.get(a)!).filter(id => id !== a && id !== b && px(id) > lo && px(id) < hi).length;
  };
  const dropOf = new Map<string, { x: number; y: number }>(); // family key -> where its child line starts
  for (const p of L.partnerships) {
    if (!L.x.has(p.a) || !L.x.has(p.b)) continue;
    const [l, r] = px(p.a) <= px(p.b) ? [p.a, p.b] : [p.b, p.a];
    const xl = px(l), xr = px(r), y = py(l), yr = py(r);
    const key = coupleKey(p.type);
    const st = LS.getCoupleLineStyle(key);
    const base = st.strands[0];
    const u = p.idx >= 0 ? doc.partnerships?.[p.idx] : undefined;
    const sameRow = L.gen.get(l) === L.gen.get(r);
    const level = sameRow ? between(l, r) : 1;
    let midX: number, lineY: number;
    if (sameRow && level === 0) {
      const len = xr - xl - 2 * H;
      layers.structure.push(primsSvg(LS.coupleSamplePrims(key, { width: len, markScale: 1 }), xl + H, y));
      midX = (xl + xr) / 2; lineY = y;
    } else {
      // Bypass: down from both partners, across below the people in between (rule L3).
      lineY = Math.max(y, yr) + H + 12 + 10 * (level - 1);
      const strand = (x1: number, y1: number, x2: number, y2: number) =>
        `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${base.color}" stroke-width="${base.width}"${base.dash ? ` stroke-dasharray="${base.dash}"` : ''}/>`;
      layers.structure.push(strand(xl, y + H, xl, lineY), strand(xr, yr + H, xr, lineY));
      layers.structure.push(primsSvg(LS.coupleSamplePrims(key, { width: xr - xl, markScale: 1 }), xl, lineY));
      midX = (xl + xr) / 2;
    }
    // Children of this couple drop from the middle of the line nearest the farther partner.
    const fam = L.families.find(f => f.partnership === p.idx);
    if (fam) {
      let dx = midX;
      if (sameRow && level > 0) {
        const inner = rowMembers(L.gen.get(l)!).filter(id => px(id) > xl && px(id) < xr).map(px);
        // farther partner = the one not adjacent to the hub; drop in the last gap before it
        const hubIsLeft = (L.families.filter(f => f.parents.includes(l)).length + (doc.partnerships ?? []).filter(q => q.partners.includes(l)).length) >=
          (L.families.filter(f => f.parents.includes(r)).length + (doc.partnerships ?? []).filter(q => q.partners.includes(r)).length);
        dx = hubIsLeft ? (Math.max(...inner) + xr) / 2 : (xl + Math.min(...inner)) / 2;
      }
      dropOf.set(fam.key, { x: dx, y: lineY });
    }
    // Dates on the line (rule L4).
    const ABBR: Record<string, string> = { married: 'm.', separated: 's.', divorced: 'd.', reconciled: 'rec.', remarried: 'rem.', widowed: 'wid.', affair_start: 'aff.', affair_end: 'aff. end' };
    const parts = (u?.events ?? []).filter(e => e.date).map(e => `${ABBR[e.type] ?? e.type} ${yearOf(e.date)}`);
    const text = [parts.join(', '), u?.label].filter(Boolean).join(' · ');
    if (text) {
      const avail = (sameRow && level === 0 ? xr - xl - 2 * H : xr - xl) - 6;
      const fs = Math.max(8, Math.min(10.5, avail / (text.length * 0.56)));
      layers.labels.push(`<text x="${f2(midX)}" y="${f2(lineY - 9)}" text-anchor="middle" font-size="${f2(fs)}" fill="${MUTED}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(text)}</text>`);
    }
  }

  // -------------------------------------------------------------- children ----
  const childStyleOf = (f: Family, child: string) => f.allChildren.find(c => c.id === child)?.type ?? 'child-biological';
  for (const f of L.families) {
    const kids = f.allChildren.map(c => c.id).filter((id, i, a) => a.indexOf(id) === i && L.x.has(id));
    if (!kids.length || !f.parents.every(p => L.x.has(p))) continue;
    const parentY = Math.max(...f.parents.map(py));
    const drop = dropOf.get(f.key) ?? { x: px(f.parents[0]), y: parentY + (isLoss(f.parents[0]) ? 8 : H) };
    const home = kids.filter(k => L.homeFamily.get(k) === f);
    const away = kids.filter(k => L.homeFamily.get(k) !== f);
    if (home.length) {
      const childY = py(home[0]);
      const sibY = childY - H - 34;
      if (f.pet) {
        const st = LS.getCoupleLineStyle('PET_OWNER').strands[0];
        for (const k of home) {
          const kx = px(k), ky = py(k) - PET_H * Math.SQRT2;
          layers.structure.push(`<path d="M ${f2(drop.x)} ${f2(drop.y)} V ${f2(sibY)} H ${f2(kx)} V ${f2(ky)}" fill="none" stroke="${st.color}" stroke-width="${st.width}" stroke-dasharray="${st.dash ?? '2,3'}"/>`);
        }
        continue;
      }
      // Twins share one point on the sibship line (rule L6).
      const twinPoint = new Map<string, number>();
      const tgroups = new Map<string, string[]>();
      for (const k of home) { const g = people.get(k)?.twin?.group; if (g) tgroups.set(g, [...(tgroups.get(g) ?? []), k]); }
      for (const ks of tgroups.values()) if (ks.length > 1) { const m = ks.reduce((s, k) => s + px(k), 0) / ks.length; ks.forEach(k => twinPoint.set(k, m)); }
      const xs = home.map(k => twinPoint.get(k) ?? px(k));
      const lo = Math.min(drop.x, ...xs), hi = Math.max(drop.x, ...xs);
      layers.structure.push(`<line x1="${f2(drop.x)}" y1="${f2(drop.y)}" x2="${f2(drop.x)}" y2="${f2(sibY)}" stroke="${LS.LINE_INK}" stroke-width="1.5"/>`);
      if (hi - lo > 0.5) layers.structure.push(`<line x1="${f2(lo)}" y1="${f2(sibY)}" x2="${f2(hi)}" y2="${f2(sibY)}" stroke="${LS.LINE_INK}" stroke-width="1.5"/>`);
      for (const ks of tgroups.values()) {
        if (ks.length < 2) continue;
        const tx = twinPoint.get(ks[0])!;
        const ty = sibY;
        for (const k of ks) {
          const kx = px(k), top = py(k) - (isLoss(k) ? 12 : H);
          layers.structure.push(`<line x1="${f2(tx)}" y1="${f2(ty)}" x2="${f2(kx)}" y2="${f2(top)}" stroke="${LS.LINE_INK}" stroke-width="1.5"/>`);
        }
        if (people.get(ks[0])?.twin?.type === 'twins-identical') {
          const t = 0.45;
          const a = ks[0], b = ks[ks.length - 1];
          const ax = tx + (px(a) - tx) * t, bx = tx + (px(b) - tx) * t, by = ty + (py(a) - H - ty) * t;
          layers.structure.push(`<line x1="${f2(ax)}" y1="${f2(by)}" x2="${f2(bx)}" y2="${f2(by)}" stroke="${LS.LINE_INK}" stroke-width="1.5"/>`);
        }
      }
      for (const k of home) {
        if (twinPoint.has(k)) continue;
        const kx = px(k);
        const top = py(k) - (isLoss(k) ? (people.get(k)!.status === 'status-pregnancy' ? 16 : 10) : H);
        const len = top - sibY;
        const ct = childStyleOf(f, k);
        layers.structure.push(primsSvg(LS.childSamplePrims(childKey(ct) as any, { height: len, markScale: 1.2 }), kx, sibY + len / 2));
        immigrationMark(k, kx, sibY + len / 2);
        livedWithMark(f, k, kx, sibY + len * 0.72);
      }
    }
    // A child laid out under another family: orthogonal line in this family's child style.
    for (const k of away) {
      const ct = childStyleOf(f, k);
      const st = LS.CHILD_LINE_STYLES[childKey(ct) as keyof typeof LS.CHILD_LINE_STYLES] ?? {};
      // Drawn straight from the second parent (or couple) to the child, in the child line style.
      const top = py(k) - H, kx = px(k);
      const dash = st.dash ?? (st.double ? st.double.dash : undefined);
      layers.structure.push(`<line x1="${f2(drop.x)}" y1="${f2(drop.y)}" x2="${f2(kx)}" y2="${f2(top)}" stroke="${LS.LINE_INK}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`);
    }
  }
  function immigrationMark(id: string, x: number, y: number) {
    const m = people.get(id)?.immigration;
    if (!m) return;
    const n = m === 'immigration-double' ? 2 : 1;
    for (let i = 0; i < n; i++) layers.labels.push(`<text x="${f2(x + 1)}" y="${f2(y + 5 + (i - (n - 1) / 2) * 9)}" text-anchor="middle" font-size="15" font-weight="bold" font-family="serif" fill="${INK}" paint-order="stroke" stroke="#fff" stroke-width="2">~</text>`);
  }
  function livedWithMark(f: Family, child: string, x: number, y: number) {
    const rec = (doc.children ?? []).find(c => c.child === child && [...c.parents].sort().join('|') === [...f.parents].sort().join('|'));
    const lw = rec?.livedWith?.[0];
    if (!lw) return;
    const yy = (d?: string) => (d ? String(yearOf(d)).slice(2) : '');
    const t = `LW ${yy(lw.from)}${lw.to ? `–${yy(lw.to)}` : ''}`.trim();
    const w = t.length * 4.6 + 8;
    layers.labels.push(`<rect x="${f2(x - w / 2)}" y="${f2(y - 6)}" width="${f2(w)}" height="12" rx="4" fill="#fff" stroke="#cbd5e1" stroke-width="0.75"/><text x="${f2(x)}" y="${f2(y + 3)}" text-anchor="middle" font-size="7.5" font-weight="600" fill="#475569" font-family="${FONT}">${esc(t)}</text>`);
  }
  // Immigration for people with no parents on the chart: a short stub above the symbol.
  for (const p of doc.people) if (p.immigration && L.x.has(p.id) && !L.homeFamily.has(p.id)) {
    const x = px(p.id), y = py(p.id) - H;
    layers.structure.push(`<line x1="${f2(x)}" y1="${f2(y - 28)}" x2="${f2(x)}" y2="${f2(y)}" stroke="${INK}" stroke-width="1.5"/>`);
    immigrationMark(p.id, x, y - 14);
  }

  // ----------------------------------------------------------- emotional ----
  const obstacles = [...L.x.keys()].map(id => ({ id, x: px(id), y: py(id), r: isLoss(id) ? 12 : H + 4 }));
  const segHits = (x1: number, y1: number, x2: number, y2: number, skip: string[]) => obstacles.some(o => {
    if (skip.includes(o.id)) return false;
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((o.x - x1) * dx + (o.y - y1) * dy) / l2));
    return Math.hypot(x1 + t * dx - o.x, y1 + t * dy - o.y) < o.r;
  });
  const lanes = new Map<string, number>();
  const partnerPairs = new Set(L.partnerships.map(p => [p.a, p.b].sort().join('|')));
  for (const r of doc.relationships ?? []) {
    if (r.type === 'link-pet-owner' || !L.x.has(r.from) || !L.x.has(r.to) || r.from === r.to) continue;
    const pair = [r.from, r.to].sort().join('|');
    const lane = lanes.get(pair) ?? 0; lanes.set(pair, lane + 1);
    const ax = px(r.from), ay = py(r.from), bx = px(r.to), by = py(r.to);
    const len0 = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len0, uy = (by - ay) / len0, nx = -uy, ny = ux;
    const nearVertical = Math.abs(bx - ax) < 10;
    const laneOff = (lane === 0 ? 0 : (lane % 2 ? 1 : -1) * Math.ceil(lane / 2) * 12) + (nearVertical ? 12 : 0);
    const isEmo = r.type.startsWith('emotional-');
    const key = isEmo ? emoKey(r.type) : '';
    const trim = H + 6;
    const draw = (pts: [number, number][]) => {
      const segs = pts.length - 1;
      for (let i = 0; i < segs; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        if (isEmo) {
          const k = segs === 1 ? key : emoVariant(key, i === Math.floor(segs / 2), i === segs - 1);
          layers.emotional.push(primsSvg(LS.emotionalSamplePrims(k as any, { width: len, markScale: 1 }), x1, y1, ang));
        } else {
          const ck = r.type === 'link-sibling' ? 'OTHER_ASSOCIATION' : appValue(r.type);
          layers.emotional.push(primsSvg(LS.coupleSamplePrims(ck, { width: len, markScale: 1 }), x1, y1, ang));
        }
      }
    };
    const s: [number, number] = [ax + ux * trim + nx * laneOff, ay + uy * trim + ny * laneOff];
    const e: [number, number] = [bx - ux * trim + nx * laneOff, by - uy * trim + ny * laneOff];
    const partnersSameRow = partnerPairs.has(pair) && Math.abs(ay - by) < 1;
    if (partnersSameRow) {
      // Partners: the emotional line runs parallel just above their partner line.
      const [lx2, rx2] = ax < bx ? [ax, bx] : [bx, ax];
      const yy = ay - 30 - (lane > 0 ? 8 * lane : 0);
      const pts: [number, number][] = ax < bx ? [[lx2 + H + 4, yy], [rx2 - H - 4, yy]] : [[rx2 - H - 4, yy], [lx2 + H + 4, yy]];
      draw(pts);
    } else if (Math.abs(ay - by) < 1 && segHits(s[0], s[1], e[0], e[1], [r.from, r.to])) {
      // Same row with people in between: a straight line along the row would read as a partner
      // line, so it drops below the labels, runs across and comes back up.
      const row = [...L.x.keys()].filter(id => L.gen.get(id) === L.gen.get(r.from) && px(id) >= Math.min(ax, bx) && px(id) <= Math.max(ax, bx));
      const depth = Math.max(...row.map(id => labelDepth(people.get(id)!, doc))) + 18 + Math.abs(laneOff);
      const yy = ay + depth, dir = bx > ax ? 1 : -1;
      // Leave each symbol from its side and go down clear of its label block.
      const half = (id: string) => { const p = people.get(id)!; return Math.max(H, ...wrap(personLabel(p)).map(l => l.length * 3.5), dateLine(p, doc.asOf).length * 3, ...wrap(extraText(p), 22, 2).map(l => l.length * 2.6)) + 8; };
      const ha = half(r.from), hb = half(r.to);
      draw([[ax + dir * (H + 3), ay + 6], [ax + dir * ha, ay + 14], [ax + dir * ha, yy], [bx - dir * hb, yy], [bx - dir * hb, by + 14], [bx - dir * (H + 3), by + 6]]);
    } else {
      // Straight, drawn under the person symbols (their white fill hides any crossing).
      draw([s, e]);
    }
    if (r.label) {
      const t0 = partnersSameRow ? 0.5 : 0.36;
      const mx = ax + (bx - ax) * t0 + nx * laneOff, my = (partnersSameRow ? ay - 30 - 12 : ay + (by - ay) * t0 + ny * laneOff);
      const w = r.label.length * 5.1 + 10;
      layers.labels.push(`<rect x="${f2(mx - w / 2)}" y="${f2(my - 8)}" width="${f2(w)}" height="14" rx="7" fill="#fff" fill-opacity="0.95"/><text x="${f2(mx)}" y="${f2(my + 3)}" text-anchor="middle" font-size="9.5" font-style="italic" fill="${MUTED}" font-family="${FONT}">${esc(r.label)}</text>`);
    }
  }

  // ------------------------------------------------------ groups, triangles ----
  for (const g of doc.groups ?? []) {
    const ms = g.members.filter(m => L.x.has(m));
    if (!ms.length) continue;
    const dash = g.type === 'annotation-temporary-household' ? '1.5 3' : '6 4';
    // Hug the members: one band per row, split where a non-member (other than a pregnancy or
    // loss) sits between members, joined into a stepped outline when bands stack (rule L10).
    const PAD = 50;
    type Band = { g: number; x1: number; x2: number; y1: number; y2: number };
    const bands: Band[] = [];
    for (const gen of [...new Set(ms.map(m => L.gen.get(m)!))].sort((a, b) => a - b)) {
      const row = [...L.x.keys()].filter(id => L.gen.get(id) === gen).sort((a, b) => px(a) - px(b));
      let cur: string[] = [];
      const flush = () => {
        if (!cur.length) return;
        const y = rowOf(gen) + TOP;
        bands.push({ g: gen, x1: Math.min(...cur.map(px)) - PAD, x2: Math.max(...cur.map(px)) + PAD, y1: y - H - 14, y2: y + Math.max(...cur.map(id => labelDepth(people.get(id)!, doc))) + 6 });
        cur = [];
      };
      for (const id of row) {
        if (ms.includes(id)) cur.push(id);
        else if (cur.length && !isLoss(id)) { const later = row.slice(row.indexOf(id)).some(o => ms.includes(o)); if (later) flush(); }
      }
      flush();
    }
    // Stack bands of consecutive rows that overlap horizontally into one stepped polygon.
    const used = new Set<Band>();
    for (const b of bands) {
      if (used.has(b)) continue;
      const stack = [b]; used.add(b);
      for (;;) {
        const last = stack[stack.length - 1];
        const next = bands.find(o => !used.has(o) && o.g === last.g + 1 && o.x1 < last.x2 && o.x2 > last.x1 && bands.filter(q => q.g === o.g).length === 1 && bands.filter(q => q.g === last.g).length === 1);
        if (!next) break;
        stack.push(next); used.add(next);
      }
      for (let i = 0; i < stack.length - 1; i++) stack[i].y2 = stack[i + 1].y1; // bands touch
      const right = stack.flatMap(o => [[o.x2, o.y1], [o.x2, o.y2]]);
      const left = stack.slice().reverse().flatMap(o => [[o.x1, o.y2], [o.x1, o.y1]]);
      const pts = [...right, ...left];
      layers.groups.push(`<path d="${roundedPath(pts as [number, number][], 16)}" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="${dash}"/>`);
      if (g.label && b === bands[0]) {
        // Label under the bottom-right corner, where no lines arrive.
        const bot = stack[stack.length - 1];
        layers.labels.push(`<text x="${f2(bot.x2 - 16)}" y="${f2(bot.y2 + 13)}" text-anchor="end" font-size="9.5" font-style="italic" fill="${MUTED}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round">${esc(g.label)}</text>`);
      }
    }
  }
  for (const t of doc.triangles ?? []) {
    const ms = t.members.filter(m => L.x.has(m));
    if (ms.length !== 3) continue;
    const pts = ms.map(m => `${f2(px(m))},${f2(py(m))}`).join(' ');
    layers.triangles.push(`<polygon points="${pts}" fill="#0d9488" fill-opacity="0.04" stroke="#0d9488" stroke-opacity="0.8" stroke-width="1.25" stroke-linejoin="round"/>`);
    if (t.label) {
      const cx = ms.reduce((s, m) => s + px(m), 0) / 3, cy = ms.reduce((s, m) => s + py(m), 0) / 3;
      layers.labels.push(`<text x="${f2(cx)}" y="${f2(cy)}" text-anchor="middle" font-size="9.5" fill="#0f766e" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(t.label)}</text>`);
    }
  }

  // --------------------------------------------------------------- people ----
  const heritagePatterns = new Map<string, string>();
  for (const p of doc.people) {
    if (!L.x.has(p.id)) continue;
    const x = px(p.id), y = py(p.id);
    const g: string[] = [];
    const status = p.status ?? 'status-alive';
    if (LOSSES.has(status)) {
      if (status === 'status-pregnancy') g.push(`<path d="M 0 -16 L 15 12 L -15 12 Z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`);
      else if (status === 'status-miscarriage') g.push(`<circle cy="-2" r="7" fill="${INK}"/>`);
      else if (status === 'status-abortion') g.push(`<g stroke="${INK}" stroke-width="3" stroke-linecap="round"><line x1="-7" y1="-9" x2="7" y2="5"/><line x1="7" y1="-9" x2="-7" y2="5"/></g>`);
      else {
        const sh = shapeOf(p.symbol);
        g.push(`<path d="${shapePath(sh === 'pet' ? 'diamond' : sh, 10)}" fill="#fff" stroke="${INK}" stroke-width="2"/>`, `<g stroke="${INK}" stroke-width="1.5"><line x1="-6" y1="-6" x2="6" y2="6"/><line x1="6" y1="-6" x2="-6" y2="6"/></g>`);
      }
      layers.people.push(`<g transform="translate(${f2(x)},${f2(y)})">${g.join('')}</g>`);
      const lab = [p.name ?? '', dateLine(p)].filter(Boolean).join(' ');
      if (lab) layers.labels.push(`<text x="${f2(x)}" y="${f2(y + 28)}" text-anchor="middle" font-size="9.5" fill="${MUTED}" font-family="${FONT}">${esc(lab)}</text>`);
      continue;
    }
    const sh = shapeOf(p.symbol);
    const path = shapePath(sh);
    const clip = nid('c');
    defs.push(`<clipPath id="${clip}"><path d="${path}"/></clipPath>`);
    const isIndex = doc.indexPerson === p.id;
    if (isIndex) g.push(`<path d="${shapePath(sh, H + 5)}" fill="none" stroke="#facc15" stroke-width="4"/>`);
    g.push(`<path d="${path}" fill="#fff"/>`);
    // Heritage fills (vertical sections, one pattern each).
    const her = p.heritage ?? [];
    her.forEach((h, i) => {
      let pid = heritagePatterns.get(h.type);
      if (!pid) { pid = nid('h'); heritagePatterns.set(h.type, pid); defs.push(`<pattern id="${pid}" width="10" height="10" patternUnits="userSpaceOnUse">${HERITAGE_TILE(h.type)}</pattern>`); }
      const w = (2 * H) / her.length;
      g.push(`<rect x="${f2(-H + i * w)}" y="${-H - 2}" width="${f2(w)}" height="${2 * H + 4}" fill="url(#${pid})" clip-path="url(#${clip})"/>`);
    });
    // Medical shading (rule L11).
    const conds = p.conditions ?? [];
    if (conds.length) {
      const colorOf = (t: string) => (SYMBOL_BY_ID.get(t)?.style as any)?.color ?? '#64748b';
      const statusOf = (s?: string) => (s === 'recovery' ? 'RECOVERY' : s === 'suspected' ? 'SUSPECTED' : 'ACTIVE');
      if (medicalStyle === 'quadrants') {
        const q = [[-H, -H], [0, -H], [-H, 0], [0, 0]];
        conds.slice(0, 4).forEach((c, i) => {
          let fill = colorOf(c.type), op = '';
          if (c.status === 'recovery') { const id = nid('q'); defs.push(`<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${fill}30"/><line x1="0" y1="0" x2="0" y2="6" stroke="${fill}" stroke-width="2.5"/></pattern>`); fill = `url(#${id})`; }
          if (c.status === 'suspected') op = ' opacity="0.3"';
          g.push(`<rect x="${q[i][0]}" y="${q[i][1]}" width="${H}" height="${H}" fill="${fill}"${op} clip-path="url(#${clip})"/>`);
        });
      } else {
        const entries = conds.map(c => ({ color: colorOf(c.type), status: statusOf(c.status), isSubstance: isSubstanceCategory(appValue(c.type)) }));
        const marks = classicMarks(entries);
        const body: string[] = [];
        for (const m of marks) {
          if (m.kind === 'wedge') {
            let fill = m.entry.color;
            if (m.striped) { const id = nid('s'); defs.push(stripePatternSvg(id, m.entry.color)); fill = `url(#${id})`; }
            body.push(`<path d="${wedgePath(m.start, m.end, 60)}" fill="${fill}"/>`);
          } else {
            body.push(`<line x1="0" y1="0" x2="${m.axis === 'right' ? 2 * H : 0}" y2="${m.axis === 'up' ? -2 * H : 0}" stroke="${m.entry.color}" stroke-width="${recoveryLineWidth(H)}"/>`);
          }
        }
        g.push(`<g clip-path="url(#${clip})">${body.join('')}</g>`);
      }
    }
    // Outline.
    const sw = isIndex ? 2.4 : 2;
    g.push(`<path d="${path}" fill="none" stroke="${INK}" stroke-width="${sw}"${sh === 'pet' ? ` stroke-dasharray="${petDash(sw)}"` : ''} stroke-linejoin="round"/>`);
    if (p.symbol === 'person-trans-male') g.push(`<circle r="9" fill="none" stroke="${INK}" stroke-width="1.5"/>`);
    if (p.symbol === 'person-trans-female') g.push(`<rect x="-8" y="-8" width="16" height="16" fill="none" stroke="${INK}" stroke-width="1.5"/>`);
    if (p.symbol === 'person-intersex') g.push(`<line x1="0" y1="${-H}" x2="0" y2="${H}" stroke="${INK}" stroke-width="1.5"/>`);
    // Orientation triangle.
    const or = p.orientation;
    const hasTri = !!or && or !== 'heterosexual';
    if (hasTri) {
      g.push(`<path d="${ORIENTATION_TRIANGLE.path}" transform="scale(0.9)" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`);
      if (or === 'asexual') g.push(`<circle cx="0" cy="${ORIENTATION_TRIANGLE.dotCy}" r="2.3" fill="${INK}"/>`);
    }
    // Age inside, deceased X (rule L9).
    const age = ageOf(p, doc.asOf);
    const deceased = status === 'status-deceased';
    const showAge = age !== undefined && p.symbol !== 'person-pet';
    if (deceased) {
      const marks = deceasedMarks(sh === 'pet' ? 'diamond' : sh, sh === 'diamond' ? DIAMOND_H : H, showAge);
      g.push(`<g stroke="${INK}" stroke-width="2.2" stroke-linecap="round">${marks.map(([a, b, c, d]) => `<line x1="${f2(a)}" y1="${f2(b)}" x2="${f2(c)}" y2="${f2(d)}"/>`).join('')}</g>`);
    }
    if (p.symbol === 'person-other' && !showAge) g.push(`<text x="0" y="5" text-anchor="middle" font-size="14" font-weight="bold" font-family="${FONT}" fill="${INK}">?</text>`);
    else if (or === 'unknown' && !showAge) g.push(`<text x="0" y="${ORIENTATION_TRIANGLE.qY + 2}" text-anchor="middle" font-size="10" font-weight="bold" font-family="${FONT}" fill="${INK}">?</text>`);
    if (showAge) {
      const fs = hasTri ? ORIENTATION_TRIANGLE.ageFont : 13;
      const ay = hasTri ? ORIENTATION_TRIANGLE.ageY + 1 : 4.5;
      g.push(`<text x="0" y="${ay}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${TEXT}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="2.5">${age}</text>`);
    }
    // Badges: religion bottom-right, education top-right (from the dataset drawings).
    const rel = p.religion?.[0];
    if (rel) {
      let b = badgeFromDataset(rel.type);
      if (b && rel.practicing === false) b = b.replace(/stroke="#0f172a" stroke-width="1.5"/, 'stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="2.5 2"');
      if (b) g.push(`<g transform="translate(${H - 1},${H - 1})">${b}</g>`);
    }
    if (p.education) { const b = badgeFromDataset(p.education); if (b) g.push(`<g transform="translate(${H - 1},${-H + 1})">${b}</g>`); }
    layers.people.push(`<g transform="translate(${f2(x)},${f2(y)})"><title>${esc(personLabel(p))}</title>${g.join('')}</g>`);

    // Labels below.
    let ly = y + H + 15;
    for (const line of wrap(personLabel(p))) { layers.labels.push(`<text x="${f2(x)}" y="${f2(ly)}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${TEXT}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">${esc(line)}</text>`); ly += 13; }
    const dl = dateLine(p, doc.asOf);
    if (dl) { layers.labels.push(`<text x="${f2(x)}" y="${f2(ly)}" text-anchor="middle" font-size="10" fill="${MUTED}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">${esc(dl)}</text>`); ly += 12; }
    const extra = extraText(p);
    if (extra) for (const line of wrap(extra, 22, 2)) { layers.labels.push(`<text x="${f2(x)}" y="${f2(ly)}" text-anchor="middle" font-size="9" fill="${MUTED}" font-family="${FONT}" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">${esc(line)}</text>`); ly += 11; }
    if (p.socialClass) {
      const n = ['social-class-poverty', 'social-class-working', 'social-class-middle', 'social-class-upper-middle', 'social-class-upper'].indexOf(p.socialClass) + 1;
      layers.labels.push(`<text x="${f2(x)}" y="${f2(ly + 1)}" text-anchor="middle" font-size="10" font-weight="bold" font-family="${FONT}">${[1, 2, 3, 4, 5].map(i => `<tspan fill="${i <= n ? '#059669' : '#d1d5db'}">$</tspan>`).join('')}</text>`);
    }
  }

  // ------------------------------------------------------------------ key ----
  const used = symbolsUsedBy(doc);
  const showLegend = opts.legend ?? doc.legend?.show ?? true;
  const chartW = L.width + 80;
  const lastRow = doc.people.filter(p => L.x.has(p.id) && L.gen.get(p.id) === L.maxGen);
  const chartBottom = rowOf(L.maxGen) + TOP + Math.max(28, ...lastRow.map(p => labelDepth(p, doc))) + 24;
  let legendSvg = '';
  let legendH = 0;
  // Key names: the chart's own words where it has them (heritage and condition labels).
  const keyName = (id: string, name: string): string => {
    const cat = SYMBOL_BY_ID.get(id)!.category;
    if (cat === 'heritage') {
      const labs = [...new Set(doc.people.flatMap(p => (p.heritage ?? []).filter(h => h.type === id && h.label).map(h => h.label!)))];
      return labs.length ? `Heritage: ${labs.join(', ')}` : name.replace('Heritage pattern: ', 'Heritage pattern ');
    }
    if (cat === 'medical-category') {
      const labs = [...new Set(doc.people.flatMap(p => (p.conditions ?? []).filter(c => c.type === id && c.label).map(c => c.label!)))];
      if (!labs.length) return name;
      const first = name.split(/[\s/]/)[0].toLowerCase();
      return labs.every(l => l.toLowerCase().includes(first)) ? labs.join(', ') : `${name}: ${labs.join(', ')}`;
    }
    return name;
  };
  const items = (doc.legend?.items ?? used).filter(id => SYMBOL_BY_ID.has(id) && id !== 'status-alive');
  if (showLegend && items.length) {
    const ORDER = ['person', 'person-marker', 'status', 'partner', 'couple-status', 'child', 'twins', 'family-link', 'immigration', 'emotional', 'medical-category', 'medical-shading', 'heritage', 'religion', 'social-class', 'education', 'annotation'];
    const sorted = [...items].sort((a, b) => ORDER.indexOf(SYMBOL_BY_ID.get(a)!.category) - ORDER.indexOf(SYMBOL_BY_ID.get(b)!.category));
    const colW = 236;
    const keyLines = (id: string) => wrap(keyName(id, SYMBOL_BY_ID.get(id)!.name), 30, 3);
    const rowH = sorted.some(id => keyLines(id).length > 2) ? 40 : 34;
    const cols = Math.max(1, Math.min(4, Math.floor((Math.max(chartW, 560) - 40) / colW)));
    const rows = Math.ceil(sorted.length / cols);
    const lx = 40, ly0 = chartBottom + 10;
    const cells = sorted.map((id, i) => {
      const s = SYMBOL_BY_ID.get(id)!;
      const c = Math.floor(i / rows), r = i % rows;
      const x = lx + c * colW, y = ly0 + 34 + r * rowH;
      const inner = s.svg.replace(/^<svg [^>]*?viewBox="([^"]+)"[^>]*>/, (_m, vb) => `<svg x="${x}" y="${y}" width="58" height="28" viewBox="${vb}">`)
        .replace(/id="([^"]+)"/g, (_m, v) => `id="k${i}-${v}"`).replace(/url\(#([^)]+)\)/g, (_m, v) => `url(#k${i}-${v})`);
      const lines = keyLines(id);
      const t = lines.map((l, j) => `<tspan x="${x + 66}" dy="${j ? 12 : 0}">${esc(l)}</tspan>`).join('');
      return `${inner}<text x="${x + 66}" y="${y + 18 - (lines.length - 1) * 6}" font-size="11" fill="${TEXT}" font-family="${FONT}">${t}</text>`;
    });
    legendH = 34 + rows * rowH + 16;
    const boxW = cols * colW + 16;
    legendSvg = `<g><rect x="${lx - 12}" y="${ly0}" width="${boxW}" height="${legendH}" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>` +
      `<text x="${lx}" y="${ly0 + 22}" font-size="12.5" font-weight="700" fill="${TEXT}" font-family="${FONT}">${esc(doc.legend?.title ?? 'Key')}</text>` +
      `<text x="${lx + boxW - 24}" y="${ly0 + 22}" text-anchor="end" font-size="9.5" fill="${MUTED}" font-family="${FONT}">Open Genogram Notation ${NOTATION_VERSION}</text>${cells.join('')}</g>`;
    legendH += 20;
  }

  const width = Math.ceil(Math.max(chartW, legendSvg ? Math.min(4, Math.max(1, Math.floor((Math.max(chartW, 560) - 40) / 236))) * 236 + 70 : 0, 360));
  const creditH = opts.credit === false ? 0 : 26;
  const height = Math.ceil(chartBottom + legendH + creditH);
  const title = doc.title ?? 'Genogram';
  const idx = doc.indexPerson && people.get(doc.indexPerson);
  const desc = `Genogram in Open Genogram Notation ${NOTATION_VERSION}: ${doc.people.length} people across ${L.maxGen + 1} generation${L.maxGen ? 's' : ''}${idx ? `, index person ${personLabel(idx)}` : ''}.`;
  const titleSvg = doc.title ? `<text x="40" y="38" font-size="18" font-weight="700" fill="${TEXT}" font-family="${FONT}">${esc(doc.title)}</text>` : '';
  const credit = opts.credit === false ? '' : `<text x="${width - 20}" y="${height - 10}" text-anchor="end" font-size="9.5" fill="#94a3b8" font-family="${FONT}">Open Genogram Notation ${NOTATION_VERSION} · genogramai.com/notation · CC BY 4.0</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="gt gd">` +
    `<title id="gt">${esc(title)}</title><desc id="gd">${esc(desc)}</desc>` +
    `<defs>${defs.join('')}</defs><rect width="100%" height="100%" fill="#fff"/>${titleSvg}` +
    `<g class="groups">${layers.groups.join('')}</g><g class="triangles">${layers.triangles.join('')}</g>` +
    `<g class="structure">${layers.structure.join('')}</g><g class="emotional">${layers.emotional.join('')}</g>` +
    `<g class="people">${layers.people.join('')}</g><g class="labels">${layers.labels.join('')}</g>${legendSvg}${credit}</svg>`;
  return { svg, width, height, people: doc.people.length, symbolsUsed: used };
}
