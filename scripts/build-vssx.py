#!/usr/bin/env python3
"""Build office/open-genogram-notation.vssx: a Microsoft Visio stencil for Open Genogram Notation.

One master per symbol (177), named with the symbol name. Each master carries the stable id in its
prompt and in the shape data fields "OGN id", "OGN level" and "OGN category". The drawing is
converted from the symbol's reference SVG with the same converter as scripts/build-pptx.py
(clip paths and pattern fills resolved geometrically), then written as native Visio geometry:
each symbol is a group of shapes with relative geometry rows (RelMoveTo, RelLineTo,
RelCubBezTo, RelQuadBezTo), so the shapes resize cleanly. Line colours and weights match the
PowerPoint library (1 SVG unit of stroke width = 1 pt).

    .venv/bin/python scripts/build-vssx.py              # writes office/open-genogram-notation.vssx
    .venv/bin/python scripts/build-vssx.py --vsdx out.vsdx   # also a drawing with every master placed (for checking)

The package follows [MS-VSDX]. It was checked by rendering it with LibreOffice (libvisio), not in Visio.
"""
import argparse
import importlib.util
import json
import math
import os
import re
import sys
import uuid
import zipfile
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location('build_pptx', os.path.join(HERE, 'scripts', 'build-pptx.py'))
bp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bp)

OUT = os.path.join(HERE, 'office', 'open-genogram-notation.vssx')
IN_PER_PX = 1 / 80  # a 48 px person symbol is 0.6 in wide
NS = 'http://schemas.microsoft.com/office/visio/2012/main'
RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG_RELS = 'http://schemas.openxmlformats.org/package/2006/relationships'
VREL = 'http://schemas.microsoft.com/visio/2010/relationships/'
GUID_NS = uuid.UUID('5d3f1c2e-0a7b-4c1d-9e2f-0123456789ab')
TITLE = 'Open Genogram Notation'


def q(v):
    return escape(str(v), {'"': '&quot;'})


def num(v):
    s = '%.6f' % v
    s = s.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def cell(n, v, u=None, f=None):
    a = ' U="%s"' % u if u else ''
    a += ' F="%s"' % q(f) if f else ''
    return '<Cell N="%s" V="%s"%s/>' % (n, q(v), a)


def guid(*parts):
    return '{%s}' % str(uuid.uuid5(GUID_NS, '/'.join(parts))).upper()

# ---------------------------------------------------------------- styling


def visio_pattern(dash, w):
    """SVG dash array -> nearest Visio line pattern (patterns scale with the line weight)."""
    if not dash:
        return 1
    rel = [d / max(w, 0.1) for d in dash]
    if len(rel) >= 4:
        return 4  # dash dot
    on = rel[0]
    if on <= 1.6:
        return 3  # dot
    if on <= 3.2:
        return 9  # short dash
    if on >= 5.5:
        return 23  # long dash
    return 2  # dash


def line_cells(stroke):
    if not stroke:
        return cell('LinePattern', 0)
    out = [cell('LineWeight', num(stroke['width'] / 72), 'PT'),
           cell('LineColor', '#' + stroke['color']),
           cell('LinePattern', visio_pattern(stroke['dash'], stroke['wraw'])),
           cell('LineCap', {'round': 0, 'square': 2}.get(stroke['cap'], 1))]
    if stroke['alpha'] < 0.999:
        out.append(cell('LineColorTrans', num(1 - stroke['alpha'])))
    return ''.join(out)


def fill_cells(fill):
    if not fill:
        return cell('FillPattern', 0)
    out = [cell('FillPattern', 1), cell('FillForegnd', '#' + fill['color']), cell('FillBkgnd', '#' + fill['color'])]
    if fill['alpha'] < 0.999:
        a = num(1 - fill['alpha'])
        out += [cell('FillForegndTrans', a), cell('FillBkgndTrans', a)]
    return ''.join(out)

# ---------------------------------------------------------------- prims -> subpaths in px


