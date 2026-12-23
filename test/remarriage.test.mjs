// Two sets of grandparents over a remarriage: each couple's children keep a line of their own.
import { renderGenogram } from '../lib/index.js';
const p = (id, s) => ({ id, name: id.toUpperCase(), symbol: `person-${s}` });
const doc = {
  format: 'genogram-json', version: '1.0', indexPerson: 'h',
  people: [p('a', 'male'), p('b', 'female'), p('c', 'male'), p('d', 'female'), p('e', 'male'), p('f', 'female'), p('g', 'male'), p('h', 'female'), p('i', 'female'), p('j', 'male')],
  partnerships: [['a', 'b'], ['c', 'd'], ['e', 'f'], ['e', 'i']].map((partners, n) => ({ partners, type: n === 2 ? 'relationship-divorce' : 'relationship-marriage' })),
  children: [['e', 'a', 'b'], ['g', 'a', 'b'], ['f', 'c', 'd'], ['h', 'e', 'f'], ['j', 'e', 'i']].map(([child, ...parents]) => ({ child, parents })),
};
// couple lines are drawn at y=0 inside their own group, so y1 > 0 leaves the sibling lines
const flat = [...renderGenogram(doc, { legend: false }).svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"[^>]*stroke-width="1.5"/g)]
  .map(m => m.slice(1).map(Number)).filter(([x1, y1, x2, y2]) => y1 > 0 && y1 === y2 && Math.abs(x1 - x2) > 40);
if (flat.length < 2) throw Error(`expected two sibling lines, found ${flat.length}`);
for (const a of flat) for (const b of flat)
  if (a !== b && Math.abs(a[1] - b[1]) < 3 && Math.min(a[0], a[2]) < Math.max(b[0], b[2]) && Math.min(b[0], b[2]) < Math.max(a[0], a[2])) throw Error('two families share one sibling line');
console.log('ok remarriage: each family has its own line');
