/**
 * Deterministic generational layout for Genogram JSON (Open Genogram Notation rules L1-L7).
 *
 *  1. Generations: children sit one row below their parents, partners share a row, people who
 *     married in take their partner's row. layout.generation hints win when given.
 *  2. Families: each partnership with children, and each single parent, is a family. A child
 *     belongs to (is laid out under) its first listed family.
 *  3. Blocks: a person, their partners (a chain: [p1, P, p2] for two partners, P then partners
 *     outward for more) and, below each partnership, the blocks of its children. Blocks are
 *     packed left to right with per-row contours (Reingold-Tilford style), so subtrees nest
 *     tightly without overlapping. Parents are centred over their sibship where possible.
 *  4. Attachments (as the editor places them): a pet sits on its owner's row beside the owner, and a
 *     "satellite" birth parent (one whose only tie on the chart is this child) sits beside the child.
 *  5. Families of origin of both partners (the classic hourglass): the paternal side is laid out
 *     first (left); a child who partners into another family on the chart moves to the end of
 *     their sibship nearest that partner (rule L2), and the other family follows on the right
 *     with its parents pulled toward that child.
 *
 * Same input, same output: no randomness, no dates from the clock.
 */
import { dateNum, type GenogramDoc, type GPerson } from './format.js';

export const H = 20;            // half size of a person symbol (40 px symbols)
export const ROW = 210;         // distance between generation rows
const W_PERSON = 112;           // width a person (symbol + label) needs in a row
const W_LOSS = 52;              // pregnancy and losses are drawn small
const GAP = 14;                 // free space between neighbours
const COUPLE = W_PERSON + GAP;  // partner centres
const LOSSES = new Set(['status-pregnancy', 'status-miscarriage', 'status-abortion', 'status-stillbirth']);

export interface Family {
  key: string;
  parents: string[];              // 1 or 2 ids
  partnership?: number;           // index into doc.partnerships (or an implicit one)
  children: string[];             // laid out under this family, birth order
  allChildren: { id: string; type: string }[]; // every child linked to it
}
export interface Partnership { idx: number; a: string; b: string; type: string; implicit?: boolean }
export interface Layout {
  x: Map<string, number>;
  gen: Map<string, number>;
  families: Family[];
  partnerships: Partnership[];
  homeFamily: Map<string, Family>;
  /** Satellite birth parent id -> child id (drawn small beside the child). */
  satellites: Map<string, string>;
  rowOf: (gen: number) => number;
  width: number; minX: number; maxX: number; maxGen: number;
}

type Contour = Map<number, [number, number]>;
const mergeInto = (acc: Contour, c: Contour, dx: number) => {
  for (const [g, [l, r]] of c) {
    const cur = acc.get(g);
    acc.set(g, cur ? [Math.min(cur[0], l + dx), Math.max(cur[1], r + dx)] : [l + dx, r + dx]);
  }
};
/** Smallest dx so that c (shifted by dx) sits right of acc on every shared row. */
const minShift = (acc: Contour, c: Contour, gap = GAP) => {
  let dx = -Infinity;
  for (const [g, [l]] of c) { const a = acc.get(g); if (a) dx = Math.max(dx, a[1] + gap - l); }
  return dx;
};