def prim_subs(pr):
    k = pr['kind']
    if k == 'line':
        return [{'start': pr['p1'], 'segs': [('L', pr['p2'])], 'closed': False}]
    if k == 'rect' and not pr.get('rx'):
        x, y, w, h = pr['x'], pr['y'], pr['w'], pr['h']
        return [{'start': (x, y), 'segs': [('L', (x + w, y)), ('L', (x + w, y + h)), ('L', (x, y + h))],
                 'closed': True}]
    if k == 'rect':
        x, y, w, h = pr['x'], pr['y'], pr['w'], pr['h']
        r = min(pr['rx'], w / 2, h / 2)
        kk = 0.5522847498 * r
        return [{'start': (x + r, y), 'segs': [
            ('L', (x + w - r, y)), ('C', (x + w - r + kk, y), (x + w, y + r - kk), (x + w, y + r)),
            ('L', (x + w, y + h - r)), ('C', (x + w, y + h - r + kk), (x + w - r + kk, y + h), (x + w - r, y + h)),
            ('L', (x + r, y + h)), ('C', (x + r - kk, y + h), (x, y + h - r + kk), (x, y + h - r)),
            ('L', (x, y + r)), ('C', (x, y + r - kk), (x + r - kk, y), (x + r, y))], 'closed': True}]
    if k == 'diamond':
        x, y, w, h = pr['x'], pr['y'], pr['w'], pr['h']
        return [{'start': (x + w / 2, y), 'segs': [('L', (x + w, y + h / 2)), ('L', (x + w / 2, y + h)),
                                                   ('L', (x, y + h / 2))], 'closed': True}]
    if k == 'ellipse':
        cx, cy, rx, ry = pr['x'] + pr['w'] / 2, pr['y'] + pr['h'] / 2, pr['w'] / 2, pr['h'] / 2
        kk = 0.5522847498
        return [{'start': (cx + rx, cy), 'segs': [
            ('C', (cx + rx, cy + kk * ry), (cx + kk * rx, cy + ry), (cx, cy + ry)),
            ('C', (cx - kk * rx, cy + ry), (cx - rx, cy + kk * ry), (cx - rx, cy)),
            ('C', (cx - rx, cy - kk * ry), (cx - kk * rx, cy - ry), (cx, cy - ry)),
            ('C', (cx + kk * rx, cy - ry), (cx + rx, cy - kk * ry), (cx + rx, cy))], 'closed': True}]
    if k == 'path':
        return [s for s in pr['subs'] if s['segs']]
    raise ValueError(k)

# ---------------------------------------------------------------- master writer


