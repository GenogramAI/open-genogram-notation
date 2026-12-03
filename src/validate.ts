/**
 * Genogram JSON validator: the JSON Schema (format.ts) plus the notation checks in spec.ts
 * (LINT_RULES). Pure and synchronous. Messages are written for people: they name the person
 * and say what to change.
 */
import {
  GENOGRAM_SCHEMA, SYMBOL_BY_ID, IDS, dateNum, yearOf, personLabel,
  type GenogramDoc, type GPerson,
} from './format.js';
import { LINT_BY_ID, type Severity } from './spec.js';

export interface Issue { rule: string; severity: Severity; message: string; path?: string }
export interface ValidationResult { valid: boolean; errors: number; warnings: number; issues: Issue[]; symbolsUsed: string[] }

// ------------------------------------------------- tiny JSON Schema checker ----
// Covers the keywords GENOGRAM_SCHEMA uses: $ref (#/$defs/..), type, const, enum, required,
// properties, additionalProperties:false, items, minItems, maxItems, maxLength, pattern,
// minimum, maximum. Unknown keywords are ignored (format, description).

type S = Record<string, any>;
const ROOT = GENOGRAM_SCHEMA as unknown as S;
const typeOk = (t: string, v: unknown) =>
  t === 'object' ? !!v && typeof v === 'object' && !Array.isArray(v)
    : t === 'array' ? Array.isArray(v)
      : t === 'integer' ? Number.isInteger(v)
        : t === 'number' ? typeof v === 'number' && Number.isFinite(v)
          : typeof v === t;

function checkSchema(s: S, v: unknown, path: string, out: Issue[]) {
  if (out.length >= 50) return;
  if (s.$ref) s = ROOT.$defs[String(s.$ref).replace('#/$defs/', '')];
  const add = (message: string) => out.push({ rule: 'GN-100', severity: 'error', message, path: path || '/' });
  if ('const' in s && v !== s.const) return add(`must be ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(v)) {
    const sample = s.enum.slice(0, 8).join(', ');
    return add(`${JSON.stringify(v)} is not allowed here. Use one of: ${sample}${s.enum.length > 8 ? ` (and ${s.enum.length - 8} more)` : ''}`);
  }
  if (s.type && !typeOk(s.type, v)) return add(`must be ${s.type === 'array' ? 'an array' : s.type === 'object' ? 'an object' : `a ${s.type}`}`);
  if (typeof v === 'string') {
    if (s.maxLength && v.length > s.maxLength) add(`is too long (max ${s.maxLength} characters)`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) add(path.endsWith('date') || /\/(date|asOf|since|until|from|to)$/.test(path) ? `"${v}" is not a date: use YYYY, YYYY-MM or YYYY-MM-DD` : `"${v}" does not match ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) add(`must be at least ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) add(`must be at most ${s.maximum}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems !== undefined && v.length < s.minItems) add(`needs at least ${s.minItems} item${s.minItems === 1 ? '' : 's'}`);
    if (s.maxItems !== undefined && v.length > s.maxItems) add(`has more than ${s.maxItems} items`);
    if (s.items) v.forEach((x, i) => checkSchema(s.items, x, `${path}/${i}`, out));
  } else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const r of s.required ?? []) if (!(r in o)) add(`is missing "${r}"`);
    for (const [k, x] of Object.entries(o)) {
      const ps = s.properties?.[k];
      if (ps) checkSchema(ps, x, `${path}/${k}`, out);
      else if (s.additionalProperties === false) add(`has an unknown field "${k}"${k === 'parent' || k === 'partner' ? ' (did you mean the plural?)' : ''}`);
    }
  }
}

// --------------------------------------------------------------- lint ----