export function layoutGenogram(doc: GenogramDoc): Layout {
  const people = new Map<string, GPerson>();
  const order = new Map<string, number>();
  doc.people.forEach((p, i) => { if (!people.has(p.id)) { people.set(p.id, p); order.set(p.id, i); } });
  const ids = [...people.keys()];
  const isLoss = (id: string) => LOSSES.has(people.get(id)?.status ?? '');
  const width = (id: string) => (isLoss(id) && people.get(id)?.status !== 'status-pregnancy' ? W_LOSS : W_PERSON);

  // ---------------------------------------------------------- partnerships ----
  const pkey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const partnerships: Partnership[] = [];
  const pByKey = new Map<string, Partnership>();
  (doc.partnerships ?? []).forEach((u, idx) => {
    const [a, b] = u.partners;
    if (!people.has(a) || !people.has(b) || a === b || pByKey.has(pkey(a, b))) return;
    const p = { idx, a, b, type: u.type };
    partnerships.push(p); pByKey.set(pkey(a, b), p);
  });
  const evDate = (p: Partnership) => {
    const u = doc.partnerships?.[p.idx];
    const ds = (u?.events ?? []).map(e => dateNum(e.date)).filter((n): n is number => n !== undefined);
    return ds.length ? Math.min(...ds) : undefined;
  };

  // -------------------------------------------------------------- families ----
  const famByKey = new Map<string, Family>();
  const families: Family[] = [];
  const family = (parents: string[]) => {
    const key = [...parents].sort().join('|');
    let f = famByKey.get(key);
    if (!f) {
      f = { key, parents, children: [], allChildren: [] };
      if (parents.length === 2) {
        let p = pByKey.get(pkey(parents[0], parents[1]));
        if (!p) { // a child of two people with no partnership (lint GN-301): draw an unknown-type line
          p = { idx: -1 - partnerships.length, a: parents[0], b: parents[1], type: 'relationship-unknown', implicit: true };
          partnerships.push(p); pByKey.set(pkey(parents[0], parents[1]), p);
        }
        f.partnership = p.idx;
      }
      famByKey.set(key, f); families.push(f);
    }
    return f;
  };
  const homeFamily = new Map<string, Family>();
  for (const c of doc.children ?? []) {
    if (!people.has(c.child) || !c.parents.every(p => people.has(p)) || c.parents.includes(c.child)) continue;
    const parents = c.parents.length === 2 && c.parents[0] === c.parents[1] ? [c.parents[0]] : c.parents;
    const f = family(parents);
    f.allChildren.push({ id: c.child, type: c.type ?? 'child-biological' });
    if (!homeFamily.has(c.child)) homeFamily.set(c.child, f);
  }
  // Attachments: anchor id -> people drawn beside it on its row (pets beside the owner, satellite
  // birth parents beside the child).
  const satellites = satelliteBirthParents(doc);
  const attached = new Map<string, string>(); // attachment -> anchor
  const attachments = new Map<string, string[]>();
  const attach = (anchor: string, id: string) => {
    if (attached.has(id) || homeFamily.has(id) || id === anchor || attached.get(anchor) === id) return;
    attached.set(id, anchor); attachments.set(anchor, [...(attachments.get(anchor) ?? []), id]);
  };
  for (const r of doc.relationships ?? []) {
    if (r.type !== 'link-pet-owner') continue;
    const [owner, pet] = people.get(r.to)?.symbol === 'person-pet' ? [r.from, r.to] : [r.to, r.from];
    if (!people.has(owner) || !people.has(pet) || owner === pet) continue;
    if ((doc.children ?? []).some(c => c.parents.includes(pet))) continue;
    attach(owner, pet);
  }
  for (const [bp, child] of satellites) if (people.has(child)) attach(child, bp);
  // Break ancestry loops (lint GN-302) so layout terminates: drop a home family that makes a child its own ancestor.
  const ancestorOf = (anc: string, id: string, seen = new Set<string>()): boolean => {
    if (seen.has(id)) return false; seen.add(id);
    const f = homeFamily.get(id);
    return !!f && f.parents.some(p => p === anc || ancestorOf(anc, p, seen));
  };
  for (const id of ids) if (ancestorOf(id, id)) homeFamily.delete(id);

  const birth = (id: string) => dateNum(people.get(id)?.birth?.date) ?? (people.get(id)?.layout?.order !== undefined ? undefined : undefined);
  for (const f of families) {
    f.children = f.allChildren.map(c => c.id).filter((id, i, a) => a.indexOf(id) === i && homeFamily.get(id) === f);
    f.children.sort((x, y) => {
      const ox = people.get(x)?.layout?.order, oy = people.get(y)?.layout?.order;
      if (ox !== undefined && oy !== undefined && ox !== oy) return ox - oy;
      const bx = birth(x), by = birth(y);
      if (bx !== undefined && by !== undefined && bx !== by) return bx - by;
      return order.get(x)! - order.get(y)!;
    });
    // Keep twins next to each other.
    const tw = (id: string) => people.get(id)?.twin?.group;
    const out: string[] = [];
    for (const id of f.children) {
      if (out.includes(id)) continue;
      out.push(id);
      const g = tw(id);
      if (g) for (const o of f.children) if (o !== id && tw(o) === g && !out.includes(o)) out.push(o);
    }
    f.children = out;
  }

  const partnersOf = new Map<string, Partnership[]>();
  for (const p of partnerships) for (const id of [p.a, p.b]) partnersOf.set(id, [...(partnersOf.get(id) ?? []), p]);
  for (const list of partnersOf.values()) list.sort((p, q) => (evDate(p) ?? 1e9) - (evDate(q) ?? 1e9) || Math.abs(p.idx) - Math.abs(q.idx));
  const other = (p: Partnership, id: string) => (p.a === id ? p.b : p.a);
  const familiesOf = new Map<string, Family[]>();
  for (const f of families) for (const id of f.parents) familiesOf.set(id, [...(familiesOf.get(id) ?? []), f]);

  // ------------------------------------------------------------ generations ----
  const gen = new Map<string, number>(ids.map(id => [id, 0]));
  const hinted = new Set(ids.filter(id => Number.isInteger(people.get(id)?.layout?.generation)));
  for (const id of hinted) gen.set(id, people.get(id)!.layout!.generation!);
  for (let iter = 0, changed = true; changed && iter < 200; iter++) {
    changed = false;
    const set = (id: string, g: number) => { if (!hinted.has(id) && gen.get(id)! < g) { gen.set(id, g); changed = true; } };
    for (const [child, f] of homeFamily) set(child, Math.max(...f.parents.map(p => gen.get(p)!)) + 1);
    for (const p of partnerships) { const g = Math.max(gen.get(p.a)!, gen.get(p.b)!); set(p.a, g); set(p.b, g); }
    for (const [id, anchor] of attached) if (!hinted.has(id)) { if (gen.get(id) !== gen.get(anchor)) { gen.set(id, gen.get(anchor)!); changed = true; } }
    // People with no parents on the chart sit just above their children.
    for (const id of ids) {
      if (homeFamily.has(id)) continue;
      const kids = (familiesOf.get(id) ?? []).flatMap(f => f.children);
      if (kids.length) set(id, Math.min(...kids.map(k => gen.get(k)!)) - 1);
    }
  }
  const minGen = Math.min(...gen.values());
  for (const id of ids) gen.set(id, gen.get(id)! - minGen);

  // ---------------------------------------------------------------- blocks ----
  const placed = new Set<string>();
  interface Block { pos: Map<string, number>; contour: Contour; bridges: string[] }

  /** Does `id` have a family of origin that is not laid out yet (so they bridge to it)? */
  const bridgesOut = (id: string) => { const f = homeFamily.get(id); return !!f && !f.parents.some(p => placed.has(p)); };

  const buildChain = (P: string, side?: 'left' | 'right'): string[] => {
    const ps = (partnersOf.get(P) ?? []).map(p => other(p, P)).filter(q => !placed.has(q) && !isLoss(q));
    const male = ['person-male', 'person-trans-male'].includes(people.get(P)!.symbol);
    let chain: string[];
    if (ps.length === 2) chain = [ps[0], P, ps[1]];
    else if (ps.length === 1) {
      const q = ps[0];
      const qMale = ['person-male', 'person-trans-male'].includes(people.get(q)!.symbol);
      // A partner from another family on the chart goes on the outside (right); otherwise male left.
      // An end child of a sibship keeps a married-in partner on the outer side, so the sibship
      // line never runs between the couple (rule L2).
      chain = bridgesOut(q) ? [P, q] : side === 'left' ? [q, P] : side === 'right' ? [P, q] : (male || !qMale) ? [P, q] : [q, P];
    } else chain = male || !ps.length ? [P, ...ps] : [...ps.slice().reverse(), P];
    for (const id of chain) placed.add(id);
    // A partner at either end with further partners of their own extends the chain outward.
    const extend = (end: 'left' | 'right') => {
      const id = end === 'left' ? chain[0] : chain[chain.length - 1];
      if (id === P) return;
      const more = (partnersOf.get(id) ?? []).map(p => other(p, id)).filter(q => !placed.has(q) && !isLoss(q));
      for (const q of more) { placed.add(q); if (end === 'left') chain.unshift(q); else chain.push(q); }
    };
    extend('left'); extend('right');
    // Attachments go beside their anchor, on the outer side when the anchor ends the chain.
    for (const m of [...chain]) {
      const att = (attachments.get(m) ?? []).filter(a => !placed.has(a));
      if (!att.length) continue;
      att.forEach(a => placed.add(a));
      const i = chain.indexOf(m);
      if (chain.length > 1 && i === 0) chain.unshift(...att.slice().reverse());
      else chain.splice(i + 1, 0, ...att);
    }
    return chain;
  };

  const buildBlock = (P: string, side?: 'left' | 'right'): Block => {
    placed.add(P);
    const chain = buildChain(P, side);
    const idx = new Map(chain.map((id, i) => [id, i]));
    // Families hanging from this chain: partnerships between chain members drop in the gap next to the
    // farther partner; single-parent families drop from the parent.
    type Slot = { gap?: number; at?: number; fam: Family };
    const slots: Slot[] = [];
    const seen = new Set<Family>();
    for (const id of chain) for (const f of familiesOf.get(id) ?? []) {
      if (seen.has(f)) continue;
      if (f.parents.length === 2 && f.parents.every(p => idx.has(p))) {
        const [i, j] = f.parents.map(p => idx.get(p)!).sort((a, b) => a - b);
        const hub = chain.length > 2 && i !== j - 1 ? i : i; // farther partner = j
        slots.push({ gap: j, fam: f }); void hub;
        seen.add(f);
      } else if (f.parents.length === 1) { slots.push({ at: idx.get(id)!, fam: f }); seen.add(f); }
      // A family whose other parent is elsewhere (placed earlier) is drawn from there.
    }
    // Children blocks per slot.
    const groups = new Map<Slot, { contour: Contour; pos: Map<string, number>; anchors: number[] }>();
    const bridges: string[] = [];
    for (const s of slots) {
      const kids0 = s.fam.children.filter(c => !placed.has(c));
      if (!kids0.length) continue;
      // Predict the final order (children partnered into another family go last) to know the ends.
      const partnersBridge = (c: string) => (partnersOf.get(c) ?? []).some(p => { const q = other(p, c); return !placed.has(q) && bridgesOut(q); });
      const kids = [...kids0.filter(c => !partnersBridge(c)), ...kids0.filter(partnersBridge)];
      const blocks = kids.map((c, i) => ({ c, b: buildBlock(c, kids.length < 2 ? undefined : i === 0 ? 'left' : i === kids.length - 1 ? 'right' : undefined) }));
      // L2: a child partnered into a family not yet on the chart moves to the end of the sibship.
      const stay = blocks.filter(x => !x.b.bridges.length), go = blocks.filter(x => x.b.bridges.length);
      const ordered = [...stay, ...go];
      const contour: Contour = new Map();
      const pos = new Map<string, number>();
      const anchors: number[] = [];
      let first = true;
      for (const { c, b } of ordered) {
        const dx = first ? 0 : minShift(contour, b.contour);
        first = false;
        mergeInto(contour, b.contour, dx);
        for (const [id, x] of b.pos) pos.set(id, x + dx);
        anchors.push(pos.get(c)!);
        bridges.push(...b.bridges);
      }
      groups.set(s, { contour, pos, anchors });
    }
    for (const id of chain) if (id !== P && bridgesOut(id)) bridges.push(id);

    // Place the chain left to right, centring each family over its children where possible.
    const x: number[] = [];
    const acc: Contour = new Map();
    const pos = new Map<string, number>();
    const placeGroup = (s: Slot, center: number): number => {
      const g = groups.get(s);
      if (!g) return center;
      const mid = (g.anchors[0] + g.anchors[g.anchors.length - 1]) / 2;
      let dx = center - mid;
      if (acc.size) dx = Math.max(dx, minShift(acc, g.contour));
      mergeInto(acc, g.contour, dx);
      for (const [id, px] of g.pos) pos.set(id, px + dx);
      return mid + dx;
    };
    for (let i = 0; i < chain.length; i++) {
      x[i] = i === 0 ? 0 : x[i - 1] + COUPLE;
      const gapSlot = slots.find(s => s.gap === i);
      if (gapSlot && i > 0) {
        const want = (x[i - 1] + x[i]) / 2;
        const got = placeGroup(gapSlot, want);
        if (got > want) x[i] = 2 * got - x[i - 1];
      }
      for (const s of slots.filter(s => s.at === i)) placeGroup(s, x[i]);
    }
    chain.forEach((id, i) => pos.set(id, x[i]));
    const g0 = gen.get(P)!;
    const contour: Contour = new Map(acc);
    const rowL = x[0] - width(chain[0]) / 2, rowR = x[x.length - 1] + width(chain[chain.length - 1]) / 2;
    const cur = contour.get(g0);
    contour.set(g0, cur ? [Math.min(cur[0], rowL), Math.max(cur[1], rowR)] : [rowL, rowR]);
    // Express everything relative to the anchor P.
    const px = pos.get(P)!;
    const rel = new Map([...pos].map(([id, v]) => [id, v - px]));
    const relC: Contour = new Map([...contour].map(([g, [l, r]]) => [g, [l - px, r - px] as [number, number]]));
    return { pos: rel, contour: relC, bridges };
  };

  // Roots: people with no family of origin on the chart, whose partners have none either.
  // Order: the index person's ancestors first, paternal (first parent) line before maternal.
  const ancestry = new Map<string, string>();
  if (doc.indexPerson && people.has(doc.indexPerson)) {
    const walk = (id: string, path: string) => {
      if (ancestry.has(id) && ancestry.get(id)! <= path) return;
      ancestry.set(id, path);
      const f = homeFamily.get(id);
      if (!f) return;
      const ps = [...f.parents].sort((a, b) => maleRank(a) - maleRank(b));
      ps.forEach((p, i) => walk(p, path + i));
    };
    const maleRank = (id: string) => (['person-male', 'person-trans-male'].includes(people.get(id)!.symbol) ? 0 : 1);
    walk(doc.indexPerson, '');
  }
  const rootKey = (id: string) => {
    const a = [id, ...(partnersOf.get(id) ?? []).map(p => other(p, id))].map(x => ancestry.get(x)).filter((s): s is string => s !== undefined).sort()[0];
    return a;
  };
  const roots = ids.filter(id => !homeFamily.has(id) && !attached.has(id) && !(partnersOf.get(id) ?? []).some(p => homeFamily.has(other(p, id))))
    .sort((a, b) => {
      const ka = rootKey(a), kb = rootKey(b);
      if (ka !== undefined && kb !== undefined && ka !== kb) return ka < kb ? -1 : 1;
      if ((ka === undefined) !== (kb === undefined)) return ka === undefined ? 1 : -1;
      return gen.get(a)! - gen.get(b)! || order.get(a)! - order.get(b)!;
    });

  const xAbs = new Map<string, number>();
  const world: Contour = new Map();
  const rootBlocks: { root: string; dx: number; block: Block }[] = [];
  const addBlock = (root: string) => {
    if (placed.has(root)) return;
    const block = buildBlock(root);
    const dx = world.size ? minShift(world, block.contour, GAP * 2) : 0;
    mergeInto(world, block.contour, dx === -Infinity ? 0 : dx);
    const off = dx === -Infinity ? 0 : dx;
    for (const [id, v] of block.pos) xAbs.set(id, v + off);
    rootBlocks.push({ root, dx: off, block });
  };
  for (const r of roots) addBlock(r);
  // Anyone left (loops, people only linked by emotional lines): lay out in input order.
  for (const id of ids) if (!placed.has(id)) addBlock(id);

  // Hourglass fix-up: a root family whose child is laid out in an earlier block slides its top
  // row toward that child, as far as the row allows, so the sibship line stays short.
  for (const rb of rootBlocks) {
    const g0 = gen.get(rb.root)!;
    const topRow = [...rb.block.pos.keys()].filter(id => gen.get(id) === g0);
    const fams = families.filter(f => f.parents.every(p => topRow.includes(p)));
    const strays = fams.flatMap(f => f.allChildren.map(c => c.id).filter(c => homeFamily.get(c) === f && !rb.block.pos.has(c)));
    if (!strays.length) continue;
    const kidsX = fams.flatMap(f => f.children).map(c => xAbs.get(c)!).filter(v => v !== undefined);
    const lo = Math.min(...kidsX), hi = Math.max(...kidsX);
    const center = (lo + hi) / 2;
    const rowXs = topRow.map(id => xAbs.get(id)!);
    const curCenter = (Math.min(...rowXs) + Math.max(...rowXs)) / 2;
    if (center >= curCenter) continue;
    // Free space to the left on that row (anything already there that is not this row).
    let wall = -Infinity;
    for (const [id, v] of xAbs) if (gen.get(id) === g0 && !topRow.includes(id)) if (v < Math.min(...rowXs)) wall = Math.max(wall, v + width(id) / 2);
    const leftmost = Math.min(...topRow.map(id => xAbs.get(id)! - width(id) / 2));
    const shift = Math.min(curCenter - center, leftmost - (wall + GAP * 2));
    if (shift > 0) for (const id of topRow) xAbs.set(id, xAbs.get(id)! - shift);
  }

  const xs = [...xAbs.entries()].map(([id, v]) => [v - width(id) / 2, v + width(id) / 2]);
  const minX = Math.min(...xs.map(a => a[0])), maxX = Math.max(...xs.map(a => a[1]));
  const maxGen = Math.max(...gen.values());
  return { x: xAbs, gen, families, partnerships, homeFamily, satellites, rowOf: (g: number) => g * ROW, width: maxX - minX, minX, maxX, maxGen };
}

