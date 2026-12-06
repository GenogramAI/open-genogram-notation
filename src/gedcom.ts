/**
 * Genogram JSON 1.0 -> FamilySearch GEDCOM 7.0.
 *
 * Follows the crosswalk in docs/gedcom-crosswalk.md of the open-genogram-notation repo
 * (https://github.com/GenogramAI/open-genogram-notation/blob/main/docs/gedcom-crosswalk.md).
 * Standard GEDCOM structures carry everything GEDCOM can express (names, sex at birth, births,
 * deaths, couples, children and pedigree, adoption, twins, associations). What GEDCOM has no
 * structure for (genogram symbol ids, medical conditions, households, emotional triangles,
 * lived-with periods) goes into the documented extension tags below, each mapped to a URI in
 * HEAD.SCHMA and described by a YAML file served at that URI
 * (https://gedcom.io/terms/format).
 */
import { SYMBOL_BY_ID, NOTATION_VERSION, dateNum, type GenogramDoc, type GPerson, type GPartnership, type GChild, type GDate } from './format.js';

export const GEDCOM_EXT_BASE = 'https://genogramai.com/schemas/gedcom/v1/';

export interface GedcomExtension {
  tag: string;
  /** Last URI segment: the YAML file is served at GEDCOM_EXT_BASE + name. */
  name: string;
  uri: string;
  yaml: string;
}

const STR = 'http://www.w3.org/2001/XMLSchema#string';
const G7 = 'https://gedcom.io/terms/v7/';
const uri = (name: string) => GEDCOM_EXT_BASE + name;

function yamlDoc(o: {
  tag: string; name: string; label: string; spec: string[]; payload: string | null;
  sub: Record<string, string>; sup: Record<string, string>;
}): string {
  const q = (s: string) => `"${s}"`;
  const map = (m: Record<string, string>) =>
    Object.keys(m).length ? '\n' + Object.entries(m).map(([k, v]) => `  ${q(k)}: ${q(v)}`).join('\n') : ' {}';
  const spec = o.spec.map(s => s.includes('\n') || s.length > 70
    ? `  - |\n${s.split('\n').map(l => (l ? '    ' + l : '')).join('\n')}`
    : `  - ${s}`).join('\n');
  return `%YAML 1.2
---
lang: en-US

type: structure

uri: ${uri(o.name)}

extension tags:
  - ${o.tag}

specification:
${spec}

label: '${o.label}'

payload: ${o.payload === null ? 'null' : o.payload.startsWith('@') ? q(o.payload) : o.payload}

substructures:${map(o.sub)}

superstructures:${map(o.sup)}

documentation:
  - https://github.com/GenogramAI/open-genogram-notation/blob/main/docs/gedcom-crosswalk.md

change controller: GenogramAI (https://genogramai.com)

used by:
  - https://github.com/GenogramAI/open-genogram-notation

contact: support@genogramai.com
...
`;
}

