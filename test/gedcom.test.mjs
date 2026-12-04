// GEDCOM 7 export: structure checks on the examples and a document that covers every mapping
// in docs/gedcom-crosswalk.md.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { toGedcom7, gedcomDate, GEDCOM_EXTENSIONS } from '../lib/index.js';

/** Line grammar, level steps, pointer targets, FAM<->INDI back links, documented extension tags. */
function checkStructure(ged, name) {
  assert.ok(ged.startsWith('﻿0 HEAD\n'), `${name}: BOM + HEAD first`);
  const lines = ged.slice(1).trimEnd().split('\n');
  assert.equal(lines.at(-1), '0 TRLR', `${name}: TRLR last`);
  const xrefs = new Set(), ptrs = [], documented = new Set();
  let prev = -1, rec = null; const recs = new Map();
  for (const [i, l] of lines.entries()) {
    const m = /^(0|[1-9]\d*) (?:(@[A-Z0-9_]+@) )?([A-Z0-9_]+)(?: (.*))?$/.exec(l);
    assert.ok(m, `${name}:${i + 1} bad line ${JSON.stringify(l)}`);
    const lvl = Number(m[1]);
    assert.ok(lvl <= prev + 1, `${name}:${i + 1} level jumps`);
    prev = lvl;
    if (m[2]) { assert.ok(!xrefs.has(m[2]), `${name}: duplicate ${m[2]}`); xrefs.add(m[2]); }
    if (lvl === 0) { rec = { xref: m[2], tag: m[3], lines: [] }; if (m[2]) recs.set(m[2], rec); }
    rec.lines.push(l);
    if (lvl === 2 && m[3] === 'TAG') documented.add(m[4].split(' ')[0]);
    if (m[3].startsWith('_')) assert.ok(documented.has(m[3]), `${name}:${i + 1} undocumented ${m[3]}`);
    if (m[4] && /^@[A-Z0-9_]+@$/.test(m[4])) ptrs.push([m[4], i + 1]);
  }
  for (const [p, ln] of ptrs) assert.ok(xrefs.has(p), `${name}:${ln} dangling ${p}`);
  for (const r of recs.values()) if (r.tag === 'FAM') for (const l of r.lines) {
    const m = /^1 (HUSB|WIFE|CHIL) (@\w+@)$/.exec(l);
    if (m) assert.ok(recs.get(m[2]).lines.includes(`1 ${m[1] === 'CHIL' ? 'FAMC' : 'FAMS'} ${r.xref}`), `${name}: ${r.xref} ${m[1]} ${m[2]} lacks back link`);
  }
  return recs;
}
const block = (recs, xref) => recs.get(xref).lines.join('\n');