class MasterWriter:
    def __init__(self, W, H):
        self.W, self.H = W, H  # px
        self.wi, self.hi = W * IN_PER_PX, H * IN_PER_PX  # inches
        self.next_id = 2
        self.shapes = []
        self.n_geom = 0

    def rx(self, p):
        return num(p[0] / self.W)

    def ry(self, p):
        return num(1 - p[1] / self.H)

    def _section(self, ix, sub, nofill, noline, close):
        rows = ['<Row T="RelMoveTo" IX="1">%s%s</Row>' % (cell('X', self.rx(sub['start'])), cell('Y', self.ry(sub['start'])))]
        i = 2
        last = sub['start']
        for sg in sub['segs']:
            if sg[0] == 'L':
                rows.append('<Row T="RelLineTo" IX="%d">%s%s</Row>' % (i, cell('X', self.rx(sg[1])), cell('Y', self.ry(sg[1]))))
            elif sg[0] == 'C':
                c1, c2, p = sg[1:]
                rows.append('<Row T="RelCubBezTo" IX="%d">%s%s%s%s%s%s</Row>' % (
                    i, cell('X', self.rx(p)), cell('Y', self.ry(p)), cell('A', self.rx(c1)), cell('B', self.ry(c1)),
                    cell('C', self.rx(c2)), cell('D', self.ry(c2))))
            elif sg[0] == 'Q':
                c, p = sg[1:]
                rows.append('<Row T="RelQuadBezTo" IX="%d">%s%s%s%s</Row>' % (
                    i, cell('X', self.rx(p)), cell('Y', self.ry(p)), cell('A', self.rx(c)), cell('B', self.ry(c))))
            last = sg[-1]
            i += 1
        if close and math.dist(last, sub['start']) > 1e-9:
            rows.append('<Row T="RelLineTo" IX="%d">%s%s</Row>' % (i, cell('X', self.rx(sub['start'])), cell('Y', self.ry(sub['start']))))
        self.n_geom += 1
        return '<Section N="Geometry" IX="%d">%s%s%s%s%s</Section>' % (
            ix, cell('NoFill', int(nofill)), cell('NoLine', int(noline)), cell('NoShow', 0), cell('NoSnap', 0),
            ''.join(rows))

    def add_prim(self, pr, name):
        if pr['kind'] == 'group':
            for it in pr['items']:
                self.add_prim(it, name)
            return
        if pr['kind'] == 'text':
            self.add_text(pr)
            return
        subs = prim_subs(pr)
        fill, stroke = pr.get('fill'), pr.get('stroke')
        if not subs or (not fill and not stroke):
            return
        secs = []
        for s in subs:
            closed = s['closed']
            if closed:
                secs.append(self._section(len(secs), s, not fill, not stroke, True))
            else:
                if fill:  # SVG fills open subpaths as if closed; Visio only fills closed ones
                    secs.append(self._section(len(secs), s, False, True, True))
                if stroke:
                    secs.append(self._section(len(secs), s, True, False, False))
        sid = self.next_id
        self.next_id += 1
        self.shapes.append(
            '<Shape ID="%d" NameU="%s" Name="%s" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">%s%s%s%s</Shape>' % (
                sid, q('%s.%d' % (name, sid)), q('%s.%d' % (name, sid)), self._xform(self.wi / 2, self.hi / 2, self.wi, self.hi),
                line_cells(stroke), fill_cells(fill), ''.join(secs)))

    def _xform(self, pinx, piny, w, h):
        return ''.join([
            cell('PinX', num(pinx), f='Sheet.1!Width*%s' % num(pinx / self.wi)),
            cell('PinY', num(piny), f='Sheet.1!Height*%s' % num(piny / self.hi)),
            cell('Width', num(w), f='Sheet.1!Width*%s' % num(w / self.wi)),
            cell('Height', num(h), f='Sheet.1!Height*%s' % num(h / self.hi)),
            cell('LocPinX', num(w / 2), f='Width*0.5'), cell('LocPinY', num(h / 2), f='Height*0.5'),
            cell('Angle', 0), cell('FlipX', 0), cell('FlipY', 0), cell('ResizeMode', 0)])

    def add_text(self, pr):
        # same text box geometry as scripts/build-pptx.py (add_svg_text)
        n = len(pr['lines'])
        longest = max(sum(len(t) for t, _ in line) for line in pr['lines'])
        halo = pr.get('halo')
        w_px = max(longest * pr['size'] * (0.56 if halo else 0.62), pr['size'] * 0.7) + 2
        h_px = pr['size'] * (1.12 if halo else 1.2) * n
        x, y = pr['p']
        anchor = pr['anchor']
        left = x - w_px / 2 if anchor == 'middle' else (x - w_px if anchor == 'end' else x)
        top = y - pr['size'] * 0.905
        piny = self.hi - (top + h_px / 2) * IN_PER_PX
        # one Character row per run colour (e.g. social class: green and grey dollar signs)
        colors, parts = [], []
        for li, line in enumerate(pr['lines']):
            for t, f in line:
                c = '#' + (f['color'] if f else INK)
                if c not in colors:
                    colors.append(c)
                parts.append('<cp IX="%d"/>%s' % (colors.index(c), escape(t)))
            if li < len(pr['lines']) - 1:
                parts.append('\n')
        size_pt = pr['size'] * IN_PER_PX * 72
        char_rows = ''.join('<Row IX="%d">%s%s%s%s</Row>' % (
            i, cell('Font', bp.FONT), cell('Color', c), cell('Style', 1 if pr['bold'] else 0),
            cell('Size', num(size_pt / 72), 'PT')) for i, c in enumerate(colors))
        # Visio wraps text at the shape width: give the box room (centred on the same point)
        pad = w_px * 0.6 + pr['size']
        left -= pad / 2 if anchor == 'middle' else (pad if anchor == 'end' else 0)
        w_px += pad
        pinx = (left + w_px / 2) * IN_PER_PX
        sid = self.next_id
        self.next_id += 1
        self.shapes.append(
            '<Shape ID="%d" NameU="Text.%d" Name="Text.%d" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">%s%s%s'
            '%s%s%s'
            '<Section N="Character">%s</Section>'
            '<Section N="Paragraph"><Row IX="0">%s</Row></Section>'
            '<Section N="Geometry" IX="0">%s%s%s%s'
            '<Row T="RelMoveTo" IX="1"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>'
            '<Row T="RelLineTo" IX="2"><Cell N="X" V="1"/><Cell N="Y" V="0"/></Row>'
            '<Row T="RelLineTo" IX="3"><Cell N="X" V="1"/><Cell N="Y" V="1"/></Row>'
            '<Row T="RelLineTo" IX="4"><Cell N="X" V="0"/><Cell N="Y" V="1"/></Row>'
            '<Row T="RelLineTo" IX="5"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row></Section>'
            '<Text><pp IX="0"/>%s</Text></Shape>' % (
                sid, sid, sid, self._xform(pinx, piny, w_px * IN_PER_PX, h_px * IN_PER_PX),
                cell('LinePattern', 0), fill_cells({'color': halo[0], 'alpha': 1.0}) if halo else cell('FillPattern', 0),
                cell('LeftMargin', 0, 'PT'), cell('RightMargin', 0, 'PT'), cell('TopMargin', 0, 'PT') + cell('BottomMargin', 0, 'PT')
                + cell('VerticalAlign', 0),
                char_rows,
                cell('HorzAlign', {'middle': 1, 'end': 2}.get(anchor, 0)),
                cell('NoFill', 0 if halo else 1), cell('NoLine', 1), cell('NoShow', 0), cell('NoSnap', 0),
                ''.join(parts)))

    def xml(self, sym, level):
        props = [('OGNId', 'OGN id', sym['id']), ('OGNName', 'OGN name', sym['name']),
                 ('OGNLevel', 'OGN level', level), ('OGNCategory', 'OGN category', sym['category']),
                 ('Meaning', 'Meaning', sym['meaning'])]
        prop_rows = ''.join(
            '<Row N="%s">%s%s%s%s%s%s</Row>' % (n, cell('Value', v, 'STR'), cell('Prompt', ''), cell('Label', lab),
                                               cell('Format', ''), cell('Type', 0), cell('Invisible', 0))
            for n, lab, v in props)
        group = (
            '<Shape ID="1" NameU="%s" Name="%s" Type="Group" LineStyle="0" FillStyle="0" TextStyle="0">'
            '%s%s%s%s%s%s%s%s%s%s%s%s'
            '<Section N="User"><Row N="OGNId">%s%s</Row></Section>'
            '<Section N="Property">%s</Section>'
            '<Shapes>%s</Shapes></Shape>') % (
            q(sym['name']), q(sym['name']),
            cell('PinX', num(self.wi / 2)), cell('PinY', num(self.hi / 2)), cell('Width', num(self.wi)),
            cell('Height', num(self.hi)), cell('LocPinX', num(self.wi / 2), f='Width*0.5'),
            cell('LocPinY', num(self.hi / 2), f='Height*0.5'), cell('Angle', 0), cell('FlipX', 0), cell('FlipY', 0),
            cell('ResizeMode', 0), cell('LinePattern', 0), cell('FillPattern', 0),
            cell('Value', sym['id'], 'STR'), cell('Prompt', ''), prop_rows, ''.join(self.shapes))
        return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
                '<MasterContents xmlns="%s" xmlns:r="%s" xml:space="preserve"><Shapes>%s</Shapes></MasterContents>'
                % (NS, RNS, group))


