# Open Genogram Notation 1.0

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24801618.svg)](https://doi.org/10.5281/zenodo.24801618)

[![License: CC BY 4.0](https://img.shields.io/badge/spec%20%26%20data-CC%20BY%204.0-blue)](LICENSE-DATA) [![License: MIT](https://img.shields.io/badge/code-MIT-green)](LICENSE-CODE) [![Spec](https://img.shields.io/badge/spec-v1.0-black)](https://genogramai.com/notation) [![MCP](https://img.shields.io/badge/MCP-server-indigo)](https://genogramai.com/mcp) [![npm](https://img.shields.io/npm/v/genogram-notation)](https://www.npmjs.com/package/genogram-notation) [![GitHub stars](https://img.shields.io/github/stars/GenogramAI/open-genogram-notation?style=social)](https://github.com/GenogramAI/open-genogram-notation/stargazers)

![Open Genogram Notation, the modern genogram standard: genogram symbols for people, marriage, divorce, emotional relationship lines and medical shading](assets/marketing/open-genogram-notation-social-preview.png)

An open standard for drawing genograms, free under CC BY 4.0. OpenGenogram and GenogramAI collaborate on it:

| | |
|---|---|
| **[GenogramAI](https://genogramai.com)** | The full editor, with AI. Home of the [complete specification](https://genogramai.com/notation) and the MCP server. |
| **[OpenGenogram](https://opengenogram.com)** | The simple editor, without AI. Home of the [symbol guide](https://opengenogram.com/notation/), with a page for every symbol. [Open the editor](https://opengenogram.com/app/). |

What is in the standard:

- **177 symbols with stable ids** (people, life status, partnerships, children, twins, emotional lines, medical shading and categories, heritage, religion, education, social class, immigration, annotations), each with a name, meaning, drawing rule and a standalone SVG.
- **Two conformance levels.** Core covers the classic genogram conventions; Extended adds the modern symbols (gender diversity, chosen family, more emotional lines, colour-coded medical categories and more).
- **Layout, accessibility and key rules**, plus lint rules a validator can check.
- **Genogram JSON 1.0**, an interchange format for a whole genogram, with a JSON Schema.
- A **validator** and a **reference SVG renderer** (this package).

The Core level follows the conventions described by McGoldrick, Gerson and Petry in Genograms: Assessment and Treatment (W. W. Norton). Open Genogram Notation is made by GenogramAI in collaboration with OpenGenogram. Both are independent products that are not affiliated with or endorsed by the authors or the publisher.

| | |
|---|---|
| Spec (human-readable) | https://genogramai.com/notation |
| Symbol guide: meaning, drawing rule and example family for each symbol | https://opengenogram.com/notation/ |
| Printable one-page sheets (PDF and PNG), with a blank template | https://opengenogram.com/notation/printables/ |
| License in plain words, with the full text | https://opengenogram.com/notation/license/ |
| Missing a symbol or found a mistake? | [Open an issue](https://github.com/GenogramAI/open-genogram-notation/issues) or use the [contact form](https://opengenogram.com/contact/#symbol) |
| Spec, version 1.0 permalink | https://genogramai.com/notation/v1 |
| Spec as Markdown | [SPEC.md](SPEC.md) |
| Genogram JSON schema | https://genogramai.com/schemas/genogram/v1.json ([schema/genogram-v1.json](schema/genogram-v1.json)) |
| Symbol dataset | https://genogramai.com/genogram-symbols.json ([dist/genogram-symbols.json](dist/genogram-symbols.json)) |
| MCP server (for AI assistants) | https://genogramai.com/api/mcp |
| Downloads (SVG, PNG, sprite, draw.io) | https://genogramai.com/downloads/open-genogram-notation/ |

## Genogram symbols and examples

Free to use under CC BY 4.0 with the attribution below. Full-size images are in [assets/marketing](assets/marketing).

| | |
|---|---|
| ![Genogram symbols for people: male, female, nonbinary, unknown, deceased, pregnancy, miscarriage, index person and twins](assets/marketing/genogram-symbols-people.png) | ![Genogram partner relationship lines: marriage, divorce, separation, cohabitation, engagement, dating and affair](assets/marketing/genogram-partner-relationship-lines.png) |
| **Genogram symbols for people** | **Genogram partner lines** |
| ![Genogram child lines: biological, adopted, foster, step, surrogate and donor-conceived children](assets/marketing/genogram-child-lines.png) | ![Genogram emotional relationship lines: close, distant, conflict, hostile, cutoff, fused, abuse and more](assets/marketing/genogram-emotional-relationship-lines.png) |
| **Genogram child lines** | **Emotional relationship lines** |
| ![Genogram medical shading symbols: physical or mental illness, alcohol or drug use, both, suspected, remission and recovery](assets/marketing/genogram-medical-shading-symbols.png) | ![Cultural genogram symbols: religion, education level and immigration markers](assets/marketing/genogram-cultural-symbols.png) |
| **Genogram medical shading** | **Cultural genogram symbols** |
| ![Example three-generation genogram drawn in Open Genogram Notation, with marriage, divorce, emotional lines and medical shading](assets/marketing/genogram-example-three-generation.png) | ![Example blended family genogram drawn in Open Genogram Notation](assets/marketing/genogram-example-blended-family.png) |
| **Example: three-generation genogram** | **Example: blended family genogram** |
| ![Example clinical genogram with emotional, medical, heritage, religion and education layers](assets/marketing/genogram-example-clinical-layers.png) | ![Open Genogram Notation 1.0 overview card with 18 common genogram symbols](assets/marketing/open-genogram-notation-standard.png) |
| **Example: clinical genogram with layers** | **Overview card** |

Draw these online for free in the [GenogramAI free genogram maker](https://genogramai.com/free-genogram-maker).

## What is in this repository

| Path | Contents | License |
|---|---|---|
| `SPEC.md` | The full specification | CC BY 4.0 |
| `schema/genogram-v1.json` | JSON Schema (draft 2020-12) for Genogram JSON 1.0 | CC BY 4.0 |
| `dist/genogram-symbols.json` | The symbol dataset | CC BY 4.0 |
| `symbols/<category>/<id>.svg` | One SVG per symbol | CC BY 4.0 |
| `sprite/open-genogram-notation-sprite.svg` | All symbols as one SVG sprite (`#ogn-<id>`) | CC BY 4.0 |
| `drawio/open-genogram-notation.drawio.xml` | diagrams.net / draw.io shape library | CC BY 4.0 |
| `excalidraw/open-genogram-notation.excalidrawlib` | Excalidraw library: 31 core symbols as native shapes (built by `scripts/excalidraw-library.py`) | CC BY 4.0 |
| `office/open-genogram-notation-shapes.pptx` | PowerPoint shape library: all 177 symbols as editable native shapes, also opens in Google Slides and Keynote (built by `scripts/build-pptx.py`; see [office/README.md](office/README.md)) | CC BY 4.0 |
| `office/open-genogram-notation.vssx` | Microsoft Visio stencil: one master per symbol with an `OGN id` shape data field (built by `scripts/build-vssx.py`; tested in LibreOffice only, see [office/README.md](office/README.md#visio)) | CC BY 4.0 |
| `emoji/` | Slack and Discord custom emoji: all 177 symbols as 128x128 colour PNGs, zipped per platform, plus a 50-emoji starter set for Discord servers without boosts (built by `scripts/build-emoji.py`; see [emoji/README.md](emoji/README.md)) | CC BY 4.0 |
| `emoji/font/OpenGenogramNotationEmoji.ttf` | Colour emoji font: each symbol on a fixed private-use code point from U+E000 (`codepoints.json`, `cheatsheet.html`). Works in Chrome, Edge, Safari, macOS, iOS, Android and Windows; not Firefox (built by `scripts/build-emoji-font.py`; see [emoji/font/README.md](emoji/font/README.md)) | CC BY 4.0 |
| `examples/*.json` | Example genograms in Genogram JSON | CC BY 4.0 |
| `src/` | TypeScript: types, schema, validator, layout, renderer, GEDCOM 7 export | MIT |
| `docs/gedcom-crosswalk.md` | Crosswalk between Genogram JSON and GEDCOM 7.0 / 5.5.1 | CC BY 4.0 |
| `gedcom/*.yaml` | GEDCOM 7 extension definitions for the `_OGN_` tags | CC BY 4.0 |

## Quick start

### Use the symbols

- **SVG files:** copy from `symbols/`, or download the zip from the downloads page.
- **SVG sprite:** `<svg width="48" height="48"><use href="open-genogram-notation-sprite.svg#ogn-person-female"/></svg>`
- **draw.io / diagrams.net:** File > Open Library from > URL, and paste
  `https://genogramai.com/downloads/open-genogram-notation/open-genogram-notation.drawio.xml`
- **Excalidraw:** open the library panel, choose Open, and pick `excalidraw/open-genogram-notation.excalidrawlib`.
- **PowerPoint, Google Slides, Keynote:** open `office/open-genogram-notation-shapes.pptx` (in Google Slides: File > Import slides) and copy the symbols you need. Each is an editable group named with its id.
- **Visio:** More Shapes > Open Stencil and pick `office/open-genogram-notation.vssx`. Each master is named after the symbol and carries its id in the shape data field `OGN id`.
- **Slack, Discord:** upload the PNGs from `emoji/open-genogram-notation-emoji-slack.zip` or `-discord.zip` as custom emoji, e.g. `:ogn-relationship-divorce:`. See [emoji/README.md](emoji/README.md).

### Validate and render a genogram (Node.js 20.10+)

```sh
npm install genogram-notation
```

(Published on npm as [`genogram-notation`](https://www.npmjs.com/package/genogram-notation). To track unreleased changes, install from GitHub instead: `npm install github:GenogramAI/open-genogram-notation`.)

```js
import { readFileSync, writeFileSync } from 'node:fs';
import { validateGenogram, renderGenogram } from 'genogram-notation';

const doc = JSON.parse(readFileSync('examples/three-generation.json', 'utf8'));
const result = validateGenogram(doc);   // { valid, errors, warnings, issues, symbolsUsed }
if (result.valid) writeFileSync('genogram.svg', renderGenogram(doc).svg);
```

Other exports: `dataset` (the symbol dataset), `SYMBOL_LIST`, `SYMBOL_BY_ID`, `GENOGRAM_SCHEMA`, `specMarkdown()`, the `GenogramDoc` types, lint rules and the crosswalk. Raw files are exported too: `genogram-notation/symbols.json`, `genogram-notation/schema.json`, `genogram-notation/sprite.svg`, `genogram-notation/drawio.xml`.

A minimal Genogram JSON document:

```json
{
  "$schema": "https://genogramai.com/schemas/genogram/v1.json",
  "format": "genogram-json",
  "version": "1.0",
  "indexPerson": "c",
  "people": [
    { "id": "a", "name": "Ana", "symbol": "person-female" },
    { "id": "b", "name": "Ben", "symbol": "person-male" },
    { "id": "c", "name": "Cam", "symbol": "person-male", "birth": { "date": "1998" } }
  ],
  "partnerships": [{ "partners": ["a", "b"], "type": "relationship-marriage" }],
  "children": [{ "child": "c", "parents": ["a", "b"] }]
}
```

See [SPEC.md](SPEC.md) and [schema/genogram-v1.json](schema/genogram-v1.json) for every field.

**File extension.** Name Genogram JSON files `<name>.genogram.json`. A `$schema` key pointing at the schema URL gives validation and completion in editors that support JSON Schema.

### Export to GEDCOM 7

```js
import { toGedcom7 } from 'genogram-notation';
writeFileSync('family.ged', toGedcom7(doc));   // or toGedcom7(doc, { omitHealth: true })
```

People, births, deaths, couples, children, adoption and twins go into standard GEDCOM structures. Emotional relationships become associations (`ASSO`); health conditions, households and the genogram symbol ids go into documented `_OGN_` extension tags. See [docs/gedcom-crosswalk.md](docs/gedcom-crosswalk.md) for every mapping, what GEDCOM cannot express, and the GEDCOM 5.5.1 differences.

### From an AI assistant

Add the MCP server `https://genogramai.com/api/mcp` to any MCP client (Claude, ChatGPT, Cursor and others). It serves the symbols, the drawing rules, this spec and the schema, and can validate and render Genogram JSON.

## Where to find it

| Place | What | Status |
|---|---|---|
| [JSON Schema Store](https://www.schemastore.org) | Genogram JSON schema for `*.genogram.json` files (VS Code, JetBrains and other editors) | [merged](https://github.com/SchemaStore/schemastore/pull/6802) |
| [draw.io libraries](https://github.com/jgraph/drawio-libs) | Link to the draw.io shape library | [closed, not merged](https://github.com/jgraph/drawio-libs/pull/34); the library is in [drawio/](drawio) here |
| [Excalidraw libraries](https://libraries.excalidraw.com) | Excalidraw library of 31 core symbols | [submitted](https://github.com/excalidraw/excalidraw-libraries/pull/3056) |
| [Mermaid](https://github.com/mermaid-js/mermaid) | Notation reference for the requested pedigree / family diagram type | [discussion](https://github.com/mermaid-js/mermaid/issues/1589) |
| [Official MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=com.genogramai/genogram-symbols) | MCP server `com.genogramai/genogram-symbols` | listed |
| [Glama](https://glama.ai/mcp/connectors/com.genogramai/genogram-symbols) | MCP connector listing | listed |
| [Awesome Remote MCP Servers](https://github.com/punkpeye/awesome-remote-mcp-servers) | MCP server | [submitted](https://github.com/punkpeye/awesome-remote-mcp-servers/pull/7041) |
| Awesome MCP Servers lists | MCP server | listed in [TensorBlock](https://github.com/TensorBlock/awesome-mcp-servers/pull/7861), [mcpHQ](https://github.com/mcpHQ/awesome-mcp-servers/pull/1229) and [Sagargupta16](https://github.com/Sagargupta16/awesome-mcp-servers/pull/700) |
| [Awesome Genealogy](https://github.com/lgg/awesome-genealogy) | The standard, under GEDCOM and Data Standards | [submitted](https://github.com/lgg/awesome-genealogy/pull/17) |
| [Awesome Open Standards](https://github.com/kaypee90/awesome-open-standards) | The standard | [submitted](https://github.com/kaypee90/awesome-open-standards/pull/47) |
| [Awesome Genograms](https://github.com/awesomedirectory/awesome-genograms) | The standard, under Open Standards & Symbol Sets | listed |
| [Hugging Face](https://huggingface.co/datasets/GenogramAI/open-genogram-notation) | Symbol dataset (177 rows), schema and examples | listed |
| [FAIRsharing](https://fairsharing.org/9516) | Standard record (model and format) | in curation |
| [GEDCOM registries](https://github.com/FamilySearch/GEDCOM-registries) | `_OGN_` GEDCOM 7 extension tags ([crosswalk](docs/gedcom-crosswalk.md)) | [submitted](https://github.com/FamilySearch/GEDCOM-registries/pull/339) |
| [Awesome JSON Schema](https://github.com/sourcemeta/awesome-jsonschema) | Genogram JSON, under Related Specifications | [submitted](https://github.com/sourcemeta/awesome-jsonschema/pull/79) |
| [Grok Build Directory](https://grok-build.directory/plugins/open-genogram-notation) | MCP server plugin | listed |
| [AlternativeTo](https://alternativeto.net/software/open-genogram-notation/) | The standard | submitted |
| [mcpservers.org](https://mcpservers.org) | MCP server | submitted |
| [genogramai.com/notation](https://genogramai.com/notation) | Spec, downloads and MCP server | live |

## How to cite

APA:

> GenogramAI. (2026). Open Genogram Notation (Version 1.0) [Standard and dataset]. https://genogramai.com/notation/v1

BibTeX:

```bibtex
@misc{genogramai_ogn_2026,
  author       = {{GenogramAI}},
  title        = {Open Genogram Notation},
  version      = {1.0},
  year         = {2026},
  month        = dec,
  howpublished = {\url{https://genogramai.com/notation/v1}},
  note         = {Symbol dataset, Genogram JSON 1.0 format and conformance rules. Licensed CC BY 4.0}
}
```

## Attribution

When you use or adapt the symbols, dataset, schema or spec, credit:

> Open Genogram Notation by GenogramAI (https://genogramai.com/notation), licensed CC BY 4.0.

A chart drawn in the notation can carry the short credit line `Drawn in Open Genogram Notation 1.0 (genogramai.com/notation), CC BY 4.0, GenogramAI.`

## License

- Specification, schema, symbol dataset, symbol drawings and examples: [CC BY 4.0](LICENSE-DATA).
- Code in `src/` and `scripts/`: [MIT](LICENSE-CODE).

See [LICENSE](LICENSE) for details.

## Development

This repository is generated from the GenogramAI website source. `scripts/sync.sh` re-copies the sources, dataset, spec, schema, examples and symbol assets; `npm test` builds the package and renders every example.

GenogramAI (https://genogramai.com) is an AI genogram editor that draws in this notation.

## Contributing

Open Genogram Notation is open to the community. Clinicians, educators, students, researchers and developers can:

- **Propose a new symbol or line:** [open an issue](https://github.com/GenogramAI/open-genogram-notation/issues/new?template=propose-symbol.yml)
- **Suggest an edit to a symbol or rule:** [open an issue](https://github.com/GenogramAI/open-genogram-notation/issues/new?template=suggest-edit.yml)
- **Report a bug** in the validator, renderer, schema or MCP server: [open an issue](https://github.com/GenogramAI/open-genogram-notation/issues/new?template=bug.yml)
- **No GitHub account?** Use the form at https://genogramai.com/notation#contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for how proposals are reviewed and released.

## Support the standard

If Open Genogram Notation helps you, please **star this repository** so other clinicians, teachers and developers can find it, and link to https://genogramai.com/notation when you use it. Questions go in [Discussions](https://github.com/GenogramAI/open-genogram-notation/discussions); see [SUPPORT.md](SUPPORT.md).


## Cite

GenogramAI (2026). *Open Genogram Notation* (Version 1.0.3). Zenodo. https://doi.org/10.5281/zenodo.24801618

The DOI always resolves to the latest version. Machine-readable citation: [CITATION.cff](CITATION.cff).