/**
 * Satellite birth parents (GenogramAI lib/familyLinks.ts satelliteBirthParents): birth parent id ->
 * child id, for a birth parent whose only family tie on the chart is that one child (no parents,
 * children, siblings, or partners other than the child's other birth parent).
 */
export function satelliteBirthParents(doc: GenogramDoc): Map<string, string> {
  const out = new Map<string, string>();
  const ids = new Set(doc.people.map(p => p.id));
  const byChild = new Map<string, Set<string>>(), bpOf = new Map<string, Set<string>>();
  for (const r of doc.relationships ?? []) {
    if (r.type !== 'link-birth-parents' || r.from === r.to || !ids.has(r.from) || !ids.has(r.to)) continue;
    (byChild.get(r.to) ?? byChild.set(r.to, new Set()).get(r.to)!).add(r.from);
    (bpOf.get(r.from) ?? bpOf.set(r.from, new Set()).get(r.from)!).add(r.to);
  }
  for (const [bp, kids] of bpOf) {
    if (kids.size !== 1) continue;
    const child = [...kids][0];
    const co = byChild.get(child)!;
    if ((doc.children ?? []).some(c => c.child === bp || c.parents.includes(bp))) continue;
    if ((doc.relationships ?? []).some(r => r.type === 'link-sibling' && (r.from === bp || r.to === bp))) continue;
    if ((doc.partnerships ?? []).some(u => u.partners.includes(bp) && !co.has(u.partners[0] === bp ? u.partners[1] : u.partners[0]))) continue;
    out.set(bp, child);
  }
  return out;
}