INK = bp.INK

# ---------------------------------------------------------------- package parts

STYLE0 = ''.join([
    cell('EnableLineProps', 1), cell('EnableFillProps', 1), cell('EnableTextProps', 1), cell('HideForApply', 0),
    cell('LineWeight', '0.01041666666666667', 'PT'), cell('LineColor', 0), cell('LinePattern', 1), cell('Rounding', 0, 'MM'),
    cell('EndArrowSize', 2), cell('BeginArrow', 0), cell('EndArrow', 0), cell('LineCap', 0), cell('BeginArrowSize', 2),
    cell('LineColorTrans', 0), cell('CompoundType', 0), cell('FillForegnd', 1), cell('FillBkgnd', 0),
    cell('FillPattern', 1), cell('ShdwForegnd', 0), cell('ShdwPattern', 0), cell('FillForegndTrans', 0),
    cell('FillBkgndTrans', 0), cell('ShdwForegndTrans', 0), cell('ShapeShdwType', 0), cell('ShapeShdwOffsetX', 0),
    cell('ShapeShdwOffsetY', 0), cell('ShapeShdwObliqueAngle', 0), cell('ShapeShdwScaleFactor', 1),
    cell('ShapeShdwBlur', 0), cell('ShapeShdwShow', 0), cell('LeftMargin', 0, 'PT'), cell('RightMargin', 0, 'PT'),
    cell('TopMargin', 0, 'PT'), cell('BottomMargin', 0, 'PT'), cell('VerticalAlign', 1), cell('TextBkgnd', 0),
    cell('DefaultTabStop', 0.5), cell('TextDirection', 0), cell('TextBkgndTrans', 0), cell('LockTextEdit', 0),
    cell('QuickStyleLineColor', 100), cell('QuickStyleFillColor', 100), cell('QuickStyleShadowColor', 100),
    cell('QuickStyleFontColor', 100), cell('QuickStyleLineMatrix', 100), cell('QuickStyleFillMatrix', 100),
    cell('QuickStyleEffectsMatrix', 100), cell('QuickStyleFontMatrix', 100), cell('QuickStyleType', 0),
    cell('QuickStyleVariation', 0),
    '<Section N="Character"><Row IX="0">%s</Row></Section>' % ''.join([
        cell('Font', 'Calibri'), cell('Color', 0), cell('Style', 0), cell('Case', 0), cell('Pos', 0),
        cell('FontScale', 1), cell('Size', 0.1666666666666667), cell('DblUnderline', 0), cell('Overline', 0),
        cell('Strikethru', 0), cell('DoubleStrikethrough', 0), cell('Letterspace', 0), cell('ColorTrans', 0),
        cell('AsianFont', 0), cell('ComplexScriptFont', 0), cell('ComplexScriptSize', -1), cell('LangID', 'en-US')]),
    '<Section N="Paragraph"><Row IX="0">%s</Row></Section>' % ''.join([
        cell('IndFirst', 0), cell('IndLeft', 0), cell('IndRight', 0), cell('SpLine', -1.2), cell('SpBefore', 0),
        cell('SpAfter', 0), cell('HorzAlign', 1), cell('Bullet', 0), cell('BulletStr', ''), cell('BulletFont', 0),
        cell('TextPosAfterBullet', 0), cell('Flags', 0)]),
])


