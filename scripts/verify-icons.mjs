#!/usr/bin/env node
// Re-imports icons/svg the way Iconify imports a source folder (@iconify/tools: importDirectory,
// cleanupSVG, parseColors -> currentColor, runSVGO) and fails on any error, any colour other
// than currentColor, a non-48x48 grid, or a mismatch with icons/ogn.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { importDirectory, cleanupSVG, parseColors, runSVGO, isEmptyColor } from '@iconify/tools';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconSet = await importDirectory(path.join(ROOT, 'icons/svg'), { prefix: 'ogn' });
const errors = [];
let n = 0;
iconSet.forEachSync((name, type) => {
  if (type !== 'icon') return;
  n++;
  try {
    const svg = iconSet.toSVG(name);
    if (!svg) throw new Error('cannot export');
    cleanupSVG(svg);
    parseColors(svg, {
      defaultColor: 'currentColor',
      callback: (_attr, colorStr, color) => {
        if (!color) throw new Error('unknown colour ' + colorStr);
        if (isEmptyColor(color) || colorStr === 'currentColor') return colorStr;
        throw new Error('colour ' + colorStr);
      },
    });
    runSVGO(svg);
    const { width, height, left, top } = svg.viewBox;
    if (width !== 48 || height !== 48 || left !== 0 || top !== 0) throw new Error(`viewBox ${left} ${top} ${width} ${height}`);
    iconSet.fromSVG(name, svg);
  } catch (e) {
    errors.push(`${name}: ${e.message}`);
  }
});
const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'icons/ogn.json'), 'utf8'));
const inJson = Object.keys(json.icons).sort().join();
const inDir = iconSet.list().sort().join();
if (inJson !== inDir) errors.push('icons/ogn.json and icons/svg list different icons');
for (const [a, { parent }] of Object.entries(json.aliases || {})) if (!json.icons[parent]) errors.push(`alias ${a} -> missing ${parent}`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`ok: ${n} icons import cleanly (cleanupSVG, parseColors -> currentColor, runSVGO), 48x48, ${Object.keys(json.aliases || {}).length} aliases resolve`);
