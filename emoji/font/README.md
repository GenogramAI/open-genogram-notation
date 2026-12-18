# Open Genogram Notation Emoji (font)

`OpenGenogramNotationEmoji.ttf` is a colour font with all 177 symbols, one per character. Each
symbol sits on a private-use code point from U+E000 up; `codepoints.json` lists them by id and
they never change between releases. `cheatsheet.html` shows every glyph with its code point;
open it next to the font in Chrome, Edge or Safari.

```css
@font-face { font-family: "Open Genogram Notation Emoji"; src: url(OpenGenogramNotationEmoji.ttf); }
.ogn { font-family: "Open Genogram Notation Emoji"; }
```
```html
<span class="ogn">&#xE000;</span>  <!-- person-male -->
```

The glyphs are colour bitmaps, in two tables in the one file: sbix for Safari, macOS and iOS, and
CBDT for Chrome, Edge, Android and Windows. Tested in Chromium and WebKit. Firefox draws neither,
so it shows blank boxes. Private-use
characters mean nothing outside this font, so use it for documents and sites you control,
not for messages to people who don't have it.

Licence: CC BY 4.0. Rebuild with `/root/.venvs/ogn-font/bin/python scripts/build-emoji-font.py`
(nanoemoji + rsvg-convert).