const DEFS = [
  {
    tag: '_OGN_SYMBOL', name: 'symbol', label: 'Genogram symbol',
    spec: [
      'Genogram symbol',
      `The stable id of an Open Genogram Notation 1.0 symbol (https://genogramai.com/notation/v1)
that says how the superstructure is drawn on a genogram, for example person-trans-male,
status-miscarriage, relationship-cohabitation, child-foster, twins-identical, emotional-close,
heritage-dots or religion-catholic. The full list of ids is the symbol dataset at
https://genogramai.com/genogram-symbols.json. Each id belongs to exactly one category, so an
individual may carry several of these structures (for example its person symbol, its life
status and marker-index-person) without ambiguity.

The id only adds drawing detail. Where a standard structure states the same fact (SEX, DEAT,
MARR, DIV, ANUL, ENGA, PEDI, ADOP, ASSO.ROLE), the standard structure takes priority and an
application that changes it should update or drop this structure.`,
    ],
    payload: STR, sub: {},
    sup: {
      [G7 + 'record-INDI']: '{0:M}', [G7 + 'record-FAM']: '{0:1}', [G7 + 'INDI-FAMC']: '{0:1}',
      [G7 + 'ASSO']: '{0:1}', [G7 + 'NATI']: '{0:1}', [G7 + 'INDI-RELI']: '{0:1}',
      [G7 + 'EDUC']: '{0:1}', [G7 + 'CAST']: '{0:1}', [G7 + 'IMMI']: '{0:1}',
    },
  },
  {
    tag: '_OGN_COND', name: 'condition', label: 'Health condition',
    spec: [
      'Health condition',
      `A health condition of the individual as recorded on a genogram. The payload is an Open
Genogram Notation medical category id (medical-heart, medical-cancer, medical-diabetes,
medical-mental-health, medical-substance, medical-alcohol, medical-depression and so on; see
https://genogramai.com/genogram-symbols.json). A NOTE substructure gives the condition as
written (for example "Type 2 diabetes"). _OGN_CSTAT gives its status.

Health data is sensitive. Applications should let users leave this structure out when they
export, and should consider RESN CONFIDENTIAL on the individual record.`,
    ],
    payload: STR,
    sub: { [G7 + 'NOTE']: '{0:M}', [uri('condition-status')]: '{0:1}' },
    sup: { [G7 + 'record-INDI']: '{0:M}' },
  },
  {
    tag: '_OGN_CSTAT', name: 'condition-status', label: 'Health condition status',
    spec: [
      'Health condition status',
      `The status of a health condition: active (the default when this structure is absent),
recovery (in recovery or remission) or suspected (suspected but not diagnosed).`,
    ],
    payload: STR, sub: {},
    sup: { [uri('condition')]: '{0:1}' },
  },
  {
    tag: '_OGN_GROUP', name: 'group', label: 'Genogram group',
    spec: [
      'Genogram group',
      `A record for a set of individuals that a genogram outlines together. The payload is an
Open Genogram Notation id: annotation-household (people who live together),
annotation-temporary-household (a temporary living arrangement such as a foster placement) or
annotation-emotional-triangle (three people caught in one emotional pattern, a Bowen triangle,
which has exactly 3 members). _OGN_MEMBER points to each member. An optional DATE substructure
(a DatePeriod such as FROM 1990 TO 1998) gives when the group existed, and NOTE gives its label.`,
    ],
    payload: STR,
    sub: { [uri('member')]: '{1:M}', [G7 + 'DATE']: '{0:1}', [G7 + 'NOTE']: '{0:M}' },
    sup: {},
  },
  {
    tag: '_OGN_MEMBER', name: 'member', label: 'Group member',
    spec: ['Group member', 'An individual who belongs to the group of the superstructure.'],
    payload: `@<${G7}record-INDI>@`, sub: {},
    sup: { [uri('group')]: '{1:M}' },
  },
  {
    tag: '_OGN_LIVED', name: 'lived-with', label: 'Lived with',
    spec: [
      'Lived with',
      `A period during which the child lived with the family pointed to by the superstructure,
as a DatePeriod (for example FROM 1985 TO 1992). Repeated for separate periods. This records
residence, not the legal or biological link, which PEDI and ADOP describe.`,
    ],
    payload: `${G7}type-Date#period`, sub: {},
    sup: { [G7 + 'INDI-FAMC']: '{0:M}' },
  },
] as const;

export const GEDCOM_EXTENSIONS: GedcomExtension[] = DEFS.map(d => ({
  tag: d.tag, name: d.name, uri: uri(d.name),
  yaml: yamlDoc({ ...d, spec: [...d.spec], sub: { ...d.sub }, sup: { ...d.sup } }),
}));

/** Documented relocation of the standard DATE structure (GEDCOM 7.0 section 1.5, the spec's own _DATE example). */
const RELOCATED_DATE = { tag: '_DATE', uri: G7 + 'DATE' };

// ---------------------------------------------------------------------------------------------
// Converter