def document_xml(kind):
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<VisioDocument xmlns="%s" xmlns:r="%s" xml:space="preserve">'
            '<DocumentSettings TopPage="0" DefaultTextStyle="0" DefaultLineStyle="0" DefaultFillStyle="0" '
            'DefaultGuideStyle="0"><GlueSettings>9</GlueSettings><SnapSettings>65847</SnapSettings>'
            '<SnapExtensions>34</SnapExtensions><SnapAngles/><DynamicGridEnabled>1</DynamicGridEnabled>'
            '<ProtectStyles>0</ProtectStyles><ProtectShapes>0</ProtectShapes><ProtectMasters>0</ProtectMasters>'
            '<ProtectBkgnds>0</ProtectBkgnds></DocumentSettings>'
            '<Colors><ColorEntry IX="0" RGB="#000000"/><ColorEntry IX="1" RGB="#FFFFFF"/></Colors>'
            '<FaceNames><FaceName NameU="Arial" UnicodeRanges="-536859905 -1073711037 9 0" CharSets="1073742335 -65536" '
            'Panose="2 11 6 4 2 2 2 2 2 4" Flags="325"/></FaceNames>'
            '<StyleSheets><StyleSheet ID="0" NameU="No Style" IsCustomNameU="1" Name="No Style" IsCustomName="1">%s'
            '</StyleSheet></StyleSheets>'
            '<DocumentSheet NameU="TheDoc" IsCustomNameU="1" Name="TheDoc" IsCustomName="1" LineStyle="0" '
            'FillStyle="0" TextStyle="0">%s%s</DocumentSheet></VisioDocument>') % (
        NS, RNS, STYLE0, cell('OutputFormat', 0), cell('LockPreview', 0))


