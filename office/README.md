# Open Genogram Notation: PowerPoint shape library and Visio stencil

`open-genogram-notation-shapes.pptx` is a 16:9 slide deck with all 177 Open Genogram Notation 1.0 symbols (56 Core, 121 Extended) drawn as native, editable shapes. It opens in PowerPoint, Google Slides and Keynote. Copy the symbols you need into your own slides, documents or worksheets.

## Contents

| Slide | Contents |
|---|---|
| 1 | Title, how to use, licence |
| 2 | People, markers and status (20) |
| 3 | Partnerships and couple status (23) |
| 4 | Children, twins, family links, immigration and annotations (21) |
| 5-6 | Emotional relationships (40) |
| 7 | Medical shading (11) |
| 8 | Medical categories (22) |
| 9 | Heritage patterns and social class (16) |
| 10 | Religion and education (24) |
| 11 | Example: three-generation genogram, built from `examples/three-generation.json` |
| 12 | Key template |

Each symbol is one group, named with its stable id (for example `person-female` or `relationship-divorce`), with the symbol's meaning as alt text. Under it is a caption with the name, the id and whether it is Core or Extended.

## Native shapes and pictures

All 177 symbols are native shapes. None are pictures. They are built from rectangles, ovals, diamonds, straight lines with dash styles, and freeforms (zigzags, arcs, arrowheads, half and quarter fills, glyph outlines). The heritage patterns and the striped "suspected" fills are cut into native line and fill shapes, not pattern fills, so they look the same in every app. The build script would only fall back to a high-resolution picture if a symbol could not be converted, and it reports any it embeds that way.

## How to use

**PowerPoint (Windows, Mac, web):** open the file, click a symbol and copy it (Ctrl/Cmd+C), then paste it into your slide. To recolour or restyle part of a symbol, ungroup it (right-click, Group, Ungroup) or click into the group and select the part. Lines are ordinary shapes, so you can change their colour, weight and dash style under Format Shape. Symbols also paste into Word.

**Google Slides:** either open the .pptx from Google Drive (File, Open, Upload), or in your own presentation choose File, Import slides, upload the .pptx and pick the slides you want. Then copy and paste symbols as usual. Line dashes use PowerPoint's preset styles, which Google Slides supports.

**Keynote:** open the .pptx in Keynote (File, Open). Keynote converts it and keeps the shapes editable. Copy and paste symbols into your own presentation.

**Drawing a genogram:** place the people first, join partners with a partnership line and children with lines of descent, then add the emotional lines. Finish with the key on the last slide. Edit its labels, delete rows you don't use and paste in any other symbol you draw. Every symbol on the chart should appear in its key.

The symbol meanings and drawing rules are in [SPEC.md](../SPEC.md) and at https://genogramai.com/notation.

## Visio

`open-genogram-notation.vssx` is a Microsoft Visio stencil with the same 177 symbols, one master per symbol, in the same category order as the deck (people, markers and status first, education and annotations last).

- **Master name** is the symbol name (for example "Male" or "Divorce"). The tooltip (master prompt) gives the meaning, the stable id and whether it is Core or Extended.
- **Shape data:** every shape you drop carries the fields `OGN id` (for example `relationship-divorce`), `OGN name`, `OGN level` (Core or Extended), `OGN category` and `Meaning`. Right-click a shape and choose Data, Shape Data to see them. You can use them in reports or to build a key.
- **Native geometry:** each symbol is a group of Visio shapes with real lines, curves and fills, converted from the reference SVG by the same converter as the PowerPoint library. Line colours and weights match the deck (1 SVG unit of stroke = 1 pt). Dashed lines use the nearest built-in Visio line pattern. Symbols resize cleanly, and you can open a group to recolour or restyle a part.

**How to open:** in Visio, go to the Shapes pane and choose More Shapes, Open Stencil (in older versions File, Shapes, Open Stencil), then pick `open-genogram-notation.vssx`. The stencil docks in the Shapes pane; drag symbols onto the page. To keep it handy, save a copy in your My Shapes folder (Documents\My Shapes) and it will appear under More Shapes, My Shapes.

**Tested only in LibreOffice, not in Visio.** The file was built to the [MS-VSDX] format and checked with LibreOffice 24.2 and libvisio 0.1.7: libvisio reads all 177 masters, and a drawing built from the same masters renders every symbol with the expected geometry. It has not been opened in Microsoft Visio. If something does not look right in Visio, please open an issue.

Licence and attribution are the same as for the deck (CC BY 4.0, see below): Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)

## Licence and attribution

CC BY 4.0 — Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)

You may use, adapt and share the shapes, including in commercial and clinical material, as long as you keep that attribution line, for example on the slide or handout where the genogram appears. See [LICENSE-DATA](../LICENSE-DATA).

## Rebuilding

The deck is generated from `dist/genogram-symbols.json` by `scripts/build-pptx.py`, which converts each symbol's reference SVG into DrawingML shapes:

```sh
python3 -m venv .venv && .venv/bin/pip install python-pptx shapely
npm run build   # lib/ is used to render the example slide
.venv/bin/python scripts/build-pptx.py
```

The Visio stencil is built from the same data by `scripts/build-vssx.py`, which reuses the SVG converter in `scripts/build-pptx.py`:

```sh
.venv/bin/python scripts/build-vssx.py                         # writes office/open-genogram-notation.vssx
.venv/bin/python scripts/build-vssx.py --vsdx /tmp/check.vsdx  # also a drawing with every master placed, for checking
soffice --headless --convert-to pdf /tmp/check.vsdx            # render it with LibreOffice (libvisio)
```
