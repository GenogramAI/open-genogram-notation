# Open Genogram Notation emoji

All 177 [Open Genogram Notation](https://genogramai.com/notation) symbols as custom emoji for
Slack and Discord, in full colour on a white tile so they read in light and dark themes.

![Every emoji](preview.png)

| File | What it is |
|---|---|
| `open-genogram-notation-emoji-slack.zip` | 177 PNGs named `ogn-<id>.png`, so the emoji are `:ogn-person-female:`, `:ogn-relationship-divorce:` and so on |
| `open-genogram-notation-emoji-discord.zip` | 177 PNGs with Discord-safe names, e.g. `:ogn_person_female:` (a few long ids are shortened, see `emoji.json`) |
| `open-genogram-notation-emoji-discord-starter-50.zip` | The 50 most used symbols, for a Discord server without boosts (50 emoji slots) |
| `png/`, `svg/` | Every emoji as a 128x128 PNG and as SVG, named by symbol id |
| `font/` | A colour emoji font with every symbol on its own character (see [font/README.md](font/README.md)) |
| `emoji.json` | Each symbol id with its Slack and Discord name, meaning and guide link |

The ids match `../dist/genogram-symbols.json`, so `:ogn-emotional-hostile:` is the symbol
described at https://genogramai.com/guide/genogram-symbols.

## Adding them

**Slack:** Customize workspace > Emoji > Add custom emoji, one image at a time; the file name
(without `.png`) is the emoji name. Slack has no bulk upload of its own.

**Discord:** Server Settings > Emoji > Upload Emoji. You can select many files at once. Servers
get 50 custom emoji, 100 at boost level 1, 150 at level 2 and 250 at level 3, so the full set
needs level 3; the starter zip fits any server.

## Licence

CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), the same as the symbol dataset. Use,
adapt and share them, commercially too, with this attribution:

> Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)

Rebuild with `python3 scripts/build-emoji.py` (needs `rsvg-convert` from librsvg).