/** Pairs of symbol ids that differ only in colour (same strands, dashes, marks and arrows). */
const colourOnlyKey = (id: string): string | null => {
  const st = SYMBOL_BY_ID.get(id)?.style as any;
  if (!st || !id.startsWith('emotional-')) return null;
  const strands = (st.strands ?? []).map((s: any) => `${s.offset}/${s.width}/${s.dash ?? ''}`).join('|');
  const z = st.zigzag ? `${st.zigzag.kind}/${st.zigzag.period}/${st.zigzag.amp}/${st.zigzag.width}` : '';
  return `${strands}#${z}#${st.midMark ?? ''}#${st.repeat ?? ''}#${st.arrow?.kind ?? ''}`;
};

export function symbolsUsedBy(doc: GenogramDoc): string[] {
  const used = new Set<string>();
  const people = new Map(doc.people.map(p => [p.id, p]));
  for (const p of doc.people) {
    used.add(p.symbol);
    if (p.status && p.status !== 'status-alive') used.add(p.status);
    if (p.status === 'status-deceased' || p.death) used.add('status-deceased');
    if (p.orientation && p.orientation !== 'heterosexual') used.add(p.orientation === 'asexual' ? 'marker-orientation-asexual' : p.orientation === 'unknown' ? 'marker-orientation-unknown' : 'marker-orientation-lgbq');
    for (const c of p.conditions ?? []) {
      used.add(c.type);
      const quad = doc.medicalStyle === 'quadrants';
      if (c.status === 'suspected') used.add(quad ? 'medical-quadrant-suspected' : 'medical-shading-suspected');
      if (c.status === 'recovery') used.add(quad ? 'medical-quadrant-recovery' : (c.type === 'medical-alcohol' || c.type === 'medical-substance') ? 'medical-shading-substance-recovery' : 'medical-shading-remission');
      if (quad) used.add('medical-quadrants');
    }
    for (const h of p.heritage ?? []) used.add(h.type);
    for (const r of p.religion ?? []) { used.add(r.type); if (r.practicing === false) used.add('religion-non-practicing'); }
    if (p.socialClass) used.add(p.socialClass);
    if (p.education) used.add(p.education);
    if (p.immigration) used.add(p.immigration);
    if (p.twin) used.add(p.twin.type);
  }
  if (doc.indexPerson && people.has(doc.indexPerson)) used.add('marker-index-person');
  for (const u of doc.partnerships ?? []) used.add(u.type);
  for (const c of doc.children ?? []) {
    const ch = people.get(c.child);
    if (ch && ch.status && ['status-pregnancy', 'status-miscarriage', 'status-abortion', 'status-stillbirth'].includes(ch.status) && !c.type) continue;
    used.add(c.type ?? 'child-biological');
    if (c.livedWith?.length) used.add('link-lived-with');
  }
  for (const r of doc.relationships ?? []) used.add(r.type);
  for (const g of doc.groups ?? []) used.add(g.type);
  if (doc.triangles?.length) used.add('annotation-emotional-triangle');
  return [...used].filter(id => SYMBOL_BY_ID.has(id));
}

const LOSSES = new Set(['status-pregnancy', 'status-miscarriage', 'status-abortion', 'status-stillbirth']);
const MARRIED_TYPES = new Set(['relationship-marriage', 'relationship-separation', 'relationship-divorce', 'relationship-remarriage', 'relationship-annulment',
  'relationship-widowed', 'relationship-affair-married', 'relationship-reconciled', 'relationship-physical-separation']);
const NEVER_MARRIED_TYPES = new Set(['relationship-dating', 'relationship-cohabitation', 'relationship-engagement', 'relationship-life-partner',
  'relationship-dating-ended', 'relationship-cohabitation-ended', 'relationship-engagement-ended', 'relationship-life-partner-ended',
  'relationship-one-night-stand', 'relationship-affair', 'relationship-rape']);

