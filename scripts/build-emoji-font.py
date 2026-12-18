#!/usr/bin/env python3
"""Builds the Open Genogram Notation emoji font (colour bitmaps: sbix + CBDT in one file) from emoji/svg/.

    /root/.venvs/ogn-font/bin/python scripts/build-emoji-font.py   (needs nanoemoji, rsvg-convert)

Each symbol gets a private-use code point, U+E000 upward. Assignments are kept in
emoji/font/codepoints.json and never change: a new symbol takes the next free code point.
nanoemoji rasterises with `resvg`; a shim that calls rsvg-convert is put on PATH.
"""
import json, os, shutil, subprocess, tempfile
from fontTools.ttLib import TTFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'emoji', 'font')
CP = os.path.join(OUT, 'codepoints.json')
FAMILY = 'Open Genogram Notation Emoji'
FILE = 'OpenGenogramNotationEmoji.ttf'
SHIM = '#!/bin/sh\nW=""; H=""; while [ $# -gt 2 ]; do case "$1" in -w) W="-w $2"; shift 2;; -h) H="-h $2"; shift 2;; *) shift;; esac; done\nexec rsvg-convert $W $H -o "$2" "$1"\n'

def main():
    os.makedirs(OUT, exist_ok=True)
    emoji = json.load(open(os.path.join(ROOT, 'emoji', 'emoji.json')))['emoji']
    cps = json.load(open(CP)) if os.path.exists(CP) else {}
    used = {int(v[2:], 16) for v in cps.values()}
    nxt = max(used, default=0xDFFF) + 1
    for e in emoji:
        if e['id'] not in cps:
            cps[e['id']] = 'U+%04X' % nxt; nxt += 1
    assert nxt <= 0xF8FF
    with tempfile.TemporaryDirectory() as tmp:
        bindir = os.path.join(tmp, 'bin'); os.makedirs(bindir)
        open(os.path.join(bindir, 'resvg'), 'w').write(SHIM); os.chmod(os.path.join(bindir, 'resvg'), 0o755)
        src = os.path.join(tmp, 'in'); os.makedirs(src)
        for e in emoji:
            shutil.copy(os.path.join(ROOT, 'emoji', 'svg', e['id'] + '.svg'),
                        os.path.join(src, 'emoji_u%s.svg' % cps[e['id']][2:].lower()))
        env = dict(os.environ, PATH=bindir + os.pathsep + os.path.dirname(__import__('sys').executable) + os.pathsep + os.environ['PATH'])
        nano = os.path.join(os.path.dirname(__import__('sys').executable), 'nanoemoji')
        built = {}
        for fmt in ('sbix', 'cbdt'):  # sbix: Safari / macOS / iOS. CBDT: Chrome, Android, Windows.
            build = os.path.join(tmp, 'build-' + fmt)
            subprocess.run([nano, '--build_dir', build, '--color_format', fmt, '--family', FAMILY,
                            '--output_file', FILE] + sorted(os.path.join(src, f) for f in os.listdir(src)),
                           check=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            built[fmt] = TTFont(os.path.join(build, FILE))
        font = built['sbix']
        assert font.getGlyphOrder() == built['cbdt'].getGlyphOrder()
        for t in ('CBDT', 'CBLC'):
            font[t] = built['cbdt'][t]
        font.save(os.path.join(OUT, FILE))
    ordered = {e['id']: cps[e['id']] for e in emoji}
    json.dump(ordered, open(CP, 'w'), indent=1)
    # cheat sheet: open in Chrome, Edge or Safari next to the .ttf
    cells = ''.join(f'<div class="c"><span class="g">&#x{v[2:]};</span><code>{v}</code><small>{k}</small></div>' for k, v in ordered.items())
    open(os.path.join(OUT, 'cheatsheet.html'), 'w').write(f'''<!doctype html><html><head><meta charset="utf-8"><title>{FAMILY}</title>
<style>@font-face{{font-family:OGNEmoji;src:url({FILE})}}body{{font:14px system-ui;margin:24px;color:#0f172a}}
.w{{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}}.c{{border:1px solid #e2e8f0;border-radius:10px;padding:10px;text-align:center}}
.g{{font-family:OGNEmoji;font-size:48px;display:block;line-height:1.2}}code{{display:block;color:#4338ca}}small{{color:#64748b;word-break:break-word}}</style></head>
<body><h1>{FAMILY}</h1><p>Copy a symbol into any text set in this font. CC BY 4.0, Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation).</p><div class="w">{cells}</div></body></html>''')
    import zipfile
    with zipfile.ZipFile(os.path.join(ROOT, 'emoji', 'open-genogram-notation-emoji-font.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for f in (FILE, 'codepoints.json', 'cheatsheet.html', 'README.md'):
            z.write(os.path.join(OUT, f), f)
    print(len(ordered), 'glyphs ->', os.path.join(OUT, FILE))

if __name__ == '__main__':
    main()