def content_types(n_masters, with_pages):
    o = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
         '<Default Extension="xml" ContentType="application/xml"/>',
         '<Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.%s.main+xml"/>'
         % ('drawing' if with_pages else 'stencil'),
         '<Override PartName="/visio/masters/masters.xml" ContentType="application/vnd.ms-visio.masters+xml"/>',
         '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
         '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
         '<Override PartName="/visio/windows.xml" ContentType="application/vnd.ms-visio.windows+xml"/>']
    o += ['<Override PartName="/visio/masters/master%d.xml" ContentType="application/vnd.ms-visio.master+xml"/>' % i
          for i in range(1, n_masters + 1)]
    if with_pages:
        o += ['<Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/>',
              '<Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/>']
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">%s</Types>' % ''.join(o))


def rels(items):
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n<Relationships xmlns="%s">%s</Relationships>' % (
        PKG_RELS, ''.join('<Relationship Id="%s" Type="%s" Target="%s"/>' % (i, t, g) for i, t, g in items)))


def core_xml():
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" '
            'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
            '<dc:title>%s</dc:title><dc:subject>%s</dc:subject><dc:creator>GenogramAI</dc:creator>'
            '<cp:keywords>genogram; Open Genogram Notation; OGN; family therapy</cp:keywords>'
            '<dc:description>%s</dc:description><dc:language>en-US</dc:language></cp:coreProperties>') % (
        q(TITLE), q(bp.LICENCE), q('Genogram symbols for Visio. ' + bp.LICENCE))


def app_xml():
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
            'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
            '<Application>Open Genogram Notation build-vssx.py</Application><Company>GenogramAI</Company><AppVersion>16.0000</AppVersion>'
            '</Properties>')


def windows_xml(stencil):
    if stencil:
        win = ('<Window ID="0" WindowType="Stencil" WindowState="67109889" WindowLeft="0" WindowTop="0" '
               'WindowWidth="300" WindowHeight="600" ContainerType="Doc" Document="open-genogram-notation.vssx"/>')
    else:
        win = ('<Window ID="0" WindowType="Drawing" WindowState="1073741824" WindowLeft="0" WindowTop="0" '
               'WindowWidth="1200" WindowHeight="800" ContainerType="Page" Page="0" ViewScale="-1" ViewCenterX="0" '
               'ViewCenterY="0"><ShowRulers>1</ShowRulers><ShowGrid>1</ShowGrid><ShowPageBreaks>0</ShowPageBreaks>'
               '<ShowGuides>1</ShowGuides><ShowConnectionPoints>1</ShowConnectionPoints><GlueSettings>9</GlueSettings>'
               '<SnapSettings>65847</SnapSettings><SnapExtensions>34</SnapExtensions><SnapAngles/>'
               '<DynamicGridEnabled>1</DynamicGridEnabled><TabSplitterPos>0.5</TabSplitterPos></Window>')
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<Windows ClientWidth="1200" ClientHeight="800" xmlns="%s" xmlns:r="%s" xml:space="preserve">%s</Windows>'
            % (NS, RNS, win))


