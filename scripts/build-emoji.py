#!/usr/bin/env python3
"""Builds the Open Genogram Notation emoji pack (Slack, Discord) from the reference symbols.

    python3 scripts/build-emoji.py

In:  symbols/<category>/<id>.svg, dist/genogram-symbols.json
Out: emoji/svg/<id>.svg            the symbol, full colour, centred on a white rounded tile
     emoji/png/<id>.png            128x128 PNG of the same
     emoji/slack/ogn-<id>.png      named for Slack (:ogn-<id>:)
     emoji/discord/<name>.png      named for Discord (letters, digits, _; max 32 chars)
     emoji/emoji.json              id -> slack / discord names, symbol name, meaning
     emoji/*.zip                   one zip per platform, plus a 50-emoji Discord starter set
     emoji/preview.png             contact sheet
Needs rsvg-convert (librsvg) on PATH.
"""
import json, os, re, shutil, subprocess, zipfile, glob

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'emoji')
SIZE = 128
PAD = 10      # tile inset, px of the 128 canvas
INNER = 12    # drawing inset inside the tile
RADIUS = 26

# Discord emoji names: [A-Za-z0-9_], 2-32 chars. These ids are too long as ogn_<id>.
DISCORD_SHORT = {
    'relationship-one-night-stand': 'ogn_one_night_stand',
    'relationship-engagement-ended': 'ogn_engagement_ended',
    'medical-shading-recovery-both': 'ogn_recovery_both',
    'annotation-emotional-triangle': 'ogn_emotional_triangle',
    'relationship-affair-separation': 'ogn_affair_separation',
    'annotation-temporary-household': 'ogn_temporary_household',
    'relationship-cohabitation-ended': 'ogn_cohabitation_ended',
    'relationship-life-partner-ended': 'ogn_life_partner_ended',
    'emotional-focused-on-negatively': 'ogn_focused_on_negatively',
    'relationship-physical-separation': 'ogn_physical_separation',
    'medical-shading-substance-recovery': 'ogn_substance_recovery',
    'medical-shading-recovery-with-problems': 'ogn_recovery_problems',
}

# 50 emoji for a Discord server without boosts (50 static slots).
STARTER = """person-male person-female person-nonbinary person-unknown person-pet marker-index-person
status-deceased status-pregnancy status-miscarriage
relationship-dating relationship-cohabitation relationship-engagement relationship-marriage
relationship-separation relationship-divorce relationship-remarriage relationship-widowed relationship-affair
child-biological child-adopted child-foster child-step twins-fraternal twins-identical link-lived-with
emotional-harmony emotional-close emotional-love emotional-fused emotional-conflict emotional-hostile
emotional-violence emotional-distant emotional-estranged emotional-cutoff-repaired emotional-abuse
emotional-neglect-emotional emotional-manipulative emotional-focused-on
medical-shading-illness medical-shading-substance medical-shading-both medical-shading-suspected
medical-shading-remission medical-shading-substance-recovery medical-mental-health medical-cancer
annotation-emotional-triangle annotation-household immigration-single""".split()

def discord_name(i):
    n = DISCORD_SHORT.get(i) or 'ogn_' + i.replace('-', '_')
    assert re.fullmatch(r'[A-Za-z0-9_]{2,32}', n), (i, n)
    return n

WIDE_STROKE = 1.8  # wide drawings (partner/emotional lines) shrink most; thicken their strokes

def tile(svg):
    vb = re.search(r'viewBox="([^"]+)"', svg).group(1)
    body = re.sub(r'^.*?<svg[^>]*>', '', svg, count=1, flags=re.S)
    body = re.sub(r'</svg>\s*$', '', body.strip())
    vx, vy, vw, vh = map(float, vb.split())
    inner = INNER
    if vw >= 1.5 * vh:
        inner = 3
        body = re.sub(r'stroke-width="([\d.]+)"', lambda m: f'stroke-width="{float(m.group(1))*WIDE_STROKE:g}"', body)
    x = PAD + inner
    w = SIZE - 2 * x
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'viewBox="0 0 {SIZE} {SIZE}" width="{SIZE}" height="{SIZE}">'
            f'<rect x="{PAD}" y="{PAD}" width="{SIZE-2*PAD}" height="{SIZE-2*PAD}" rx="{RADIUS}" '
            f'fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>'
            f'<svg x="{x}" y="{x}" width="{w}" height="{w}" viewBox="{vb}" '
            f'preserveAspectRatio="xMidYMid meet" overflow="visible">{body}</svg></svg>')