export function validateGenogram(input: unknown): ValidationResult {
  const issues: Issue[] = [];
  const push = (rule: string, message: string, path?: string) => {
    const r = LINT_BY_ID.get(rule);
    issues.push({ rule, severity: r?.severity ?? 'error', message, ...(path ? { path } : {}) });
  };
  checkSchema(ROOT, input, '', issues);
  const doc = input as GenogramDoc;
  // Lint what we can even when the schema failed, as long as the shape is usable.
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.people)) return finish(issues, []);
  const people = new Map<string, GPerson>();
  const nameOf = (id: string) => { const p = people.get(id); return p ? personLabel(p) : String(id); };
  doc.people.forEach((p, i) => {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string') return;
    if (people.has(p.id)) push('GN-101', `Two people have the id "${p.id}". Give each person a unique id.`, `/people/${i}/id`);
    else people.set(p.id, p);
  });
  const ref = (id: unknown, path: string) => {
    if (typeof id !== 'string') return false;
    if (!people.has(id)) { push('GN-102', `"${id}" is not in people. Add that person or fix the id.`, path); return false; }
    return true;
  };
  const symbolIn = (id: unknown, allowed: string[], field: string, path: string) => {
    if (typeof id !== 'string' || allowed.includes(id)) return;
    if (!SYMBOL_BY_ID.has(id)) push('GN-103', `"${id}" is not a symbol id in Open Genogram Notation. Look it up with search_genogram_symbols or at genogramai.com/notation.`, path);
    else push('GN-103', `"${id}" is a ${SYMBOL_BY_ID.get(id)!.category} symbol and cannot be used as ${field}.`, path);
  };

  // People
  doc.people.forEach((p, i) => {
    if (!p || typeof p !== 'object') return;
    symbolIn(p.symbol, IDS.person, 'a person symbol', `/people/${i}/symbol`);
    const b = dateNum(p.birth?.date), d = dateNum(p.death?.date);
    const deceased = p.status === 'status-deceased' || p.status === 'status-stillbirth';
    if (b !== undefined && d !== undefined && d < b) push('GN-401', `${nameOf(p.id)} dies (${p.death!.date}) before being born (${p.birth!.date}).`, `/people/${i}/death/date`);
    if (p.death && p.status && !deceased && !LOSSES.has(p.status)) push('GN-401', `${nameOf(p.id)} has death details but the status is ${p.status}. Set "status": "status-deceased".`, `/people/${i}/status`);
    const age = p.death?.age ?? p.age ?? (b !== undefined ? ((d ?? dateNum(doc.asOf)) ?? b) - b : undefined);
    if (age !== undefined && age > 120) push('GN-404', `${nameOf(p.id)} would be ${Math.floor(age)} years old. Check the dates, or mark the person as deceased.`, `/people/${i}`);
    if (doc.asOf) {
      const lim = dateNum(doc.asOf)! + 1 / 12;
      for (const [k, v] of [['birth', p.birth?.date], ['death', p.death?.date]] as const) {
        const n = dateNum(v);
        if (n !== undefined && n > lim) push('GN-403', `${nameOf(p.id)}'s ${k} date ${v} is after asOf (${doc.asOf}).`, `/people/${i}/${k}/date`);
      }
    }
  });

  if (!doc.indexPerson) push('GN-105', 'No index person. Set "indexPerson" to the id of the client or focus person.', '/indexPerson');
  else ref(doc.indexPerson, '/indexPerson');

  // Partnerships
  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const couples = new Set<string>();
  const partnersOf = new Map<string, Set<string>>();
  (doc.partnerships ?? []).forEach((u, i) => {
    if (!u || !Array.isArray(u.partners)) return;
    const [a, b] = u.partners;
    const okA = ref(a, `/partnerships/${i}/partners/0`), okB = ref(b, `/partnerships/${i}/partners/1`);
    symbolIn(u.type, IDS.partnership, 'a partner line', `/partnerships/${i}/type`);
    if (a === b) { push('GN-104', `Partnership ${i + 1} joins ${nameOf(a)} to themselves.`, `/partnerships/${i}/partners`); return; }
    if (!okA || !okB) return;
    const k = pairKey(a, b);
    if (couples.has(k)) push('GN-202', `${nameOf(a)} and ${nameOf(b)} have more than one partnership. Use one partnership with events (married, divorced, remarried).`, `/partnerships/${i}`);
    couples.add(k);
    for (const [x, y] of [[a, b], [b, a]]) { if (!partnersOf.has(x)) partnersOf.set(x, new Set()); partnersOf.get(x)!.add(y); }
    for (const id of [a, b]) if (LOSSES.has(people.get(id)?.status ?? '')) push('GN-304', `${nameOf(id)} is a pregnancy or loss and cannot have a partner.`, `/partnerships/${i}`);
    const evs = u.events ?? [];
    const married = evs.some(e => e.type === 'married' || e.type === 'remarried') || MARRIED_TYPES.has(u.type);
    const marriageOnly = evs.filter(e => ['divorced', 'remarried', 'widowed'].includes(e.type));
    if (NEVER_MARRIED_TYPES.has(u.type) && !evs.some(e => e.type === 'married') && marriageOnly.length) {
      push('GN-201', `${nameOf(a)} and ${nameOf(b)} are ${SYMBOL_BY_ID.get(u.type)?.name.toLowerCase() ?? u.type} but have a "${marriageOnly[0].type}" event. A couple that never married cannot divorce or be widowed: use a "separated" event, or an ended type such as relationship-cohabitation-ended.`, `/partnerships/${i}/events`);
    } else if (['relationship-divorce', 'relationship-annulment', 'relationship-remarriage'].includes(u.type) && evs.length && !married) {
      push('GN-201', `${nameOf(a)} and ${nameOf(b)} are drawn as ${u.type} but no marriage is recorded. Add a "married" event.`, `/partnerships/${i}/events`);
    }
    let last = -Infinity;
    const born = Math.max(dateNum(people.get(a)?.birth?.date) ?? -Infinity, dateNum(people.get(b)?.birth?.date) ?? -Infinity);
    const died = Math.min(dateNum(people.get(a)?.death?.date) ?? Infinity, dateNum(people.get(b)?.death?.date) ?? Infinity);
    evs.forEach((e, j) => {
      const n = dateNum(e.date);
      if (n === undefined) return;
      if (n < last) push('GN-203', `The "${e.type}" event of ${nameOf(a)} and ${nameOf(b)} (${e.date}) is listed after a later event. List events in date order.`, `/partnerships/${i}/events/${j}`);
      if (n < born + 10) push('GN-203', `${nameOf(a)} and ${nameOf(b)}: "${e.type}" in ${e.date} is before both partners were old enough (or born).`, `/partnerships/${i}/events/${j}`);
      if (n > died + 1 && e.type !== 'widowed') push('GN-203', `${nameOf(a)} and ${nameOf(b)}: "${e.type}" in ${e.date} is after one of them died.`, `/partnerships/${i}/events/${j}`);
      last = Math.max(last, n);
    });
  });

  // Children
  const parentsOf = new Map<string, string[]>();
  const bioSets = new Map<string, number>();
  const bioParentsOf = new Map<string, string[]>();
  (doc.children ?? []).forEach((c, i) => {
    if (!c || !Array.isArray(c.parents)) return;
    const okC = ref(c.child, `/children/${i}/child`);
    const okP = c.parents.map((p, j) => ref(p, `/children/${i}/parents/${j}`));
    if (c.type !== undefined) symbolIn(c.type, IDS.child, 'a child connection', `/children/${i}/type`);
    if (c.parents.includes(c.child)) { push('GN-104', `${nameOf(c.child)} is listed as their own parent.`, `/children/${i}`); return; }
    if (!okC || okP.includes(false)) return;
    if (c.parents.length === 2) {
      if (c.parents[0] === c.parents[1]) push('GN-104', `${nameOf(c.child)} lists the same parent twice.`, `/children/${i}/parents`);
      else if (!couples.has(pairKey(c.parents[0], c.parents[1]))) {
        push('GN-301', `${nameOf(c.child)}'s parents ${nameOf(c.parents[0])} and ${nameOf(c.parents[1])} have no partnership, so there is no partner line for the child to hang from. Add a partnership (relationship-unknown if their relationship is not known).`, `/children/${i}/parents`);
      }
    }
    for (const p of c.parents) if (LOSSES.has(people.get(p)?.status ?? '')) push('GN-304', `${nameOf(p)} is a pregnancy or loss and cannot be a parent.`, `/children/${i}`);
    if (people.get(c.parents[0])?.symbol === 'person-pet' || people.get(c.parents[1] ?? '')?.symbol === 'person-pet') push('GN-502', `A pet (${nameOf(c.parents.find(p => people.get(p)?.symbol === 'person-pet')!)}) is listed as a parent.`, `/children/${i}`);
    parentsOf.set(c.child, [...(parentsOf.get(c.child) ?? []), ...c.parents]);
    if ((c.type ?? 'child-biological') === 'child-biological') bioParentsOf.set(c.child, [...(bioParentsOf.get(c.child) ?? []), ...c.parents]);
    if ((c.type ?? 'child-biological') === 'child-biological') bioSets.set(c.child, (bioSets.get(c.child) ?? 0) + 1);
    const cb = dateNum(people.get(c.child)?.birth?.date);
    if (cb !== undefined) for (const p of c.parents) {
      const pp = people.get(p)!;
      const pb = dateNum(pp.birth?.date), pd = dateNum(pp.death?.date);
      const bio = (c.type ?? 'child-biological') === 'child-biological';
      if (pb !== undefined && bio && (cb - pb < 12 || cb - pb > 70)) push('GN-402', `${nameOf(p)} would be ${Math.floor(cb - pb)} at ${nameOf(c.child)}'s birth. Check the birth years.`, `/children/${i}`);
      if (pd !== undefined && bio && cb > pd + 1) push('GN-402', `${nameOf(c.child)} is born more than a year after ${nameOf(p)} died.`, `/children/${i}`);
    }
  });
  for (const [child, n] of bioSets) if (n > 1) push('GN-303', `${nameOf(child)} has ${n} sets of biological parents. Mark the others as adopted, foster, step, donor or surrogate.`, '/children');
  // Ancestry loops (and parent of own partner's line)
  const state = new Map<string, number>();
  const visit = (id: string, stack: string[]): boolean => {
    const s = state.get(id);
    if (s === 1) { push('GN-302', `Ancestry loop: ${[...stack.slice(stack.indexOf(id)), id].map(nameOf).join(' -> ')}. Nobody can be their own ancestor.`, '/children'); return true; }
    if (s === 2) return false;
    state.set(id, 1);
    for (const p of parentsOf.get(id) ?? []) if (visit(p, [...stack, id])) { state.set(id, 2); return true; }
    state.set(id, 2);
    return false;
  };
  for (const id of parentsOf.keys()) if (!state.has(id)) visit(id, []);

  // Twins
  const twinGroups = new Map<string, string[]>();
  for (const p of doc.people) if (p?.twin?.group) twinGroups.set(p.twin.group, [...(twinGroups.get(p.twin.group) ?? []), p.id]);
  for (const [g, ids] of twinGroups) {
    if (ids.length < 2) { push('GN-305', `Twin group "${g}" has only ${nameOf(ids[0])}. Give the other twin the same twin.group.`, '/people'); continue; }
    const par = ids.map(id => [...new Set(bioParentsOf.get(id) ?? parentsOf.get(id) ?? [])].sort().join('|'));
    if (new Set(par).size > 1) push('GN-305', `The twins in group "${g}" (${ids.map(nameOf).join(', ')}) do not have the same parents.`, '/people');
    const ys = new Set(ids.map(id => yearOf(people.get(id)?.birth?.date)).filter(y => y !== undefined));
    if (ys.size > 1) push('GN-305', `The twins in group "${g}" have different birth years.`, '/people');
  }

  // Relationships
  (doc.relationships ?? []).forEach((r, i) => {
    if (!r) return;
    ref(r.from, `/relationships/${i}/from`); ref(r.to, `/relationships/${i}/to`);
    symbolIn(r.type, IDS.relationship, 'a relationship line', `/relationships/${i}/type`);
    if (r.from === r.to) push('GN-104', `Relationship ${i + 1} (${r.type}) joins ${nameOf(r.from)} to themselves.`, `/relationships/${i}`);
  });
  for (const p of doc.people) {
    if (p?.symbol !== 'person-pet') continue;
    const owned = (doc.relationships ?? []).some(r => r?.type === 'link-pet-owner' && (r.to === p.id || r.from === p.id));
    if (!owned) push('GN-502', `The pet ${nameOf(p.id)} has no owner. Add {"from": "<owner id>", "to": "${p.id}", "type": "link-pet-owner"}.`, '/relationships');
  }
  (doc.groups ?? []).forEach((g, i) => g?.members?.forEach((m, j) => ref(m, `/groups/${i}/members/${j}`)));
  (doc.triangles ?? []).forEach((t, i) => {
    t?.members?.forEach((m, j) => ref(m, `/triangles/${i}/members/${j}`));
    if (t?.members && new Set(t.members).size !== 3) push('GN-104', `Triangle ${i + 1} needs three different people.`, `/triangles/${i}`);
  });

  // Accessibility: colour-only distinctions
  const used = symbolsUsedBy(doc);
  if ((doc.medicalStyle ?? 'classic') === 'classic') {
    const cats = new Set<string>();
    let unlabelled = 0;
    for (const p of doc.people) for (const c of p?.conditions ?? []) { cats.add(c.type); if (!c.label) unlabelled++; }
    if (cats.size > 1 && unlabelled) push('GN-501', `${cats.size} medical categories are drawn in the classic view, where they differ only by colour, and ${unlabelled} condition${unlabelled === 1 ? ' has' : 's have'} no label. Add conditions[].label so the chart reads in black and white.`, '/people');
  }
  const groupsByKey = new Map<string, string[]>();
  for (const id of used) { const k = colourOnlyKey(id); if (k) groupsByKey.set(k, [...(groupsByKey.get(k) ?? []), id]); }
  for (const ids of groupsByKey.values()) {
    if (ids.length < 2) continue;
    const unlabelled = (doc.relationships ?? []).filter(r => ids.includes(r?.type) && !r.label).length;
    if (unlabelled) push('GN-501', `${ids.join(' and ')} differ only in colour. Label those relationships (relationships[].label) so they can be told apart in print.`, '/relationships');
  }

  // Key
  if (doc.legend?.show === false) push('GN-602', 'legend.show is false. Shared or printed charts must carry a key.', '/legend/show');
  if (Array.isArray(doc.legend?.items)) {
    const listed = new Set(doc.legend!.items);
    const missing = used.filter(id => !listed.has(id));
    if (missing.length) push('GN-601', `The key leaves out ${missing.length} symbol${missing.length === 1 ? '' : 's'} the chart draws: ${missing.join(', ')}.`, '/legend/items');
  }
  if (people.size > 40) push('GN-503', `${people.size} people. The chart is valid; consider separate views per family of origin for readability.`);
  return finish(issues, used);
}

function finish(all: Issue[], used: string[]): ValidationResult {
  // A friendlier GN-103 message replaces the schema's enum error at the same path.
  const friendly = new Set(all.filter(i => i.rule === 'GN-103').map(i => i.path));
  const issues = all.filter(i => !(i.rule === 'GN-100' && friendly.has(i.path)));
  const order = { error: 0, warning: 1, info: 2 } as const;
  issues.sort((a, b) => order[a.severity] - order[b.severity]);
  const errors = issues.filter(i => i.severity === 'error').length;
  return { valid: errors === 0, errors, warnings: issues.filter(i => i.severity === 'warning').length, issues: issues.slice(0, 100), symbolsUsed: used };
}