def master_entry(i, sym, mw, level):
    prompt = '%s (OGN id: %s, %s)' % (sym['meaning'], sym['id'], level)
    return ('<Master ID="%d" NameU="%s" IsCustomNameU="1" Name="%s" IsCustomName="1" Prompt="%s" IconSize="1" '
            'AlignName="2" MatchByName="0" IconUpdate="1" UniqueID="%s" BaseID="%s" PatternFlags="0" Hidden="0" '
            'MasterType="2">'
            '<PageSheet LineStyle="0" FillStyle="0" TextStyle="0">%s%s%s%s%s%s</PageSheet>'
            '<Rel r:id="rId%d"/></Master>') % (
        i, q(sym['name']), q(sym['name']), q(prompt), guid('u', sym['id']), guid('b', sym['id']),
        cell('PageWidth', num(mw.wi)), cell('PageHeight', num(mw.hi)), cell('ShdwOffsetX', 0), cell('ShdwOffsetY', 0),
        cell('PageScale', 1, 'IN_F'), cell('DrawingScale', 1, 'IN_F'), i)


def page_xml(placements):
    """placements: (master id, x, y, w, h, master shapes xml) for the check drawing.
    Instances reference the master; sub-shapes reference the master's shapes by MasterShape."""
    shapes = []
    sid = 1
    for mid, name, x, y, w, h, n_sub, label in placements:
        subs = ''.join('<Shape ID="%d" Type="Shape" MasterShape="%d"/>' % (sid + 1 + k, k + 2) for k in range(n_sub))
        shapes.append('<Shape ID="%d" NameU="%s" Name="%s" Type="Group" Master="%d">%s%s%s%s<Shapes>%s</Shapes></Shape>' % (
            sid, q(name), q(name), mid, cell('PinX', num(x)), cell('PinY', num(y)), cell('Width', num(w)),
            cell('Height', num(h)), subs))
        sid += 1 + n_sub
        shapes.append(
            '<Shape ID="%d" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">%s%s%s%s%s%s%s%s'
            '<Section N="Character"><Row IX="0">%s%s</Row></Section><Text>%s</Text></Shape>' % (
                sid, cell('PinX', num(x)), cell('PinY', num(y - h / 2 - 0.14)), cell('Width', 1.4), cell('Height', 0.2),
                cell('LocPinX', 0.7), cell('LocPinY', 0.1), cell('LinePattern', 0), cell('FillPattern', 0),
                cell('Size', num(6 / 72), 'PT'), cell('Font', 'Arial'), escape(label)))
        sid += 1
    return ('<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<PageContents xmlns="%s" xmlns:r="%s" xml:space="preserve"><Shapes>%s</Shapes></PageContents>'
            % (NS, RNS, ''.join(shapes)))