def main():
    data = json.load(open(os.path.join(ROOT, 'dist/genogram-symbols.json')))
    files = {os.path.splitext(os.path.basename(p))[0]: p for p in glob.glob(os.path.join(ROOT, 'symbols/*/*.svg'))}
    for d in ('svg', 'png', 'slack', 'discord'):
        shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
        os.makedirs(os.path.join(OUT, d))
    index = []
    for s in data['symbols']:
        i = s['id']
        src = open(files[i]).read() if i in files else s['svg']
        svg = tile(src)
        sp = os.path.join(OUT, 'svg', i + '.svg')
        open(sp, 'w').write(svg)
        pp = os.path.join(OUT, 'png', i + '.png')
        subprocess.run(['rsvg-convert', '-w', str(SIZE), '-h', str(SIZE), '-o', pp, sp], check=True)
        sl, dc = 'ogn-' + i, discord_name(i)
        shutil.copy(pp, os.path.join(OUT, 'slack', sl + '.png'))
        shutil.copy(pp, os.path.join(OUT, 'discord', dc + '.png'))
        index.append({'id': i, 'name': s['name'], 'category': s['category'], 'slack': f':{sl}:',
                      'discord': f':{dc}:', 'meaning': s.get('meaning'), 'url': s.get('url')})
    json.dump({'name': 'Open Genogram Notation emoji', 'version': data['version'],
               'license': 'CC BY 4.0', 'attribution': 'Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)',
               'count': len(index), 'emoji': index}, open(os.path.join(OUT, 'emoji.json'), 'w'), indent=1)
    lic = 'Open Genogram Notation emoji, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\nAttribution: Genogram symbols from GenogramAI (Open Genogram Notation, https://genogramai.com/notation)\n'
    for plat in ('slack', 'discord'):
        z = os.path.join(OUT, f'open-genogram-notation-emoji-{plat}.zip')
        with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
            for p in sorted(glob.glob(os.path.join(OUT, plat, '*.png'))):
                zf.write(p, os.path.basename(p))
            zf.writestr('LICENSE.txt', lic)
    ids = {e['id'] for e in index}
    assert len(STARTER) == 50 and set(STARTER) <= ids, (len(STARTER), set(STARTER) - ids)
    with zipfile.ZipFile(os.path.join(OUT, 'open-genogram-notation-emoji-discord-starter-50.zip'), 'w', zipfile.ZIP_DEFLATED) as zf:
        for i in STARTER:
            zf.write(os.path.join(OUT, 'discord', discord_name(i) + '.png'), discord_name(i) + '.png')
        zf.writestr('LICENSE.txt', lic)
    # contact sheet, 16 per row
    cols, cell = 16, 72
    rows = -(-len(index) // cols)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{cols*cell}" height="{rows*cell}"><rect width="100%" height="100%" fill="#1e1f22"/>']
    for k, e in enumerate(index):
        x, y = (k % cols) * cell + 4, (k // cols) * cell + 4
        parts.append(f'<image x="{x}" y="{y}" width="64" height="64" xlink:href="png/{e["id"]}.png"/>')
    parts.append('</svg>')
    open(os.path.join(OUT, 'preview.svg'), 'w').write(''.join(parts))
    subprocess.run(['rsvg-convert', '-o', os.path.join(OUT, 'preview.png'), os.path.join(OUT, 'preview.svg')], check=True, cwd=OUT)
    os.remove(os.path.join(OUT, 'preview.svg'))
    print(len(index), 'emoji')

if __name__ == '__main__':
    main()