export interface GedcomOptions {
  /** Leave out _OGN_COND (health data). Default false. */
  omitHealth?: boolean;
  /** Prefix the output with U+FEFF, as GEDCOM 7.0 recommends. Default true. */
  bom?: boolean;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const QUAL: Record<string, string> = { about: 'ABT', before: 'BEF', after: 'AFT', estimated: 'EST' };

/** "1975-06-03" -> "3 JUN 1975"; "1975-06" -> "JUN 1975"; "1975" -> "1975". */
export function gedcomDate(d: GDate, qualifier?: string): string {
  const [y, m, day] = d.split('-');
  const core = [day ? String(Number(day)) : '', m ? MONTHS[Number(m) - 1] : '', y].filter(Boolean).join(' ');
  return qualifier && QUAL[qualifier] ? `${QUAL[qualifier]} ${core}` : core;
}

export function gedcomPeriod(from?: GDate, to?: GDate): string {
  if (from && to) return `FROM ${gedcomDate(from)} TO ${gedcomDate(to)}`;
  if (from) return `FROM ${gedcomDate(from)}`;
  return to ? `TO ${gedcomDate(to)}` : '';
}

/** Symbol name without its category prefix ("Religion: Catholic" -> "Catholic"). */
const symName = (id: string) => (SYMBOL_BY_ID.get(id)?.name ?? id).replace(/^(Religion|Social class|Education): /, '');

const SEX: Record<string, string> = { 'person-male': 'M', 'person-female': 'F', 'person-intersex': 'X', 'person-unknown': 'U' };
const GENDER_IDENTITY = new Set(['person-trans-male', 'person-trans-female', 'person-nonbinary', 'person-other']);
const LOSS_TYPE: Record<string, string> = {
  'status-pregnancy': 'Pregnancy', 'status-miscarriage': 'Miscarriage',
  'status-abortion': 'Induced abortion', 'status-stillbirth': 'Stillbirth',
};
const PEDI: Record<string, [string, string?]> = {
  'child-biological': ['BIRTH'], 'child-adopted': ['ADOPTED'], 'child-foster': ['FOSTER'],
  'child-step': ['OTHER', 'Step'], 'child-surrogate': ['OTHER', 'Surrogacy'],
  'child-sperm-donor': ['OTHER', 'Sperm donor'], 'child-egg-donor': ['OTHER', 'Egg donor'],
};
// Family events a partner line implies when the document gives no dated event for them.
type FamEv = { tag: string; type?: string };
const IMPLIED: Record<string, FamEv[]> = {
  'relationship-marriage': [{ tag: 'MARR' }],
  'relationship-remarriage': [{ tag: 'MARR' }, { tag: 'DIV' }, { tag: 'MARR', type: 'Remarriage' }],
  'relationship-divorce': [{ tag: 'MARR' }, { tag: 'DIV' }],
  'relationship-separation': [{ tag: 'MARR' }, { tag: 'EVEN', type: 'Separation' }],
  'relationship-annulment': [{ tag: 'MARR' }, { tag: 'ANUL' }],
  'relationship-widowed': [{ tag: 'MARR' }],
  'relationship-reconciled': [{ tag: 'MARR' }, { tag: 'EVEN', type: 'Separation' }, { tag: 'EVEN', type: 'Reconciliation' }],
  'relationship-affair-married': [{ tag: 'MARR' }],
  'relationship-engagement': [{ tag: 'ENGA' }],
  'relationship-engagement-ended': [{ tag: 'ENGA' }],
};
// Partner lines fully stated by the implied events; every other type also gets FAM.FACT.
const FULLY_STATED = new Set([
  'relationship-marriage', 'relationship-remarriage', 'relationship-divorce', 'relationship-separation',
  'relationship-annulment', 'relationship-widowed', 'relationship-reconciled', 'relationship-engagement',
]);
const COUPLE_EVENT: Record<string, FamEv> = {
  married: { tag: 'MARR' }, remarried: { tag: 'MARR', type: 'Remarriage' }, divorced: { tag: 'DIV' },
  separated: { tag: 'EVEN', type: 'Separation' }, reconciled: { tag: 'EVEN', type: 'Reconciliation' },
  widowed: { tag: 'EVEN', type: 'Widowhood' }, affair_start: { tag: 'EVEN', type: 'Affair began' },
  affair_end: { tag: 'EVEN', type: 'Affair ended' },
};
const ROLE: Record<string, [string, string?]> = { 'emotional-friendship': ['FRIEND'] };

const POINTER_TAGS = new Set(['FAMC', 'FAMS', 'HUSB', 'WIFE', 'CHIL', 'ASSO', '_OGN_MEMBER']);

class Writer {
  lines: string[] = [];
  /** One GEDCOM line; multi-line text becomes CONT lines, a leading @ is doubled. */
  add(level: number, tag: string, value?: string, xref?: string) {
    const head = `${level}${xref ? ` ${xref}` : ''} ${tag}`;
    if (value === undefined || value === '') { this.lines.push(head); return; }
    if (POINTER_TAGS.has(tag)) { this.lines.push(`${head} ${value}`); return; }
    const esc = (s: string) => (s.startsWith('@') ? '@' + s : s);
    const parts = value.split(/\r\n|\r|\n/);
    this.lines.push(`${head} ${esc(parts[0])}`);
    for (const p of parts.slice(1)) this.lines.push(`${level + 1} CONT${p ? ' ' + esc(p) : ''}`);
  }
}

const isMaleish = (p?: GPerson) => p?.symbol === 'person-male' || p?.symbol === 'person-trans-male';

/** Converts a Genogram JSON 1.0 document to a GEDCOM 7.0 data stream. */
export function toGedcom7(doc: GenogramDoc, opts: GedcomOptions = {}): string {
  const people = doc.people;
  const byId = new Map(people.map(p => [p.id, p]));
  const indi = new Map(people.map((p, i) => [p.id, `@I${i + 1}@`]));

  // Families: one per partnership, plus one per single parent with children.
  interface Fam { xref: string; husb?: string; wife?: string; p?: GPartnership; children: GChild[] }
  const fams: Fam[] = [];
  const famByPair = new Map<string, Fam>();
  const pairKey = (ids: string[]) => [...ids].sort().join('\u0000');
  const newFam = (partners: string[], p?: GPartnership): Fam => {
    let [a, b] = partners;
    if (b !== undefined && isMaleish(byId.get(b)) && !isMaleish(byId.get(a))) [a, b] = [b, a];
    const f: Fam = { xref: `@F${fams.length + 1}@`, children: [], p };
    if (b === undefined) { if (isMaleish(byId.get(a))) f.husb = a; else f.wife = a; }
    else { f.husb = a; f.wife = b; }
    fams.push(f); famByPair.set(pairKey(partners), f);
    return f;
  };
  for (const p of doc.partnerships ?? []) if (!famByPair.has(pairKey(p.partners))) newFam(p.partners, p);
  for (const c of doc.children ?? []) (famByPair.get(pairKey(c.parents)) ?? newFam(c.parents)).children.push(c);

  const famcOf = new Map<string, { fam: Fam; link: GChild }[]>();
  const famsOf = new Map<string, Fam[]>();
  for (const f of fams) {
    for (const id of [f.husb, f.wife]) if (id) famsOf.set(id, [...(famsOf.get(id) ?? []), f]);
    for (const c of f.children) famcOf.set(c.child, [...(famcOf.get(c.child) ?? []), { fam: f, link: c }]);
  }

  const w = new Writer();
  const ext = opts.omitHealth ? GEDCOM_EXTENSIONS.filter(e => e.tag !== '_OGN_COND' && e.tag !== '_OGN_CSTAT') : GEDCOM_EXTENSIONS;

  // Header
  w.add(0, 'HEAD');
  w.add(1, 'GEDC'); w.add(2, 'VERS', '7.0');
  w.add(1, 'SCHMA');
  for (const e of ext) w.add(2, 'TAG', `${e.tag} ${e.uri}`);
  w.add(2, 'TAG', `${RELOCATED_DATE.tag} ${RELOCATED_DATE.uri}`);
  w.add(1, 'SOUR', 'https://github.com/GenogramAI/open-genogram-notation');
  w.add(2, 'VERS', NOTATION_VERSION);
  w.add(2, 'NAME', 'genogram-notation (Genogram JSON to GEDCOM 7 converter)');
  const headNote = [
    doc.title, doc.description,
    doc.asOf ? `The genogram describes the family as of ${doc.asOf}.` : '',
    'Converted from Genogram JSON 1.0 (https://genogramai.com/schemas/genogram/v1.json).',
  ].filter(Boolean).join('\n');
  w.add(1, 'NOTE', headNote);

  // Twins: ASSO ROLE MULTIPLE between every pair in a twin group.
  const twinGroups = new Map<string, GPerson[]>();
  for (const p of people) if (p.twin) twinGroups.set(p.twin.group, [...(twinGroups.get(p.twin.group) ?? []), p]);

  for (const p of people) {
    w.add(0, 'INDI', undefined, indi.get(p.id));
    // Names
    if (p.firstName || p.lastName) {
      w.add(1, 'NAME', `${p.firstName ?? ''} /${p.lastName ?? ''}/`.trim());
      if (p.firstName) w.add(2, 'GIVN', p.firstName);
      if (p.lastName) w.add(2, 'SURN', p.lastName);
      if (p.nickname) w.add(2, 'NICK', p.nickname);
    } else if (p.name) {
      w.add(1, 'NAME', p.name);
      if (p.nickname) w.add(2, 'NICK', p.nickname);
    }
    if (p.maidenName) {
      w.add(1, 'NAME', `${p.firstName ?? ''} /${p.maidenName}/`.trim());
      w.add(2, 'TYPE', 'MAIDEN');
      if (p.firstName) w.add(2, 'GIVN', p.firstName);
      w.add(2, 'SURN', p.maidenName);
    }
    if (SEX[p.symbol]) w.add(1, 'SEX', SEX[p.symbol]);

    // Attributes
    if (GENDER_IDENTITY.has(p.symbol)) { w.add(1, 'FACT', symName(p.symbol)); w.add(2, 'TYPE', 'Gender identity'); }
    if (p.orientation) { w.add(1, 'FACT', p.orientation); w.add(2, 'TYPE', 'Sexual orientation'); }
    if (p.symbol === 'person-pet') { w.add(1, 'FACT', p.species ?? 'Pet'); w.add(2, 'TYPE', 'Species'); }
    if (p.occupation) w.add(1, 'OCCU', p.occupation);
    if (p.education) { w.add(1, 'EDUC', symName(p.education)); w.add(2, '_OGN_SYMBOL', p.education); }
    if (p.socialClass) { w.add(1, 'CAST', symName(p.socialClass)); w.add(2, 'TYPE', 'Social class'); w.add(2, '_OGN_SYMBOL', p.socialClass); }
    for (const h of p.heritage ?? []) { w.add(1, 'NATI', h.label); w.add(2, 'TYPE', 'Heritage'); w.add(2, '_OGN_SYMBOL', h.type); }
    for (const r of p.religion ?? []) {
      w.add(1, 'RELI', r.detail ?? symName(r.type));
      if (r.practicing !== undefined) w.add(2, 'TYPE', r.practicing ? 'Practicing' : 'Non-practicing');
      w.add(2, '_OGN_SYMBOL', r.type);
    }
    if (p.location) { w.add(1, 'RESI'); w.add(2, 'PLAC', p.location); }
    if (p.childless) w.add(1, 'NCHI', '0');

    // Events
    const status = p.status ?? 'status-alive';
    const loss = LOSS_TYPE[status];
    if (loss) {
      w.add(1, 'EVEN'); w.add(2, 'TYPE', loss);
      if (p.birth?.date) w.add(2, 'DATE', gedcomDate(p.birth.date, p.birth.qualifier));
      if (p.birth?.place) w.add(2, 'PLAC', p.birth.place);
    } else if (p.birth?.date || p.birth?.place) {
      w.add(1, 'BIRT');
      if (p.birth.date) w.add(2, 'DATE', gedcomDate(p.birth.date, p.birth.qualifier));
      if (p.birth.place) w.add(2, 'PLAC', p.birth.place);
    } else if (p.age !== undefined && doc.asOf && status !== 'status-deceased') {
      const y = Number(doc.asOf.slice(0, 4)) - p.age;
      w.add(1, 'BIRT'); w.add(2, 'DATE', `CAL ${y}`); w.add(3, 'PHRASE', `Age ${p.age} in ${doc.asOf}`);
    }
    if (status === 'status-deceased' || p.death) {
      const d = p.death ?? {};
      const age = d.age ?? (status === 'status-deceased' && !p.birth?.date ? p.age : undefined);
      const hasDetail = d.date || d.place || d.cause || age !== undefined;
      w.add(1, 'DEAT', hasDetail ? undefined : 'Y');
      if (d.date) w.add(2, 'DATE', gedcomDate(d.date, d.qualifier));
      if (d.place) w.add(2, 'PLAC', d.place);
      if (d.cause) w.add(2, 'CAUS', d.cause);
      if (age !== undefined) w.add(2, 'AGE', `${age}y`);
    }
    if (p.immigration === 'immigration-double') { w.add(1, 'IMMI', 'Y'); w.add(2, '_OGN_SYMBOL', p.immigration); }
    for (const { fam, link } of famcOf.get(p.id) ?? []) {
      if (link.type !== 'child-adopted') continue;
      w.add(1, 'ADOP');
      if (link.since) w.add(2, 'DATE', gedcomDate(link.since));
      w.add(2, 'FAMC', fam.xref);
      w.add(3, 'ADOP', fam.husb && fam.wife ? 'BOTH' : fam.husb ? 'HUSB' : 'WIFE');
    }

    // Family links
    for (const { fam, link } of famcOf.get(p.id) ?? []) {
      const type = link.type ?? 'child-biological';
      const [pedi, phrase] = PEDI[type] ?? ['OTHER', symName(type)];
      w.add(1, 'FAMC', fam.xref);
      w.add(2, 'PEDI', pedi);
      if (phrase) w.add(3, 'PHRASE', phrase);
      w.add(2, '_OGN_SYMBOL', type);
      if (link.since && type !== 'child-adopted') w.add(2, '_DATE', gedcomPeriod(link.since));
      for (const lw of link.livedWith ?? []) {
        const per = gedcomPeriod(lw.from, lw.to);
        if (per) w.add(2, '_OGN_LIVED', per);
      }
    }
    for (const f of famsOf.get(p.id) ?? []) w.add(1, 'FAMS', f.xref);

    // Associations: twins, then emotional relationships and family links from this person.
    for (const t of p.twin ? twinGroups.get(p.twin.group) ?? [] : []) {
      if (t.id === p.id) continue;
      w.add(1, 'ASSO', indi.get(t.id));
      w.add(2, 'ROLE', 'MULTIPLE');
      w.add(3, 'PHRASE', p.twin!.type === 'twins-identical' ? 'Identical twin' : 'Fraternal twin');
      w.add(2, '_OGN_SYMBOL', p.twin!.type);
    }
    for (const r of doc.relationships ?? []) {
      if (r.from !== p.id || !indi.has(r.to)) continue;
      const [role, phrase] = ROLE[r.type] ?? ['OTHER', symName(r.type)];
      w.add(1, 'ASSO', indi.get(r.to));
      w.add(2, 'ROLE', role);
      if (phrase) w.add(3, 'PHRASE', phrase);
      if (r.label) w.add(2, 'NOTE', r.label);
      w.add(2, '_OGN_SYMBOL', r.type);
      const per = gedcomPeriod(r.since, r.until);
      if (per) w.add(2, '_DATE', per);
    }

    if (p.notes) w.add(1, 'NOTE', p.notes);
    w.add(1, 'REFN', p.id); w.add(2, 'TYPE', 'Genogram JSON id');

    // Genogram-only detail
    w.add(1, '_OGN_SYMBOL', p.symbol);
    if (status !== 'status-alive') w.add(1, '_OGN_SYMBOL', status);
    if (doc.indexPerson === p.id) w.add(1, '_OGN_SYMBOL', 'marker-index-person');
    if (p.immigration === 'immigration-single') w.add(1, '_OGN_SYMBOL', p.immigration);
    if (!opts.omitHealth) for (const c of p.conditions ?? []) {
      w.add(1, '_OGN_COND', c.type);
      if (c.label) w.add(2, 'NOTE', c.label);
      if (c.status && c.status !== 'active') w.add(2, '_OGN_CSTAT', c.status);
    }
  }

  for (const f of fams) {
    w.add(0, 'FAM', undefined, f.xref);
    const p = f.p;
    if (p) {
      const emitted: FamEv[] = [];
      const emit = (e: FamEv, date?: string, qualifier?: string) => {
        w.add(1, e.tag, date || e.tag === 'EVEN' ? undefined : 'Y');
        if (e.type) w.add(2, 'TYPE', e.type);
        if (date) w.add(2, 'DATE', gedcomDate(date, qualifier));
        emitted.push(e);
      };
      for (const ev of p.events ?? []) emit(COUPLE_EVENT[ev.type], ev.date, ev.qualifier);
      // Implied events the dated ones do not already cover (compare counts per tag + TYPE).
      const key = (e: FamEv) => `${e.tag}|${e.type ?? ''}`;
      const need = new Map<string, { e: FamEv; n: number }>();
      for (const e of IMPLIED[p.type] ?? []) {
        const k = e.tag === 'MARR' ? 'MARR|*' : key(e);
        need.set(k, { e: need.get(k)?.e ?? e, n: (need.get(k)?.n ?? 0) + 1 });
      }
      for (const [k, { e, n }] of need) {
        const have = emitted.filter(x => (k === 'MARR|*' ? x.tag === 'MARR' : key(x) === k)).length;
        for (let i = have; i < n; i++) emit(i > 0 && e.tag === 'MARR' ? { tag: 'MARR', type: 'Remarriage' } : e);
      }
      if (!FULLY_STATED.has(p.type)) { w.add(1, 'FACT', symName(p.type)); w.add(2, 'TYPE', 'Relationship'); }
    }
    if (f.husb) w.add(1, 'HUSB', indi.get(f.husb));
    if (f.wife) w.add(1, 'WIFE', indi.get(f.wife));
    const kids = [...f.children].sort((a, b) =>
      (dateNum(byId.get(a.child)?.birth?.date) ?? Infinity) - (dateNum(byId.get(b.child)?.birth?.date) ?? Infinity));
    for (const c of kids) w.add(1, 'CHIL', indi.get(c.child));
    if (p?.label) w.add(1, 'NOTE', p.label);
    if (p) w.add(1, '_OGN_SYMBOL', p.type);
  }

  let g = 0;
  for (const grp of doc.groups ?? []) {
    w.add(0, '_OGN_GROUP', grp.type, `@G${++g}@`);
    for (const m of grp.members) if (indi.has(m)) w.add(1, '_OGN_MEMBER', indi.get(m));
    const per = gedcomPeriod(grp.since, grp.until);
    if (per) w.add(1, 'DATE', per);
    if (grp.label) w.add(1, 'NOTE', grp.label);
  }
  for (const t of doc.triangles ?? []) {
    w.add(0, '_OGN_GROUP', 'annotation-emotional-triangle', `@G${++g}@`);
    for (const m of t.members) if (indi.has(m)) w.add(1, '_OGN_MEMBER', indi.get(m));
    if (t.label) w.add(1, 'NOTE', t.label);
  }

  w.add(0, 'TRLR');
  return (opts.bom === false ? '' : '﻿') + w.lines.join('\n') + '\n';
}