def build(out, vsdx=None):
    data = json.load(open(os.path.join(HERE, 'dist', 'genogram-symbols.json'), encoding='utf-8'))
    syms = data['symbols']
    core = bp.core_ids()
    cat_order = [c['id'] for c in data['categories']]
    syms = sorted(syms, key=lambda s: cat_order.index(s['category']))  # stable: dataset order within category
    masters = []
    for i, sym in enumerate(syms, 1):
        prims, W, H = bp.symbol_prims(sym)
        mw = MasterWriter(W, H)
        for pr in prims:
            mw.add_prim(pr, sym['id'])
        if not mw.shapes:
            raise SystemExit('empty master: ' + sym['id'])
        level = 'Core' if sym['id'] in core else 'Extended'
        masters.append((i, sym, mw, level))

    def write(path, drawing):
        z = zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED)
        z.writestr('[Content_Types].xml', content_types(len(masters), drawing))
        z.writestr('_rels/.rels', rels([
            ('rId1', VREL + 'document', 'visio/document.xml'),
            ('rId2', PKG_RELS.replace('package/2006/relationships', 'package/2006/relationships/metadata/core-properties'),
             'docProps/core.xml'),
            ('rId3', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties',
             'docProps/app.xml')]))
        z.writestr('docProps/core.xml', core_xml())
        z.writestr('docProps/app.xml', app_xml())
        drels = [('rId1', VREL + 'masters', 'masters/masters.xml'), ('rId2', VREL + 'windows', 'windows.xml')]
        if drawing:
            drels.append(('rId3', VREL + 'pages', 'pages/pages.xml'))
        z.writestr('visio/_rels/document.xml.rels', rels(drels))
        z.writestr('visio/document.xml', document_xml('drawing' if drawing else 'stencil'))
        z.writestr('visio/windows.xml', windows_xml(not drawing))
        z.writestr('visio/masters/_rels/masters.xml.rels',
                   rels([('rId%d' % i, VREL + 'master', 'master%d.xml' % i) for i, *_ in masters]))
        z.writestr('visio/masters/masters.xml', (
            '<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
            '<Masters xmlns="%s" xmlns:r="%s" xml:space="preserve">%s</Masters>') % (
            NS, RNS, ''.join(master_entry(i, sym, mw, lvl) for i, sym, mw, lvl in masters)))
        for i, sym, mw, lvl in masters:
            z.writestr('visio/masters/master%d.xml' % i, mw.xml(sym, lvl))
        if drawing:
            cols, cw, rh = 12, 1.6, 1.25
            rows = math.ceil(len(masters) / cols)
            pw, ph = cols * cw + 0.4, rows * rh + 0.4
            pl = []
            for k, (i, sym, mw, lvl) in enumerate(masters):
                r, c = divmod(k, cols)
                x = 0.2 + cw * (c + 0.5)
                y = ph - 0.2 - rh * r - 0.55
                pl.append((i, sym['name'], x, y, mw.wi, mw.hi, len(mw.shapes), '%s\n%s' % (sym['name'], sym['id'])))
            z.writestr('visio/pages/_rels/pages.xml.rels', rels([('rId1', VREL + 'page', 'page1.xml')]))
            z.writestr('visio/pages/page1.xml', page_xml(pl))
            z.writestr('visio/pages/_rels/page1.xml.rels',
                       rels([('rId%d' % i, VREL + 'master', '../masters/master%d.xml' % i) for i, *_ in masters]))
            z.writestr('visio/pages/pages.xml', (
                '<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n'
                '<Pages xmlns="%s" xmlns:r="%s" xml:space="preserve"><Page ID="0" NameU="All symbols" Name="All symbols" '
                'ViewScale="-1" ViewCenterX="0" ViewCenterY="0"><PageSheet LineStyle="0" FillStyle="0" TextStyle="0">'
                '%s%s%s%s%s%s</PageSheet><Rel r:id="rId1"/></Page></Pages>') % (
                NS, RNS, cell('PageWidth', num(pw)), cell('PageHeight', num(ph)), cell('ShdwOffsetX', 0),
                cell('ShdwOffsetY', 0), cell('PageScale', 1, 'IN_F'), cell('DrawingScale', 1, 'IN_F')))
        z.close()
        # every XML part must parse
        with zipfile.ZipFile(path) as zz:
            for n in zz.namelist():
                ET.fromstring(zz.read(n))

    os.makedirs(os.path.dirname(out), exist_ok=True)
    write(out, False)
    if vsdx:
        write(vsdx, True)
    print(json.dumps({'masters': len(masters), 'shapes': sum(len(m[2].shapes) for m in masters),
                      'geometry_sections': sum(m[2].n_geom for m in masters), 'out': out, 'vsdx': vsdx}))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--vsdx', help='also write a drawing with every master placed on one page (for checking)')
    a = ap.parse_args()
    build(a.out, a.vsdx)
