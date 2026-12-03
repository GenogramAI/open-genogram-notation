/**
 * The Open Genogram Notation spec as Markdown, generated from spec.ts, format.ts and the
 * symbol dataset. Served as the MCP resource genogram://notation and /notation.md, and copied
 * into the open-source package as SPEC.md.
 */
import { NOTATION_VERSION, NOTATION_DATE, NOTATION_V1_URL, SCHEMA_URL, SYMBOL_LIST } from './format.js';
import {
  SPEC_TITLE, CONFORMANCE, LAYOUT_RULES, ACCESSIBILITY_RULES, KEY_RULES, LINT_RULES, VERSIONING, CHANGELOG,
  CROSSWALK, CITATION, NON_AFFILIATION, LICENSE_URL, ATTRIBUTION_TEXT, CORE_IDS, EXTENDED_IDS,
} from './spec.js';
import { APP_MAPPING } from './mapping.js';

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function specMarkdown(): string {
  const cats = [...new Set(SYMBOL_LIST.map(s => s.category))];
  return `# ${SPEC_TITLE} ${NOTATION_VERSION}

- Version: ${NOTATION_VERSION} (${NOTATION_DATE})
- Permalink: ${NOTATION_V1_URL}
- Symbol dataset: https://genogramai.com/genogram-symbols.json (${SYMBOL_LIST.length} symbols)
- Genogram JSON schema: ${SCHEMA_URL}
- MCP server: https://genogramai.com/api/mcp
- License: CC BY 4.0 (${LICENSE_URL}). Attribution: "${ATTRIBUTION_TEXT}"

${SPEC_TITLE} is an open standard for drawing genograms: stable ids for every symbol and line, two conformance levels, layout, accessibility and key rules, and Genogram JSON, an interchange format for a whole genogram.

${NON_AFFILIATION}

## 1. Conformance levels

${CONFORMANCE.map(c => `### ${c.level}\n\n${c.summary}\n\nCovers: ${c.covers}`).join('\n\n')}

Core symbols: ${CORE_IDS.length}. Extended symbols: ${EXTENDED_IDS.length}.

## 2. Symbols

Every symbol has a stable id. Categories: ${cats.map(c => `\`${c}\` (${SYMBOL_LIST.filter(s => s.category === c).length})`).join(', ')}.

## 3. Layout and drawing rules

${LAYOUT_RULES.map(r => `- **${r.id}. ${r.title}.** ${r.text}`).join('\n')}

## 4. Accessibility rules

${ACCESSIBILITY_RULES.map(r => `- **${r.id}. ${r.title}.** ${r.text}`).join('\n')}

## 5. Key (legend) rules

${KEY_RULES.map(r => `- **${r.id}. ${r.title}.** ${r.text}`).join('\n')}

## 6. Genogram JSON 1.0

A document is a JSON object with \`"format": "genogram-json"\`, \`"version": "1.0"\` and a \`people\` array. Every symbol field holds a symbol id from section 9. Schema: ${SCHEMA_URL} (JSON Schema draft 2020-12).

| Field | Holds |
|---|---|
| people[] | id, name, symbol (person-*), status (status-*), birth, death, age, orientation, conditions[], heritage[], religion[], socialClass, education, immigration, twin, layout hints |
| partnerships[] | partners [a, b], type (partner line id), events[] (married, separated, divorced, reconciled, remarried, widowed, affair_start, affair_end) |
| children[] | child, parents (one, or two who are partners), type (child-*), since, livedWith[] |
| relationships[] | from, to, type (emotional-* or link-*), label. Directed lines point at "to". |
| groups[] | households: type, members[] |
| triangles[] | three members |
| indexPerson, asOf, medicalStyle, legend, extensions | document settings |

Dates are "YYYY", "YYYY-MM" or "YYYY-MM-DD" with an optional qualifier (about, before, after, estimated). Unknown data goes in \`extensions\`, namespaced by reverse domain.

### Mapping to the GenogramAI data model

| Genogram JSON | GenogramAI | Note |
|---|---|---|
${APP_MAPPING.map(m => `| ${cell(m.json)} | ${cell(m.app)} | ${cell(m.note ?? '')} |`).join('\n')}

## 7. Conformance checks

| Id | Severity | Check |
|---|---|---|
${LINT_RULES.map(r => `| ${r.id} | ${r.severity} | **${r.title}.** ${cell(r.text)} |`).join('\n')}

## 8. Versioning and deprecation

${VERSIONING.map(v => `- ${v}`).join('\n')}

### Changelog

${CHANGELOG.map(c => `- **${c.version}** (${c.date}): ${c.notes}`).join('\n')}

## 9. Crosswalk

Classic names are descriptive. NSGC equivalents refer to the NSGC standardized pedigree nomenclature (Bennett et al. 2008, updated 2022); an empty cell means pedigrees have no equivalent.

| Id | GenogramAI editor | Level | Classic convention | NSGC pedigree |
|---|---|---|---|---|
${CROSSWALK.map(r => `| \`${r.id}\` | ${cell(r.name)} | ${r.level} | ${cell(r.classic)} | ${cell(r.nsgc)} |`).join('\n')}

## 10. How to cite

APA:

> ${CITATION.apa}

BibTeX:

\`\`\`bibtex
${CITATION.bibtex}
\`\`\`
`;
}
