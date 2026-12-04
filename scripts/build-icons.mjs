#!/usr/bin/env node
// Builds the monochrome, Iconify-ready icon set from the multicolour OGN symbols.
//
//   npm run build:icons            (node scripts/build-icons.mjs)
//
// In:  symbols/<category>/<id>.svg, dist/genogram-symbols.json
// Out: icons/svg/<id>.svg  one 48x48 icon per symbol, a single currentColor shape (a second
//                          shape at reduced opacity where the original has a pale tint)
//      icons/ogn.json      IconifyJSON, prefix "ogn"
//      icons/build-report.json  omitted / merged symbols and why
//
// Each symbol is flattened to filled outlines with Skia path ops (canvaskit-wasm): strokes and
// dashes are outlined, text becomes glyph outlines (Inter, via opentype.js), patterns are tiled
// and clipped, clip paths are applied. Paint is composited in document order by tone: dark or
// saturated paint adds ink, white paint erases what lies under it (so a white-filled person
// square over a line reads as an outline with a gap, as in the original), pale tints become
// the reduced-opacity layer. Geometry is fitted to the 48x48 grid before stroking, and stroke
// widths have a floor so scaled-down symbols (relationship lines) keep visible strokes.
// The result goes through the same @iconify/tools steps Iconify runs on import.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import CanvasKitInit from 'canvaskit-wasm';
import opentype from 'opentype.js';
import { SVG, IconSet, cleanupSVG, parseColors, runSVGO, isEmptyColor } from '@iconify/tools';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYMBOLS = path.join(ROOT, 'symbols');
const OUT = path.join(ROOT, 'icons');
const OUT_SVG = path.join(OUT, 'svg');

const GRID = 48;
const MIN_STROKE = 1.5; // thinnest stroke on the 48 grid (0.75px at 24px)
const LIGHT_OPACITY = 0.35;
const PAPER_LUM = 0.94; // paint this light (or lighter) erases
const LIGHT_LUM = 0.55; // paint between this and PAPER_LUM is a pale tint

// Symbols left out on purpose (reason shown in the report).
const OMIT = {};
// Layout tweaks applied to the parsed source before flattening, so that small details (badges,
// labels) stay legible at icon sizes. Keyed by category or symbol id.
const walkEls = (n, f) => { f(n); for (const c of n.children || []) if (c.name !== '#text') walkEls(c, f); };
const retransform = (tree, from, to) => walkEls(tree, (n) => { if (n.attrs.transform === from) n.attrs.transform = to; });
const wrap = (parent, pred, transform) => {
  const kids = parent.children.filter(pred);
  if (!kids.length) return;
  const at = parent.children.indexOf(kids[0]);
  parent.children = parent.children.filter((c) => !kids.includes(c));
  parent.children.splice(at, 0, { name: 'g', attrs: { transform }, children: kids });
};
// child links: bring the parents closer together (the 120-wide drawing letterboxes badly in a
// square) and enlarge the donor/surrogate badge
const compressChild = (tree) => {
  walkEls(tree, (n) => {
    if (n.name === 'line' && n.attrs.y1 === '8' && n.attrs.y2 === '8' && n.attrs.x1 === '20' && n.attrs.x2 === '100') Object.assign(n.attrs, { x1: '35', x2: '85' });
  });
  retransform(tree, 'translate(10,8)', 'translate(28,8)');
  retransform(tree, 'translate(110,8)', 'translate(92,8)');
  walkEls(tree, (n) => { if (n.attrs.transform === 'translate(60,24)') wrap(n, (c) => c.name === 'rect' || c.name === 'text', 'scale(1.5)'); });
};
const TWEAKS = {
  // corner badge (education level, religion) 1.8x and pulled in over the person square
  education: (t) => retransform(t, 'translate(24,24)', 'translate(15,15) scale(1.8)'),
  religion: (t) => retransform(t, 'translate(-24,-24)', 'translate(-15,-15) scale(1.8)'),
  'religion-none': (t) => walkEls(t, (n) => { if (n.name === 'text') Object.assign(n.attrs, { y: '36', 'font-size': '14' }); }),
  // the $ row 1.6x, centred under the square
  'social-class': (t) => retransform(t, 'translate(-24,24)', 'translate(0,31) scale(1.6)'),
  child: compressChild,
  // the example "LW 19–21" date label becomes a larger "LW" tag
  'link-lived-with': (t) => {
    compressChild(t);
    walkEls(t, (n) => { if (n.name === 'text') { n.children = [{ name: '#text', text: 'LW' }]; n.attrs['font-size'] = '9'; n.attrs.y = '27.2'; } });
    wrap(t, (c) => (c.name === 'rect' && c.attrs.x === '44') || c.name === 'text', 'translate(60,24) scale(1.5) translate(-60,-24)');
  },
};
// When several symbols flatten to the same monochrome shape (they differ only by colour),
// the first id found here is kept; then a "standard" (not "extended") symbol; then the first
// in dataset order.
const PREFER_CANONICAL = ['medical-shading-illness', 'medical-shading-substance', 'person-male', 'relationship-physical-separation'];

