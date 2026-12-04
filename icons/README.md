# Open Genogram Notation icons (`ogn`)

A monochrome icon build of the [Open Genogram Notation](https://genogramai.com/notation)
symbols, ready for [Iconify](https://iconify.design) and any other icon pipeline.

- `svg/`: one SVG per icon, `<id>.svg`, 48x48 grid, every shape filled with `currentColor`
- `ogn.json`: the same icons in [IconifyJSON](https://iconify.design/docs/types/iconify-json.html)
  format, prefix `ogn`, with categories and aliases
- `build-report.json`: which symbols were merged or left out, and why
- `preview.png`: contact sheet of every icon

148 icons cover genogram person symbols, life status, partner relationships and how they ended,
child connections (biological, adopted, foster, step, donor, surrogate), twins, emotional
relationship lines, medical and substance-use shading, cultural heritage patterns, immigration,
education level, religion, social class, sexual orientation markers, the index person and
household annotations. The ids match the symbol ids in `../dist/genogram-symbols.json`, so
`ogn:relationship-divorce` is the symbol described at
https://genogramai.com/guide/genogram-symbols.

## Licence

CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), the same as the symbol dataset.
Use, adapt and redistribute them, commercially too, with this attribution:

> Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)

## How they differ from `../symbols/`

The symbols in `../symbols/` are the reference drawings: multicolour, on their own canvas sizes,
some with text. These icons are generated from them by `../scripts/build-icons.mjs`:

- Each drawing is flattened to filled outlines (strokes, dashes, text, patterns and clip paths
  become plain shapes) and fitted to a 48x48 grid. Square symbols keep their 48 grid; wide ones
  such as relationship lines are scaled to fit and centred, with a minimum stroke width so they
  stay visible.
- Colour becomes `currentColor`. White paint erases what lies under it, so a person square is an
  outline, a line stops at the person it joins and medical shading keeps its filled part. Pale
  tints (the index-person highlight, social-class dollars that are not reached, a suspected
  condition) become a second shape at 35% opacity.
- Small labels are enlarged: the education and religion badges, the social-class dollars, the
  donor and surrogate tags on child lines. The example dates on the lived-with tag are dropped,
  leaving "LW".
- Text is converted to outlines (Inter).

Some symbols differ only by colour, so they become the same icon in one colour. One icon is kept
for each shape (`build-report.json` lists the rest):

| Kept | Merged into it |
|---|---|
| `person-male` | `status-alive` |
| `relationship-marriage` | `relationship-life-partner` |
| `relationship-separation` | `relationship-life-partner-ended` |
| `relationship-physical-separation` | `relationship-cohabitation-ended` |
| `emotional-close` | `emotional-friendship` |
| `emotional-connected` | `emotional-harmony` |
| `emotional-abuse-physical` | `emotional-abuse` |
| `medical-shading-illness` | the 20 colour-coded condition symbols (`medical-heart`, `medical-cancer`, `medical-depression` ...) |
| `medical-shading-substance` | `medical-substance`, `medical-alcohol` |

Use the colour SVGs in `../symbols/` where colour carries the meaning.

## Rebuilding

```sh
npm install
npm run build:icons   # writes icons/, then re-imports it with @iconify/tools and checks it
```

`npm run verify:icons` alone runs the check: every icon imports through `@iconify/tools`
(`importDirectory`, `cleanupSVG`, `parseColors` to `currentColor`, `runSVGO`) without errors,
uses only `currentColor`, has a 48x48 viewBox, and matches `ogn.json`.

Run the build again after `npm run sync` brings in new symbols.