// Every example converts to a well-formed file.
for (const f of readdirSync(new URL('../examples/', import.meta.url)).filter(f => f.endsWith('.json'))) {
  const doc = JSON.parse(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8'));
  const recs = checkStructure(toGedcom7(doc), f);
  console.log(`ok ${f}: ${recs.size} GEDCOM records`);
}

// Dates
assert.equal(gedcomDate('1975-06-03'), '3 JUN 1975');
assert.equal(gedcomDate('1975-06'), 'JUN 1975');
assert.equal(gedcomDate('1950', 'about'), 'ABT 1950');
assert.equal(gedcomDate('1950', 'before'), 'BEF 1950');
assert.equal(gedcomDate('1950', 'estimated'), 'EST 1950');

// Every mapping
const doc = {
  format: 'genogram-json', version: '1.0', title: 'Coverage', asOf: '2026', indexPerson: 'kid1',
  people: [
    { id: 'dad', firstName: 'Sam', lastName: 'Ng', symbol: 'person-male', status: 'status-deceased', orientation: 'gay' },
    { id: 'mom', firstName: 'Ana', lastName: 'Ng', maidenName: 'Ruiz', symbol: 'person-female', birth: { date: '1950', qualifier: 'about' },
      conditions: [{ type: 'medical-depression', label: 'Depression', status: 'suspected' }], religion: [{ type: 'religion-catholic', practicing: false }],
      heritage: [{ type: 'heritage-dots', label: 'Mexican' }], immigration: 'immigration-double', notes: '@home\nsecond line' },
    { id: 'kid1', name: 'Alex', symbol: 'person-trans-male', birth: { date: '1975-06-03', place: 'Lima' }, twin: { group: 't', type: 'twins-identical' } },
    { id: 'kid2', name: 'Jo', symbol: 'person-intersex', birth: { date: '1975-06-03' }, twin: { group: 't', type: 'twins-identical' } },
    { id: 'loss', symbol: 'person-unknown', status: 'status-miscarriage', birth: { date: '1978' } },
    { id: 'ado', name: 'Bo', symbol: 'person-nonbinary', age: 30 },
    { id: 'fos', name: 'Cy', symbol: 'person-male', birth: { date: '2000' } },
    { id: 'step', name: 'Di', symbol: 'person-female', birth: { date: '1970' } },
    { id: 'rex', name: 'Rex', symbol: 'person-pet', species: 'Dog' },
  ],
  partnerships: [{ partners: ['mom', 'dad'], type: 'relationship-remarriage' }],
  children: [
    { child: 'kid1', parents: ['dad', 'mom'] }, { child: 'kid2', parents: ['dad', 'mom'] },
    { child: 'loss', parents: ['dad', 'mom'] },
    { child: 'ado', parents: ['dad', 'mom'], type: 'child-adopted', since: '1997' },
    { child: 'fos', parents: ['dad', 'mom'], type: 'child-foster', livedWith: [{ from: '2001', to: '2003' }] },
    { child: 'step', parents: ['dad'], type: 'child-step' },
  ],
  relationships: [
    { from: 'mom', to: 'kid1', type: 'emotional-close', since: '1990', until: '2000', label: 'very close' },
    { from: 'kid1', to: 'step', type: 'emotional-friendship' },
  ],
  groups: [{ type: 'annotation-household', members: ['mom', 'kid1', 'rex'], since: '2010' }],
  triangles: [{ members: ['dad', 'mom', 'kid1'] }],
};
const ged = toGedcom7(doc);
const recs = checkStructure(ged, 'coverage');
const I = id => block(recs, `@I${doc.people.findIndex(p => p.id === id) + 1}@`);
const has = (text, s) => assert.ok(text.includes(s), `expected:\n${s}\nin:\n${text}`);

has(ged, '2 TAG _OGN_SYMBOL https://genogramai.com/schemas/gedcom/v1/symbol');
has(ged, '2 TAG _DATE https://gedcom.io/terms/v7/DATE');
has(I('dad'), '1 SEX M'); has(I('dad'), '1 DEAT Y'); has(I('dad'), '1 FACT gay\n2 TYPE Sexual orientation');
has(I('mom'), '1 NAME Ana /Ng/\n2 GIVN Ana\n2 SURN Ng'); has(I('mom'), '1 NAME Ana /Ruiz/\n2 TYPE MAIDEN');
has(I('mom'), '1 BIRT\n2 DATE ABT 1950');
has(I('mom'), '1 _OGN_COND medical-depression\n2 NOTE Depression\n2 _OGN_CSTAT suspected');
has(I('mom'), '1 RELI Catholic'); has(I('mom'), '2 TYPE Non-practicing\n2 _OGN_SYMBOL religion-catholic');
has(I('mom'), '1 NATI Mexican\n2 TYPE Heritage\n2 _OGN_SYMBOL heritage-dots');
has(I('mom'), '1 IMMI Y\n2 _OGN_SYMBOL immigration-double');
has(I('mom'), '1 NOTE @@home\n2 CONT second line');
has(I('mom'), '1 ASSO @I3@\n2 ROLE OTHER\n3 PHRASE Close\n2 NOTE very close\n2 _OGN_SYMBOL emotional-close\n2 _DATE FROM 1990 TO 2000');
assert.ok(!/^1 SEX/m.test(I('kid1')), 'trans: no SEX (GEDCOM SEX is sex at birth)');
has(I('kid1'), '1 FACT Trans Male\n2 TYPE Gender identity');
has(I('kid1'), '1 BIRT\n2 DATE 3 JUN 1975\n2 PLAC Lima');
has(I('kid1'), '1 ASSO @I4@\n2 ROLE MULTIPLE\n3 PHRASE Identical twin\n2 _OGN_SYMBOL twins-identical');
has(I('kid1'), '1 ASSO @I8@\n2 ROLE FRIEND');
has(I('kid1'), '1 _OGN_SYMBOL marker-index-person');
has(I('kid2'), '1 SEX X'); has(I('kid2'), '1 ASSO @I3@\n2 ROLE MULTIPLE');
has(I('loss'), '1 EVEN\n2 TYPE Miscarriage\n2 DATE 1978'); assert.ok(!/^1 BIRT/m.test(I('loss')), 'a loss has no BIRT');
has(I('loss'), '1 _OGN_SYMBOL status-miscarriage');
has(I('ado'), '1 BIRT\n2 DATE CAL 1996\n3 PHRASE Age 30 in 2026');
has(I('ado'), '1 ADOP\n2 DATE 1997\n2 FAMC @F1@\n3 ADOP BOTH');
has(I('ado'), '1 FAMC @F1@\n2 PEDI ADOPTED\n2 _OGN_SYMBOL child-adopted');
has(I('fos'), '1 FAMC @F1@\n2 PEDI FOSTER\n2 _OGN_SYMBOL child-foster\n2 _OGN_LIVED FROM 2001 TO 2003');
has(I('step'), '1 FAMC @F2@\n2 PEDI OTHER\n3 PHRASE Step\n2 _OGN_SYMBOL child-step');
has(I('rex'), '1 FACT Dog\n2 TYPE Species'); has(I('rex'), '1 _OGN_SYMBOL person-pet');
const fam = block(recs, '@F1@');
has(fam, '1 MARR Y\n1 MARR Y\n2 TYPE Remarriage\n1 DIV Y');
has(fam, '1 HUSB @I1@\n1 WIFE @I2@'); // male partner first, as a layout hint only
assert.ok(fam.indexOf('CHIL @I8@') < 0 && fam.indexOf('CHIL @I3@') < fam.indexOf('CHIL @I7@'), 'children in birth order');
has(block(recs, '@F2@'), '1 HUSB @I1@\n1 CHIL @I8@'); // one-parent family
has(block(recs, '@G1@'), '0 @G1@ _OGN_GROUP annotation-household\n1 _OGN_MEMBER @I2@\n1 _OGN_MEMBER @I3@\n1 _OGN_MEMBER @I9@\n1 DATE FROM 2010');
has(block(recs, '@G2@'), '0 @G2@ _OGN_GROUP annotation-emotional-triangle');

// Dated couple events replace the implied ones; FACT for partner lines GEDCOM has no event for.
const d2 = toGedcom7({ format: 'genogram-json', version: '1.0',
  people: [{ id: 'a', symbol: 'person-female' }, { id: 'b', symbol: 'person-female' }, { id: 'c', symbol: 'person-male' }],
  partnerships: [
    { partners: ['a', 'b'], type: 'relationship-divorce', events: [{ type: 'married', date: '2001' }, { type: 'separated', date: '2009-04' }] },
    { partners: ['a', 'c'], type: 'relationship-cohabitation-ended' },
  ] }, { bom: false });
assert.ok(d2.includes('0 @F1@ FAM\n1 MARR\n2 DATE 2001\n1 EVEN\n2 TYPE Separation\n2 DATE APR 2009\n1 DIV Y\n1 HUSB @I1@\n1 WIFE @I2@'), d2);
assert.ok(d2.includes('0 @F2@ FAM\n1 FACT Cohabitation (ended)\n2 TYPE Relationship\n1 HUSB @I3@\n1 WIFE @I1@'), d2);

// Health data can be left out, with its schema entries.
const noHealth = toGedcom7(doc, { omitHealth: true });
assert.ok(!noHealth.includes('_OGN_COND') && !noHealth.includes('_OGN_CSTAT'));
checkStructure(noHealth, 'omitHealth');

// Extension definitions: one YAML per tag, served at its URI.
assert.deepEqual(GEDCOM_EXTENSIONS.map(e => e.tag), ['_OGN_SYMBOL', '_OGN_COND', '_OGN_CSTAT', '_OGN_GROUP', '_OGN_MEMBER', '_OGN_LIVED']);
for (const e of GEDCOM_EXTENSIONS) {
  assert.ok(e.yaml.startsWith('%YAML 1.2\n---\n') && e.yaml.endsWith('...\n'));
  assert.ok(e.yaml.includes(`uri: ${e.uri}\n`) && e.yaml.includes(`  - ${e.tag}\n`));
  const file = readFileSync(new URL(`../gedcom/${e.name}.yaml`, import.meta.url), 'utf8');
  assert.equal(file, e.yaml, `gedcom/${e.name}.yaml is stale: run npm run sync`);
}
console.log('gedcom tests passed');