const CK = await CanvasKitInit({ locateFile: (f) => require.resolve('canvaskit-wasm/bin/' + f) });
const FONTS = Object.fromEntries(
  [400, 600, 700].map((w) => {
    const buf = fs.readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`));
    return [w, opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))];
  }),
);

// ---------- tiny XML parser (the symbol SVGs are machine-generated and simple) ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m,
  );
function parseXML(src) {
  src = src.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const root = { name: '#root', attrs: {}, children: [] };
  const stack = [root];
  const re = /<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (let m; (m = re.exec(src)); ) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) {
      if (top.name === 'text' || top.name === 'tspan') top.children.push({ name: '#text', text: decode(m[5]) });
    } else if (m[1]) stack.pop();
    else {
      const attrs = {};
      for (const a of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3]);
      const el = { name: m[2], attrs, children: [] };
      top.children.push(el);
      if (!m[4]) stack.push(el);
    }
  }
  return root.children[0];
}
const serialize = (n) =>
  n.name === '#text'
    ? n.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    : `<${n.name}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')}>${n.children.map(serialize).join('')}</${n.name}>`;

// ---------- geometry helpers ----------
const M = CK.Matrix;
const nums = (s) => (String(s ?? '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || []).map(Number);
const num = (v, d = 0) => (v === undefined || v === '' ? d : parseFloat(v));
function parseTransform(s) {
  let m = M.identity();
  if (!s) return m;
  for (const [, fn, args] of s.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = nums(args);
    let t;
    if (fn === 'translate') t = M.translated(a[0], a[1] ?? 0);
    else if (fn === 'scale') t = M.scaled(a[0], a[1] ?? a[0]);
    else if (fn === 'rotate') t = M.rotated((a[0] * Math.PI) / 180, a[1] ?? 0, a[2] ?? 0);
    else if (fn === 'matrix') t = [a[0], a[2], a[4], a[1], a[3], a[5], 0, 0, 1];
    else if (fn === 'skewX') t = M.skewed(Math.tan((a[0] * Math.PI) / 180), 0);
    else if (fn === 'skewY') t = M.skewed(0, Math.tan((a[0] * Math.PI) / 180));
    else throw new Error('transform ' + fn);
    m = M.multiply(m, t);
  }
  return m;
}
const scaleOf = (m) => Math.sqrt(Math.abs(m[0] * m[4] - m[1] * m[3]));
const empty = () => new CK.Path();
function op(a, b, kind) {
  const r = CK.Path.MakeFromOp(a, b, kind);
  if (!r) throw new Error('path op failed');
  return r;
}
const union = (a, b) => op(a, b, CK.PathOp.Union);
const diff = (a, b) => op(a, b, CK.PathOp.Difference);
const inter = (a, b) => op(a, b, CK.PathOp.Intersect);
const isEmptyPath = (p) => p.isEmpty() || (() => { const b = p.computeTightBounds(); return b[2] - b[0] < 1e-3 || b[3] - b[1] < 1e-3; })();

// Skia keeps circles and arcs as conics, which path ops then split into many quads (a dotted
// pattern balloons to ~70 KB). Rewrite conics as cubics first; path ops keep cubics intact.
function deconic(p) {
  const cmds = p.toCmds();
  if (!cmds.includes(CK.CONIC_VERB)) return p;
  const out = [];
  let cx = 0, cy = 0, sx = 0, sy = 0;
  for (let i = 0; i < cmds.length; ) {
    const v = cmds[i];
    if (v === CK.MOVE_VERB) { out.push(v, cmds[i + 1], cmds[i + 2]); cx = sx = cmds[i + 1]; cy = sy = cmds[i + 2]; i += 3; }
    else if (v === CK.LINE_VERB) { out.push(v, cmds[i + 1], cmds[i + 2]); cx = cmds[i + 1]; cy = cmds[i + 2]; i += 3; }
    else if (v === CK.QUAD_VERB) { out.push(...cmds.slice(i, i + 5)); cx = cmds[i + 3]; cy = cmds[i + 4]; i += 5; }
    else if (v === CK.CUBIC_VERB) { out.push(...cmds.slice(i, i + 7)); cx = cmds[i + 5]; cy = cmds[i + 6]; i += 7; }
    else if (v === CK.CONIC_VERB) {
      const [x1, y1, x2, y2, w] = cmds.slice(i + 1, i + 6);
      const k = (4 * w) / (3 * (1 + w));
      out.push(CK.CUBIC_VERB, cx + k * (x1 - cx), cy + k * (y1 - cy), x2 + k * (x1 - x2), y2 + k * (y1 - y2), x2, y2);
      cx = x2; cy = y2; i += 6;
    } else if (v === CK.CLOSE_VERB) { out.push(v); cx = sx; cy = sy; i += 1; }
    else throw new Error('verb ' + v);
  }
  const q = CK.Path.MakeFromCmds(out);
  q.setFillType(p.getFillType());
  p.delete();
  return q;
}

function shapePath(n) {
  const p = shapePathRaw(n);
  return p && deconic(p);
}
function shapePathRaw(n) {
  const a = n.attrs;
  const p = new CK.Path();
  switch (n.name) {
    case 'rect': {
      const x = num(a.x), y = num(a.y), w = num(a.width), h = num(a.height);
      let rx = a.rx !== undefined ? num(a.rx) : a.ry !== undefined ? num(a.ry) : 0;
      let ry = a.ry !== undefined ? num(a.ry) : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (rx > 0 || ry > 0) p.addRRect(CK.RRectXY(CK.LTRBRect(x, y, x + w, y + h), rx, ry));
      else p.addRect(CK.LTRBRect(x, y, x + w, y + h));
      return p;
    }
    case 'circle': {
      const cx = num(a.cx), cy = num(a.cy), r = num(a.r);
      p.addOval(CK.LTRBRect(cx - r, cy - r, cx + r, cy + r));
      return p;
    }
    case 'ellipse': {
      const cx = num(a.cx), cy = num(a.cy), rx = num(a.rx), ry = num(a.ry);
      p.addOval(CK.LTRBRect(cx - rx, cy - ry, cx + rx, cy + ry));
      return p;
    }
    case 'line':
      p.moveTo(num(a.x1), num(a.y1));
      p.lineTo(num(a.x2), num(a.y2));
      return p;
    case 'polyline':
    case 'polygon': {
      const v = nums(a.points);
      for (let i = 0; i + 1 < v.length; i += 2) (i ? p.lineTo(v[i], v[i + 1]) : p.moveTo(v[i], v[i + 1]));
      if (n.name === 'polygon') p.close();
      return p;
    }
    case 'path': {
      p.delete();
      const q = CK.Path.MakeFromSVGString(a.d || '');
      if (!q) throw new Error('bad path ' + a.d);
      return q;
    }
  }
  p.delete();
  return null;
}

function dashPath(p, intervals) {
  if (intervals.length % 2) intervals = intervals.concat(intervals);
  const total = intervals.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return p.copy();
  const out = new CK.Path();
  const it = new CK.ContourMeasureIter(p, false, 1);
  for (let c; (c = it.next()); ) {
    const len = c.length();
    for (let d = 0, i = 0; d < len; i++) {
      const seg = intervals[i % intervals.length];
      if (i % 2 === 0 && seg > 0) {
        const s = c.getSegment(d, Math.min(d + seg, len), true);
        out.addPath(s);
        s.delete();
      }
      d += seg;
    }
    c.delete();
  }
  it.delete();
  return out;
}

// ---------- colour ----------
const NAMED = { white: '#ffffff', black: '#000000', none: 'none', transparent: 'none', red: '#ff0000' };
function parsePaint(v) {
  if (v === undefined || v === null) return null;
  v = String(v).trim();
  if (v === 'none' || v === 'transparent') return null;
  const url = v.match(/^url\(\s*#([^)]+)\)/);
  if (url) return { ref: url[1] };
  if (v === 'currentColor') v = '#000000';
  v = NAMED[v.toLowerCase()] ?? v;
  let h = v.replace('#', '');
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) throw new Error('colour ' + v);
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
}
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function tone(c, alpha) {
  const a = c.a * alpha;
  const mix = (x) => x * a + (1 - a);
  const lum = 0.2126 * lin(mix(c.r)) + 0.7152 * lin(mix(c.g)) + 0.0722 * lin(mix(c.b));
  return { tone: lum >= PAPER_LUM ? 'paper' : lum >= LIGHT_LUM ? 'light' : 'ink', opaque: a > 0.99 };
}

// ---------- renderer ----------
const INHERITED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'letter-spacing', 'paint-order'];
const DEFAULT_STYLE = { fill: '#000', stroke: 'none', 'stroke-width': '1', 'font-size': '16', 'font-weight': '400', 'text-anchor': 'start', opacity: 1 };

class Canvas {
  constructor(defs) {
    this.defs = defs;
    this.ink = empty();
    this.light = empty();
  }
  paint(region, paint, alpha) {
    const { tone: t, opaque } = tone(paint, alpha);
    const swap = (k, p) => { this[k].delete(); this[k] = p; };
    if (t === 'ink') {
      swap('ink', union(this.ink, region));
      swap('light', diff(this.light, region));
    } else if (!opaque) {
      // translucent pale paint tints what is not already ink, and erases nothing
      if (t === 'light') { const r = diff(region, this.ink); swap('light', union(this.light, r)); r.delete(); }
    } else if (t === 'light') {
      swap('light', union(this.light, region));
      swap('ink', diff(this.ink, region));
    } else {
      swap('ink', diff(this.ink, region));
      swap('light', diff(this.light, region));
    }
  }
  styleOf(n, parent) {
    const s = { ...parent, opacity: parent.opacity };
    for (const k of INHERITED) if (n.attrs[k] !== undefined) s[k] = n.attrs[k];
    if (n.attrs.style) for (const d of n.attrs.style.split(';')) { const [k, v] = d.split(':').map((x) => x && x.trim()); if (k && v && INHERITED.includes(k)) s[k] = v; }
    if (n.attrs.opacity !== undefined) s.opacity = parent.opacity * num(n.attrs.opacity, 1);
    return s;
  }
  clipFor(n, ctm, clip) {
    const ref = (n.attrs['clip-path'] || '').match(/url\(\s*#([^)]+)\)/);
    if (!ref) return clip ? clip.copy() : null;
    const cp = this.defs[ref[1]];
    if (!cp) throw new Error('missing clipPath ' + ref[1]);
    let region = empty();
    const cctm = M.multiply(ctm, parseTransform(cp.attrs.transform));
    for (const c of cp.children) {
      const p = shapePath(c);
      if (!p) continue;
      p.transform(M.multiply(cctm, parseTransform(c.attrs.transform)));
      if ((c.attrs['clip-rule'] || cp.attrs['clip-rule']) === 'evenodd') p.setFillType(CK.FillType.EvenOdd);
      const u = union(region, p);
      region.delete(); p.delete(); region = u;
    }
    if (clip) { const r = inter(region, clip); region.delete(); region = r; }
    return region;
  }
  node(n, ctm, parentStyle, clip) {
    if (n.name === 'defs' || n.name === 'clipPath' || n.name === 'pattern' || n.name === 'title' || n.name === 'desc') return;
    const style = this.styleOf(n, parentStyle);
    const m = M.multiply(ctm, parseTransform(n.attrs.transform));
    const c = this.clipFor(n, m, clip);
    if (n.name === 'g' || n.name === 'svg') for (const ch of n.children) this.node(ch, m, style, c);
    else if (n.name === 'text') this.text(n, m, style, c);
    else {
      const p = shapePath(n);
      if (p) { this.shape(p, m, style, c, n.name === 'line' || n.name === 'polyline'); p.delete(); }
    }
    c?.delete();
  }
  shape(local, m, style, clip, noFill = false) {
    const geo = local.copy().transform(m);
    if (style['fill-rule'] === 'evenodd') geo.setFillType(CK.FillType.EvenOdd);
    const order = (style['paint-order'] || 'fill').trim().startsWith('stroke') ? ['stroke', 'fill'] : ['fill', 'stroke'];
    for (const what of order) {
      if (what === 'fill' && !noFill) this.fill(geo, m, style, clip);
      if (what === 'stroke') this.stroke(geo, m, style, clip);
    }
    geo.delete();
  }
  region(p, clip) {
    if (!clip) return p.copy();
    return inter(p, clip);
  }
  fill(geo, m, style, clip) {
    const paint = parsePaint(style.fill);
    if (!paint) return;
    const alpha = style.opacity * num(style['fill-opacity'], 1);
    const r = this.region(geo, clip);
    if (paint.ref) this.pattern(r, paint.ref, m, alpha);
    else this.paint(r, paint, alpha);
    r.delete();
  }
  stroke(geo, m, style, clip) {
    const paint = parsePaint(style.stroke);
    const w = num(style['stroke-width'], 1);
    if (!paint || !(w > 0)) return;
    if (paint.ref) throw new Error('pattern stroke');
    const s = scaleOf(m);
    const wOut = Math.max(w * s, MIN_STROKE);
    let p = geo;
    const dash = nums(style['stroke-dasharray']);
    if (dash.length && dash.some((v) => v > 0)) p = dashPath(geo, dash.map((v) => (v * wOut) / w));
    else p = geo.copy();
    const cap = { round: CK.StrokeCap.Round, square: CK.StrokeCap.Square }[style['stroke-linecap']] ?? CK.StrokeCap.Butt;
    const join = { round: CK.StrokeJoin.Round, bevel: CK.StrokeJoin.Bevel }[style['stroke-linejoin']] ?? CK.StrokeJoin.Miter;
    const ok = p.stroke({ width: wOut, cap, join, miter_limit: num(style['stroke-miterlimit'], 4) });
    if (!ok) { p.delete(); return; }
    p.setFillType(CK.FillType.Winding);
    const r = this.region(p, clip);
    this.paint(r, paint, style.opacity * num(style['stroke-opacity'], 1));
    r.delete();
    p.delete();
  }
  pattern(region, id, m, alpha) {
    const pat = this.defs[id];
    if (!pat || pat.name !== 'pattern') throw new Error('missing pattern ' + id);
    if ((pat.attrs.patternUnits || 'objectBoundingBox') !== 'userSpaceOnUse') throw new Error('pattern units ' + id);
    const w = num(pat.attrs.width), h = num(pat.attrs.height);
    const pm = M.multiply(M.multiply(m, parseTransform(pat.attrs.patternTransform)), M.translated(num(pat.attrs.x), num(pat.attrs.y)));
    const inv = M.invert(pm);
    const rp = region.copy().transform(inv);
    const b = rp.computeTightBounds();
    rp.delete();
    const style = { ...DEFAULT_STYLE, opacity: alpha };
    for (let i = Math.floor(b[0] / w) - 1; i <= Math.ceil(b[2] / w); i++)
      for (let j = Math.floor(b[1] / h) - 1; j <= Math.ceil(b[3] / h); j++) {
        const tm = M.multiply(pm, M.translated(i * w, j * h));
        const tile = new CK.Path();
        tile.addRect(CK.LTRBRect(0, 0, w, h));
        tile.transform(tm);
        const tclip = inter(tile, region);
        tile.delete();
        if (!isEmptyPath(tclip)) for (const ch of pat.children) this.node(ch, tm, this.styleOf(pat, style), tclip);
        tclip.delete();
      }
  }
  text(n, m, style, clip) {
    // flatten runs: [{text, style}]
    const runs = [];
    const walk = (node, st) => {
      for (const ch of node.children) {
        if (ch.name === '#text') runs.push({ text: ch.text, style: st });
        else if (ch.name === 'tspan') walk(ch, this.styleOf(ch, st));
      }
    };
    walk(n, style);
    // collapse whitespace like SVG's default xml:space
    let all = runs.map((r) => r.text).join('');
    if (!all.trim()) return;
    const lead = all.length - all.trimStart().length;
    let cut = lead;
    for (const r of runs) {
      r.text = r.text.replace(/\s+/g, ' ');
      if (cut > 0) { const k = Math.min(cut, r.text.length); r.text = r.text.slice(k); cut -= k; }
    }
    const last = runs.filter((r) => r.text).at(-1);
    last.text = last.text.trimEnd();
    const glyphs = [];
    let x = 0;
    for (const r of runs) {
      const wt = r.style['font-weight'] === 'bold' ? 700 : Math.min(700, Math.max(400, Math.round(num(r.style['font-weight'], 400) / 100) * 100));
      const font = FONTS[wt] || FONTS[wt >= 600 ? (wt >= 700 ? 700 : 600) : 400];
      const size = num(r.style['font-size'], 16);
      const ls = num(r.style['letter-spacing'], 0);
      for (const ch of r.text) {
        const g = font.charToGlyph(ch);
        if (!g || (g.index === 0 && ch !== ' ')) throw new Error(`glyph missing for "${ch}"`);
        glyphs.push({ g, x, size, style: r.style });
        x += (g.advanceWidth * size) / font.unitsPerEm + ls;
      }
    }
    const total = x - num(runs.at(-1).style['letter-spacing'], 0);
    const anchor = style['text-anchor'] || 'start';
    const x0 = num(n.attrs.x) - (anchor === 'middle' ? total / 2 : anchor === 'end' ? total : 0);
    const y0 = num(n.attrs.y);
    // group consecutive glyphs with the same style so paint-order applies per run
    let i = 0;
    while (i < glyphs.length) {
      let j = i;
      const p = new CK.Path();
      while (j < glyphs.length && glyphs[j].style === glyphs[i].style) {
        const { g, x: gx, size } = glyphs[j];
        const d = g.getPath(x0 + gx, y0, size).toPathData(4);
        if (d) { const q = CK.Path.MakeFromSVGString(d); p.addPath(q); q.delete(); }
        j++;
      }
      this.shape(p, m, glyphs[i].style, clip);
      p.delete();
      i = j;
    }
  }
}

function collectDefs(n, out = {}) {
  if (n.attrs?.id) out[n.attrs.id] = n;
  for (const c of n.children || []) collectDefs(c, out);
  return out;
}

const pathData = (p) =>
  p.toSVGString().replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (v) => {
    const r = Math.round(parseFloat(v) * 100) / 100;
    return String(Object.is(r, -0) ? 0 : r);
  });

function render(tree, fit) {
  const defs = collectDefs(tree);
  const cv = new Canvas(defs);
  const vb = nums(tree.attrs.viewBox);
  const base = M.multiply(fit, M.translated(-vb[0], -vb[1]));
  const style = { ...DEFAULT_STYLE };
  for (const ch of tree.children) cv.node(ch, base, cv.styleOf(tree, style), null);
  return cv;
}

function bounds(cv) {
  const all = union(cv.ink, cv.light);
  const b = all.computeTightBounds();
  all.delete();
  return b;
}

function buildIcon(file) {
  const tree = parseXML(fs.readFileSync(file, 'utf8'));
  const id = path.basename(file, '.svg');
  TWEAKS[path.basename(path.dirname(file))]?.(tree);
  TWEAKS[id]?.(tree);
  const vb = nums(tree.attrs.viewBox);
  let fit;
  if (vb[2] === GRID && vb[3] === GRID) fit = M.identity();
  else {
    // fit the drawn content (not the viewBox) into the grid, 1 unit margin, centred
    const probe = render(tree, M.identity());
    const b = bounds(probe);
    probe.ink.delete(); probe.light.delete();
    const box = GRID - 2;
    let s = Math.min(box / (b[2] - b[0]), box / (b[3] - b[1]));
    // second pass: stroke floors grow the outline when scaled down; refit once
    for (let k = 0; k < 2; k++) {
      fit = M.multiply(M.translated(GRID / 2, GRID / 2), M.multiply(M.scaled(s, s), M.translated(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)));
      const t = render(tree, fit);
      const bb = bounds(t);
      t.ink.delete(); t.light.delete();
      const over = Math.max(bb[2] - bb[0], bb[3] - bb[1]) / box;
      if (over <= 1.001) break;
      s /= over;
    }
  }
  const cv = render(tree, fit);
  // keep everything inside the grid even for 48-grid symbols that overflow slightly
  const b = bounds(cv);
  if (b[0] < -0.01 || b[1] < -0.01 || b[2] > GRID + 0.01 || b[3] > GRID + 0.01) {
    cv.ink.delete(); cv.light.delete();
    const s = (GRID - 2) / Math.max(b[2] - b[0], b[3] - b[1], GRID - 2);
    const re = M.multiply(M.translated(GRID / 2, GRID / 2), M.multiply(M.scaled(s, s), M.translated(-GRID / 2, -GRID / 2)));
    return { id, ...finish(render(tree, M.multiply(re, fit))) };
  }
  return { id, ...finish(cv) };
}

function finish(cv) {
  const parts = [];
  const attr = (p) => (p.getFillType() === CK.FillType.EvenOdd ? ' fill-rule="evenodd"' : '');
  if (!isEmptyPath(cv.light)) parts.push(`<path fill="currentColor" opacity="${LIGHT_OPACITY}"${attr(cv.light)} d="${pathData(cv.light)}"/>`);
  if (!isEmptyPath(cv.ink)) parts.push(`<path fill="currentColor"${attr(cv.ink)} d="${pathData(cv.ink)}"/>`);
  cv.ink.delete(); cv.light.delete();
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${GRID}" height="${GRID}" viewBox="0 0 ${GRID} ${GRID}">${parts.join('')}</svg>` };
}

// ---------- main ----------
const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/genogram-symbols.json'), 'utf8'));
const catTitle = Object.fromEntries(dataset.categories.map((c) => [c.id, c.title]));
const files = new Map();
for (const cat of fs.readdirSync(SYMBOLS)) {
  const dir = path.join(SYMBOLS, cat);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.svg')) files.set(path.basename(f, '.svg'), path.join(dir, f));
}

const report = { omitted: [], merged: [] };
const built = [];
for (const sym of dataset.symbols) {
  const file = files.get(sym.id);
  if (!file) throw new Error('no SVG for ' + sym.id);
  if (OMIT[sym.id]) { report.omitted.push({ id: sym.id, reason: OMIT[sym.id] }); continue; }
  const { svg: raw } = buildIcon(file);
  const svg = new SVG(raw);
  cleanupSVG(svg);
  parseColors(svg, {
    defaultColor: 'currentColor',
    callback: (_attr, colorStr, color) => (!color || isEmptyColor(color) ? colorStr : 'currentColor'),
  });
  runSVGO(svg);
  built.push({ sym, svg });
}

// colour-only variants collapse to identical shapes: keep one per shape
const byBody = new Map();
for (const b of built) {
  const key = b.svg.getBody();
  if (!byBody.has(key)) byBody.set(key, []);
  byBody.get(key).push(b);
}
const keep = [];
for (const group of byBody.values()) {
  if (group.length === 1) { keep.push(group[0]); continue; }
  const canon = PREFER_CANONICAL.map((id) => group.find((g) => g.sym.id === id)).find(Boolean) || group.find((g) => g.sym.notation === 'standard') || group[0];
  keep.push(canon);
  report.merged.push({ kept: canon.sym.id, dropped: group.filter((g) => g !== canon).map((g) => g.sym.id) });
}
const order = new Map(dataset.symbols.map((s, i) => [s.id, i]));
keep.sort((a, b) => order.get(a.sym.id) - order.get(b.sym.id));

fs.rmSync(OUT_SVG, { recursive: true, force: true });
fs.mkdirSync(OUT_SVG, { recursive: true });
const iconSet = new IconSet({ prefix: 'ogn', icons: {} });
for (const { sym, svg } of keep) {
  fs.writeFileSync(path.join(OUT_SVG, sym.id + '.svg'), svg.toMinifiedString() + '\n');
  iconSet.fromSVG(sym.id, svg);
  iconSet.toggleCategory(sym.id, catTitle[sym.category] || sym.category, true);
}

// dataset aliases -> Iconify aliases, only where the alias names one kept symbol unambiguously
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const aliasOwners = new Map();
for (const { sym } of keep)
  for (const a of new Set((sym.aliases || []).map(slug)))
    if (a && a !== sym.id) aliasOwners.set(a, [...(aliasOwners.get(a) || []), sym.id]);
const allIds = new Set(dataset.symbols.map((s) => s.id));
let aliasCount = 0;
const aliasSkipped = [];
for (const [a, owners] of [...aliasOwners].sort()) {
  if (owners.length > 1 || allIds.has(a) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a)) { aliasSkipped.push(a); continue; }
  iconSet.setAlias(a, owners[0]);
  aliasCount++;
}

const exported = iconSet.export();
const info = {
  name: 'Open Genogram Notation',
  total: keep.length,
  version: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version,
  author: { name: 'GenogramAI', url: 'https://genogramai.com/notation' },
  license: { title: 'CC BY 4.0', spdx: 'CC-BY-4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  samples: ['person-male', 'status-deceased', 'emotional-hostile', 'medical-shading-illness', 'child-adopted', 'relationship-divorce'].filter((id) => keep.some((k) => k.sym.id === id)),
  height: GRID,
  category: 'Thematic',
  tags: ['Genogram', 'Family Therapy', 'Pedigree'],
  palette: false,
};
const json = { prefix: 'ogn', info, ...exported, width: GRID, height: GRID };
json.info = info;
delete json.lastModified;
fs.writeFileSync(path.join(OUT, 'ogn.json'), JSON.stringify(json, null, '\t') + '\n');
report.counts = { symbols: dataset.symbols.length, icons: keep.length, aliases: aliasCount, aliasesSkipped: aliasSkipped.length };
fs.writeFileSync(path.join(OUT, 'build-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`ogn: ${keep.length} icons from ${dataset.symbols.length} symbols, ${aliasCount} aliases (${aliasSkipped.length} ambiguous skipped)`);
for (const o of report.omitted) console.log(`  omitted ${o.id}: ${o.reason}`);
for (const g of report.merged) console.log(`  merged into ${g.kept}: ${g.dropped.join(', ')}`);
