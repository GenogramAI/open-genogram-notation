// Smoke test: validate and render every example, plus basic dataset/schema checks.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { dataset, GENOGRAM_SCHEMA, validateGenogram, renderGenogram, specMarkdown, NON_AFFILIATION } from '../lib/index.js';

assert.equal(dataset.symbols.length, 177);
assert.equal(GENOGRAM_SCHEMA.$id, 'https://genogramai.com/schemas/genogram/v1.json');
assert.ok(specMarkdown().includes(NON_AFFILIATION));

mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
for (const f of readdirSync(new URL('../examples/', import.meta.url)).filter(f => f.endsWith('.json'))) {
  const doc = JSON.parse(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8'));
  const v = validateGenogram(doc);
  assert.equal(v.errors, 0, `${f}: ${JSON.stringify(v.issues.filter(i => i.severity === 'error'))}`);
  const r = renderGenogram(doc);
  assert.match(r.svg, /^<svg[\s>]/);
  assert.ok(r.people > 0 && r.width > 0 && r.height > 0);
  writeFileSync(new URL(`./out/${f.replace(/\.json$/, '.svg')}`, import.meta.url), r.svg);
  console.log(`ok ${f}: ${r.people} people, ${r.width}x${r.height}, ${r.symbolsUsed.length} symbols, ${v.warnings} warnings, ${r.svg.length} bytes`);
}
console.log('all tests passed');
