#!/usr/bin/env python3
"""Build office/open-genogram-notation-shapes.pptx: an editable PowerPoint shape library for
Open Genogram Notation (also opens in Google Slides and Keynote).

Every symbol is converted from its reference SVG in dist/genogram-symbols.json into native
DrawingML shapes (rectangles, ovals, diamonds, straight connectors, freeforms with Bezier
curves, text boxes), grouped per symbol and named with the symbol id. Clip paths and pattern
fills are resolved geometrically (shapely), so half-fills and heritage patterns are native too.
A symbol only falls back to a high-resolution picture (rsvg-convert) if the conversion fails.

    python3 -m venv .venv && .venv/bin/pip install python-pptx shapely
    .venv/bin/python scripts/build-pptx.py            # writes office/open-genogram-notation-shapes.pptx

Needs node (for the example slide, rendered with the reference renderer in lib/) and,
only for picture fallbacks, rsvg-convert.
"""
import copy
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from shapely.geometry import LineString, MultiLineString, Point, Polygon, GeometryCollection
from shapely.geometry.base import BaseGeometry
from shapely.ops import linemerge, unary_union

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'office', 'open-genogram-notation-shapes.pptx')
SVGNS = '{http://www.w3.org/2000/svg}'
A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
INK = '0F172A'
MUTED = '64748B'
FONT = 'Arial'
EMU_PER_IN = 914400
LICENCE = ('CC BY 4.0 — Genogram symbols from GenogramAI '
           '(Open Genogram Notation, https://genogramai.com/notation)')

# ---------------------------------------------------------------- affine matrices (SVG order a b c d e f)

def mmul(m, n):
    a, b, c, d, e, f = m
    a2, b2, c2, d2, e2, f2 = n
    return (a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2,
            a * e2 + c * f2 + e, b * e2 + d * f2 + f)

IDENT = (1, 0, 0, 1, 0, 0)

def mapply(m, p):
    a, b, c, d, e, f = m
    return (a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f)

def minv(m):
    a, b, c, d, e, f = m
    det = a * d - b * c
    ia, ib, ic, id_ = d / det, -b / det, -c / det, a / det
    return (ia, ib, ic, id_, -(ia * e + ic * f), -(ib * e + id_ * f))

def mscale(m):
    return math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))

def axis_aligned(m):
    return abs(m[1]) < 1e-9 and abs(m[2]) < 1e-9

def parse_transform(s):
    m = IDENT
    if not s:
        return m
    for name, args in re.findall(r'(\w+)\s*\(([^)]*)\)', s):
        v = [float(x) for x in re.split(r'[\s,]+', args.strip()) if x]
        if name == 'translate':
            t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale':
            t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            r = math.radians(v[0])
            t = (math.cos(r), math.sin(r), -math.sin(r), math.cos(r), 0, 0)
            if len(v) == 3:
                t = mmul(mmul((1, 0, 0, 1, v[1], v[2]), t), (1, 0, 0, 1, -v[1], -v[2]))
        elif name == 'matrix':
            t = tuple(v)
        elif name == 'skewX':
            t = (1, 0, math.tan(math.radians(v[0])), 1, 0, 0)
        elif name == 'skewY':
            t = (1, math.tan(math.radians(v[0])), 0, 1, 0, 0)
        else:
            raise ValueError('transform ' + name)
        m = mmul(m, t)
    return m

# ---------------------------------------------------------------- path parsing -> absolute segments

def _arc_to_cubics(p0, rx, ry, phi, large, sweep, p1):
    """SVG endpoint arc -> list of cubic segments ((c1, c2, end), ...)."""
    if rx == 0 or ry == 0 or p0 == p1:
        return [(p0, p1, p1)]
    rx, ry = abs(rx), abs(ry)
    ph = math.radians(phi)
    cp, sp = math.cos(ph), math.sin(ph)
    dx, dy = (p0[0] - p1[0]) / 2, (p0[1] - p1[1]) / 2
    x1 = cp * dx + sp * dy
    y1 = -sp * dx + cp * dy
    lam = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry)
    if lam > 1:
        rx *= math.sqrt(lam)
        ry *= math.sqrt(lam)
    num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
    den = rx * rx * y1 * y1 + ry * ry * x1 * x1
    co = math.sqrt(max(0, num / den)) if den else 0
    if large == sweep:
        co = -co
    cx1 = co * rx * y1 / ry
    cy1 = -co * ry * x1 / rx
    cx = cp * cx1 - sp * cy1 + (p0[0] + p1[0]) / 2
    cy = sp * cx1 + cp * cy1 + (p0[1] + p1[1]) / 2

    def ang(u, v):
        a = math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])
        return a
    t1 = ang((1, 0), ((x1 - cx1) / rx, (y1 - cy1) / ry))
    dt = ang(((x1 - cx1) / rx, (y1 - cy1) / ry), ((-x1 - cx1) / rx, (-y1 - cy1) / ry))
    if not sweep and dt > 0:
        dt -= 2 * math.pi
    elif sweep and dt < 0:
        dt += 2 * math.pi
    n = max(1, int(math.ceil(abs(dt) / (math.pi / 2) - 1e-9)))
    d = dt / n
    k = 4 / 3 * math.tan(d / 4)
    out = []

    def pt(t):
        return (cx + rx * math.cos(t) * cp - ry * math.sin(t) * sp,
                cy + rx * math.cos(t) * sp + ry * math.sin(t) * cp)

    def der(t):
        return (-rx * math.sin(t) * cp - ry * math.cos(t) * sp,
                -rx * math.sin(t) * sp + ry * math.cos(t) * cp)
    t = t1
    for _ in range(n):
        a0, a1 = pt(t), pt(t + d)
        d0, d1 = der(t), der(t + d)
        out.append(((a0[0] + k * d0[0], a0[1] + k * d0[1]),
                    (a1[0] - k * d1[0], a1[1] - k * d1[1]), a1))
        t += d
    out[-1] = (out[-1][0], out[-1][1], p1)
    return out


def parse_path(d):
    """-> list of subpaths; each {'segs': [('L', p) | ('C', c1, c2, p) | ('Q', c, p)], 'start': p, 'closed': bool}
    plus raw command list (for circle detection)."""
    toks = re.findall(r'[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?', d)
    i = 0
    subs = []
    cur = None
    pos = (0.0, 0.0)
    start = (0.0, 0.0)
    cmd = None
    last_c2 = None
    last_q = None
    raw = []

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v

    def flag():
        # arc flags may be written without separators ("011")
        nonlocal i
        t = toks[i]
        if len(t) > 1 and t[0] in '01' and not t.startswith(('0.', '1.')):
            toks[i] = t[1:]
            return int(t[0])
        i += 1
        return int(float(t))
    while i < len(toks):
        t = toks[i]
        if re.match(r'[A-Za-z]', t):
            cmd = t
            i += 1
            if cmd in 'Zz':
                if cur is not None:
                    cur['closed'] = True
                    pos = start
                raw.append(('Z',))
                cur = None
                last_c2 = last_q = None
                continue
        elif cmd is None:
            raise ValueError('bad path')
        rel = cmd.islower()
        C = cmd.upper()
        ox, oy = (pos if rel else (0.0, 0.0))
        if C == 'M':
            p = (ox + num(), oy + num())
            cur = {'start': p, 'segs': [], 'closed': False}
            subs.append(cur)
            pos = start = p
            raw.append(('M', p))
            cmd = 'l' if rel else 'L'
            last_c2 = last_q = None
            continue
        if cur is None:
            cur = {'start': pos, 'segs': [], 'closed': False}
            subs.append(cur)
            start = pos
        if C == 'L':
            p = (ox + num(), oy + num())
            cur['segs'].append(('L', p))
            raw.append(('L', p))
            last_c2 = last_q = None
        elif C == 'H':
            p = ((pos[0] if rel else 0) + num(), pos[1])
            cur['segs'].append(('L', p))
            raw.append(('L', p))
            last_c2 = last_q = None
        elif C == 'V':
            p = (pos[0], (pos[1] if rel else 0) + num())
            cur['segs'].append(('L', p))
            raw.append(('L', p))
            last_c2 = last_q = None
        elif C == 'C':
            c1 = (ox + num(), oy + num())
            c2 = (ox + num(), oy + num())
            p = (ox + num(), oy + num())
            cur['segs'].append(('C', c1, c2, p))
            raw.append(('C',))
            last_c2, last_q = c2, None
        elif C == 'S':
            c1 = (2 * pos[0] - last_c2[0], 2 * pos[1] - last_c2[1]) if last_c2 else pos
            c2 = (ox + num(), oy + num())
            p = (ox + num(), oy + num())
            cur['segs'].append(('C', c1, c2, p))
            raw.append(('C',))
            last_c2, last_q = c2, None
        elif C == 'Q':
            c = (ox + num(), oy + num())
            p = (ox + num(), oy + num())
            cur['segs'].append(('Q', c, p))
            raw.append(('Q',))
            last_q, last_c2 = c, None
        elif C == 'T':
            c = (2 * pos[0] - last_q[0], 2 * pos[1] - last_q[1]) if last_q else pos
            p = (ox + num(), oy + num())
            cur['segs'].append(('Q', c, p))
            raw.append(('Q',))
            last_q, last_c2 = c, None
        elif C == 'A':
            rx, ry, phi = num(), num(), num()
            la, sw = flag(), flag()
            p = (ox + num(), oy + num())
            for c1, c2, e in _arc_to_cubics(pos, rx, ry, phi, la, sw, p):
                cur['segs'].append(('C', c1, c2, e))
            raw.append(('A', rx, ry, phi, la, sw, pos, p))
            last_c2 = last_q = None
        else:
            raise ValueError('path cmd ' + C)
        pos = p
    return subs, raw


def transform_subs(subs, m):
    out = []
    for s in subs:
        segs = []
        for seg in s['segs']:
            segs.append((seg[0],) + tuple(mapply(m, q) for q in seg[1:]))
        out.append({'start': mapply(m, s['start']), 'segs': segs, 'closed': s['closed']})
    return out


def flatten(sub, steps=24):
    pts = [sub['start']]
    for seg in sub['segs']:
        p0 = pts[-1]
        if seg[0] == 'L':
            pts.append(seg[1])
        elif seg[0] == 'C':
            c1, c2, p = seg[1:]
            for k in range(1, steps + 1):
                t = k / steps
                u = 1 - t
                pts.append((u ** 3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * p[0],
                            u ** 3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * p[1]))
        elif seg[0] == 'Q':
            c, p = seg[1:]
            for k in range(1, steps + 1):
                t = k / steps
                u = 1 - t
                pts.append((u * u * p0[0] + 2 * u * t * c[0] + t * t * p[0],
                            u * u * p0[1] + 2 * u * t * c[1] + t * t * p[1]))
    return pts


def subs_to_polygon(subs):
    geom = None
    for s in subs:
        pts = flatten(s)
        if len(pts) < 3:
            continue
        pg = Polygon(pts).buffer(0)
        if pg.is_empty:
            continue
        geom = pg if geom is None else geom.symmetric_difference(pg)
    return geom if geom is not None else Polygon()


def subs_to_lines(subs):
    lines = []
    for s in subs:
        pts = flatten(s)
        if s['closed']:
            pts = pts + [pts[0]]
        if len(pts) >= 2:
            lines.append(LineString(pts))
    return MultiLineString(lines) if lines else MultiLineString()


def geom_to_subs(g):
    """shapely geometry -> list of straight-segment subpaths"""
    subs = []
    if g is None or g.is_empty:
        return subs
    if isinstance(g, Polygon):
        for ring in [g.exterior] + list(g.interiors):
            c = list(ring.coords)[:-1]
            subs.append({'start': c[0], 'segs': [('L', p) for p in c[1:]], 'closed': True})
    elif isinstance(g, LineString):
        c = list(g.coords)
        subs.append({'start': c[0], 'segs': [('L', p) for p in c[1:]], 'closed': False})
    elif hasattr(g, 'geoms'):
        for gg in g.geoms:
            subs.extend(geom_to_subs(gg))
    return subs

# ---------------------------------------------------------------- styles

NAMED = {'white': 'FFFFFF', 'black': '000000', 'none': None, 'red': 'FF0000', 'transparent': None}


def parse_color(v):
    """-> (hex6, alpha) or None"""
    if v is None:
        return None
    v = v.strip()
    if v in NAMED:
        return None if NAMED[v] is None else (NAMED[v], 1.0)
    if v.startswith('#'):
        h = v[1:]
        if len(h) == 3:
            return (''.join(ch * 2 for ch in h).upper(), 1.0)
        if len(h) == 6:
            return (h.upper(), 1.0)
        if len(h) == 8:
            return (h[:6].upper(), int(h[6:], 16) / 255)
    m = re.match(r'rgba?\(([^)]*)\)', v)
    if m:
        p = [x.strip() for x in m.group(1).split(',')]
        return ('%02X%02X%02X' % tuple(int(float(x)) for x in p[:3]), float(p[3]) if len(p) > 3 else 1.0)
    raise ValueError('colour ' + v)


INHERITED = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin',
             'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor',
             'fill-rule']
DEFAULT_STYLE = {'fill': '#000', 'stroke': 'none', 'stroke-width': '1', 'opacity': 1.0}


def child_style(parent, el):
    st = dict(parent)
    st['opacity'] = parent.get('opacity', 1.0)
    attrs = dict(el.attrib)
    if 'style' in attrs:
        for part in attrs.pop('style').split(';'):
            if ':' in part:
                k, v = part.split(':', 1)
                attrs[k.strip()] = v.strip()
    for k in INHERITED:
        if k in attrs:
            st[k] = attrs[k]
    if 'opacity' in attrs:
        st['opacity'] = st['opacity'] * float(attrs['opacity'])
    return st

# ---------------------------------------------------------------- primitives (coordinates in output px)
# Each prim: dict(kind=..., ...). Strokes: dict(color, alpha, width_px, dash list (px), cap, join)


def stroke_of(st, m, norm=1.0):
    c = parse_color(st.get('stroke', 'none')) if not str(st.get('stroke', 'none')).startswith('url(') else None
    if not c:
        return None
    w = float(st.get('stroke-width', 1))
    if w <= 0:
        return None
    alpha = c[1] * float(st.get('stroke-opacity', 1)) * st.get('opacity', 1.0)
    dash = st.get('stroke-dasharray')
    dl = None
    if dash and dash != 'none':
        dl = [float(x) for x in re.split(r'[\s,]+', dash.strip()) if x]
        if len(dl) % 2:
            dl = dl * 2
    return {'color': c[0], 'alpha': alpha, 'width': w * mscale(m) * norm, 'wraw': w, 'dash': dl,
            'cap': st.get('stroke-linecap', 'butt'), 'join': st.get('stroke-linejoin', 'miter')}


def fill_of(st):
    f = st.get('fill', '#000')
    if f.startswith('url('):
        return None
    c = parse_color(f)
    if not c:
        return None
    return {'color': c[0], 'alpha': c[1] * float(st.get('fill-opacity', 1)) * st.get('opacity', 1.0)}


class Converter:
    """SVG element tree -> list of prims (nested lists for named sub-groups)."""

    def __init__(self, root, skip_root_text=False, subgroup_titles=False, stroke_norm=1.0):
        # stroke_norm undoes the outer viewBox->display scale so line weights stay in viewBox units
        # (1 unit of stroke-width = 1 pt) even for symbols whose SVG is displayed enlarged.
        self.norm = stroke_norm
        self.root = root
        self.ids = {el.get('id'): el for el in root.iter() if el.get('id')}
        self.skip_root_text = skip_root_text
        self.subgroup_titles = subgroup_titles

    def run(self, base):
        out = []
        st = dict(DEFAULT_STYLE)
        self._children(self.root, base, st, None, out, is_root=True)
        return out

    # -- viewport of an <svg> element
    @staticmethod
    def viewport(el, outer=True):
        vb = el.get('viewBox')
        W = el.get('width')
        H = el.get('height')
        x = float(el.get('x', 0)) if not outer else 0
        y = float(el.get('y', 0)) if not outer else 0
        if not vb:
            return (1, 0, 0, 1, x, y), (float(W or 0), float(H or 0))
        mx, my, vw, vh = [float(v) for v in re.split(r'[\s,]+', vb.strip())]
        W = float(W) if W and not W.endswith('%') else vw
        H = float(H) if H and not H.endswith('%') else vh
        s = min(W / vw, H / vh)
        tx = x + (W - vw * s) / 2 - mx * s
        ty = y + (H - vh * s) / 2 - my * s
        return (s, 0, 0, s, tx, ty), (W, H)

    def _children(self, el, m, st, clip, out, is_root=False):
        for ch in el:
            tag = ch.tag.replace(SVGNS, '')
            if tag in ('defs', 'title', 'desc', 'clipPath', 'pattern', 'style', 'metadata'):
                continue
            if is_root and self.skip_root_text and tag == 'text':
                continue
            self._element(ch, tag, m, st, clip, out)

    def _clip_geom(self, ref, m):
        cid = re.match(r'url\(#([^)]+)\)', ref).group(1)
        cp = self.ids[cid]
        geoms = []
        for ch in cp:
            tag = ch.tag.replace(SVGNS, '')
            cm = mmul(m, parse_transform(ch.get('transform')))
            subs = self._subs_for(ch, tag)
            if subs is None:
                continue
            geoms.append(subs_to_polygon(transform_subs(subs, cm)))
        return unary_union(geoms)

    @staticmethod
    def _subs_for(el, tag):
        """geometry of a basic shape as path subpaths (local coords)"""
        g = lambda k, d=0: float(el.get(k, d))
        if tag == 'rect':
            x, y, w, h = g('x'), g('y'), g('width'), g('height')
            return [{'start': (x, y), 'segs': [('L', (x + w, y)), ('L', (x + w, y + h)), ('L', (x, y + h))],
                     'closed': True}]
        if tag == 'circle' or tag == 'ellipse':
            cx, cy = g('cx'), g('cy')
            rx = g('r') if tag == 'circle' else g('rx')
            ry = g('r') if tag == 'circle' else g('ry')
            k = 0.5522847498
            return [{'start': (cx + rx, cy), 'segs': [
                ('C', (cx + rx, cy + k * ry), (cx + k * rx, cy + ry), (cx, cy + ry)),
                ('C', (cx - k * rx, cy + ry), (cx - rx, cy + k * ry), (cx - rx, cy)),
                ('C', (cx - rx, cy - k * ry), (cx - k * rx, cy - ry), (cx, cy - ry)),
                ('C', (cx + k * rx, cy - ry), (cx + rx, cy - k * ry), (cx + rx, cy))], 'closed': True}]
        if tag == 'line':
            return [{'start': (g('x1'), g('y1')), 'segs': [('L', (g('x2'), g('y2')))], 'closed': False}]
        if tag in ('polygon', 'polyline'):
            v = [float(x) for x in re.split(r'[\s,]+', el.get('points').strip()) if x]
            pts = list(zip(v[0::2], v[1::2]))
            return [{'start': pts[0], 'segs': [('L', p) for p in pts[1:]], 'closed': tag == 'polygon'}]
        if tag == 'path':
            return parse_path(el.get('d'))[0]
        return None

    def _element(self, el, tag, m, st, clip, out):
        m = mmul(m, parse_transform(el.get('transform')))
        st = child_style(st, el)
        if el.get('clip-path'):
            cg = self._clip_geom(el.get('clip-path'), m)
            clip = cg if clip is None else clip.intersection(cg)
        if tag == 'g':
            title = el.find(SVGNS + 'title')
            if self.subgroup_titles and title is not None:
                sub = []
                self._children(el, m, st, clip, sub)
                out.append({'kind': 'group', 'name': title.text, 'items': sub})
            else:
                self._children(el, m, st, clip, out)
            return
        if tag == 'svg':
            vm, _ = self.viewport(el, outer=False)
            self._children(el, mmul(m, vm), st, clip, out)
            return
        if tag == 'text':
            self._text(el, m, st, out)
            return
        if tag == 'rect' and (str(el.get('width', '')).endswith('%') or str(el.get('height', '')).endswith('%')):
            return  # full-canvas background
        subs = self._subs_for(el, tag)
        if subs is None:
            raise ValueError('unsupported element <%s>' % tag)
        stroke = stroke_of(st, m, self.norm)
        fill = fill_of(st) if tag not in ('line', 'polyline') else None
        pattern = None
        f = st.get('fill', '')
        if tag not in ('line', 'polyline') and f.startswith('url('):
            pattern = self.ids[re.match(r'url\(#([^)]+)\)', f).group(1)]
        if clip is not None or pattern is not None:
            self._geometric(el, tag, subs, m, st, clip, fill, stroke, pattern, out)
            return
        prim = self._native(el, tag, subs, m, fill, stroke)
        out.append(prim)

    # -- native recognisers
    def _native(self, el, tag, subs, m, fill, stroke):
        g = lambda k, d=0: float(el.get(k, d))
        s = mscale(m)
        if tag == 'line':
            return {'kind': 'line', 'p1': mapply(m, (g('x1'), g('y1'))), 'p2': mapply(m, (g('x2'), g('y2'))),
                    'stroke': stroke}
        if tag == 'rect':
            x, y, w, h = g('x'), g('y'), g('width'), g('height')
            rx = g('rx', el.get('ry', 0))
            if axis_aligned(m):
                p0, p1 = mapply(m, (x, y)), mapply(m, (x + w, y + h))
                return {'kind': 'rect', 'x': min(p0[0], p1[0]), 'y': min(p0[1], p1[1]), 'w': abs(p1[0] - p0[0]),
                        'h': abs(p1[1] - p0[1]), 'rx': rx * s, 'fill': fill, 'stroke': stroke}
            ang = math.degrees(math.atan2(m[1], m[0])) % 90
            if abs(w - h) < 1e-6 and abs(ang - 45) < 1e-6 and rx == 0:
                c = mapply(m, (x + w / 2, y + h / 2))
                half = w * s / math.sqrt(2)
                return {'kind': 'diamond', 'x': c[0] - half, 'y': c[1] - half, 'w': 2 * half, 'h': 2 * half,
                        'fill': fill, 'stroke': stroke}
        if tag == 'circle':
            c = mapply(m, (g('cx'), g('cy')))
            r = g('r') * s
            return {'kind': 'ellipse', 'x': c[0] - r, 'y': c[1] - r, 'w': 2 * r, 'h': 2 * r, 'fill': fill,
                    'stroke': stroke}
        if tag == 'path':
            # recognise "M -r 0 A r r 0 1 1 r 0 A r r 0 1 1 -r 0 Z" circles and axis-aligned rectangle paths
            _, raw = parse_path(el.get('d'))
            kinds = [r[0] for r in raw]
            if kinds == ['M', 'A', 'A', 'Z'] and axis_aligned(m):
                a1, a2 = raw[1], raw[2]
                if a1[1] == a1[2] == a2[1] == a2[2]:
                    r0 = a1[1]
                    p0, p1 = a1[6], a1[7]
                    if abs(math.dist(p0, p1) - 2 * r0) < 1e-6 and a2[7] == p0:
                        c = mapply(m, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2))
                        r = r0 * s
                        return {'kind': 'ellipse', 'x': c[0] - r, 'y': c[1] - r, 'w': 2 * r, 'h': 2 * r,
                                'fill': fill, 'stroke': stroke}
            if len(subs) == 1 and subs[0]['closed'] and len(subs[0]['segs']) in (3, 4) and axis_aligned(m) \
                    and all(sg[0] == 'L' for sg in subs[0]['segs']):
                pts = [subs[0]['start']] + [sg[1] for sg in subs[0]['segs']]
                if len(pts) == 5 and pts[4] == pts[0]:
                    pts = pts[:4]
                if len(pts) == 4:
                    xs = sorted(set(round(p[0], 6) for p in pts))
                    ys = sorted(set(round(p[1], 6) for p in pts))
                    edges_ok = all(abs(pts[i][0] - pts[(i + 1) % 4][0]) < 1e-9 or abs(pts[i][1] - pts[(i + 1) % 4][1]) < 1e-9
                                   for i in range(4))
                    if len(xs) == 2 and len(ys) == 2 and edges_ok:
                        p0, p1 = mapply(m, (xs[0], ys[0])), mapply(m, (xs[1], ys[1]))
                        return {'kind': 'rect', 'x': min(p0[0], p1[0]), 'y': min(p0[1], p1[1]),
                                'w': abs(p1[0] - p0[0]), 'h': abs(p1[1] - p0[1]), 'rx': 0, 'fill': fill,
                                'stroke': stroke}
        return {'kind': 'path', 'subs': transform_subs(subs, m), 'fill': fill, 'stroke': stroke}

    # -- clip paths and pattern fills, resolved with shapely
    def _geometric(self, el, tag, subs, m, st, clip, fill, stroke, pattern, out):
        tsubs = transform_subs(subs, m)
        area = subs_to_polygon(tsubs) if tag not in ('line', 'polyline') else None
        if area is not None and clip is not None:
            area = area.intersection(clip)
        if pattern is not None and area is not None and not area.is_empty:
            self._pattern(pattern, m, area, st, out)
        if fill and area is not None and not area.is_empty:
            out.append({'kind': 'path', 'subs': geom_to_subs(area), 'fill': fill, 'stroke': None})
        if stroke:
            lines = subs_to_lines(tsubs)
            if clip is not None:
                lines = lines.intersection(clip)
            if not lines.is_empty:
                out.append({'kind': 'path', 'subs': geom_to_subs(lines), 'fill': None, 'stroke': stroke})

    def _pattern(self, pat, m, area, st, out):
        pw, ph = float(pat.get('width')), float(pat.get('height'))
        pm = mmul(m, parse_transform(pat.get('patternTransform')))
        inv = minv(pm)
        minx, miny, maxx, maxy = area.bounds
        corners = [mapply(inv, p) for p in [(minx, miny), (maxx, miny), (minx, maxy), (maxx, maxy)]]
        i0 = int(math.floor(min(c[0] for c in corners) / pw)) - 1
        i1 = int(math.ceil(max(c[0] for c in corners) / pw)) + 1
        j0 = int(math.floor(min(c[1] for c in corners) / ph)) - 1
        j1 = int(math.ceil(max(c[1] for c in corners) / ph)) + 1
        buckets = {}  # (kind, style-key) -> (style, [geoms])
        pst = child_style(dict(DEFAULT_STYLE), pat)
        for ch in pat:
            tag = ch.tag.replace(SVGNS, '')
            cst = child_style(pst, ch)
            cm_local = parse_transform(ch.get('transform'))
            subs = self._subs_for(ch, tag)
            if subs is None:
                continue
            stroke = stroke_of(cst, pm, self.norm)
            fill = fill_of(cst) if tag not in ('line', 'polyline') else None
            for i in range(i0, i1 + 1):
                for j in range(j0, j1 + 1):
                    tm = mmul(pm, mmul((1, 0, 0, 1, i * pw, j * ph), cm_local))
                    ts = transform_subs(subs, tm)
                    if fill:
                        key = ('f', fill['color'], round(fill['alpha'], 3))
                        buckets.setdefault(key, (fill, []))[1].append(subs_to_polygon(ts))
                    if stroke:
                        key = ('s', stroke['color'], round(stroke['width'], 3), str(stroke['dash']))
                        buckets.setdefault(key, (stroke, []))[1].append(subs_to_lines(ts))
        for key, (style, geoms) in buckets.items():
            g = unary_union(geoms)
            if key[0] == 's':
                g = g.intersection(area)
                if g.is_empty:
                    continue
                if g.geom_type in ('MultiLineString', 'LineString'):
                    merged = linemerge(g) if g.geom_type == 'MultiLineString' else g
                    g = merged
                out.append({'kind': 'path', 'subs': geom_to_subs(g), 'fill': None, 'stroke': style})
            else:
                g = g.intersection(area)
                if not g.is_empty:
                    out.append({'kind': 'path', 'subs': geom_to_subs(g), 'fill': style, 'stroke': None})

    def _text(self, el, m, st, out):
        lines = [[]]
        x = float(el.get('x', 0))
        y = float(el.get('y', 0))
        fill = fill_of(st)
        if el.text and el.text.strip():
            lines[-1].append((el.text, fill))
        for ch in el:
            if ch.tag.replace(SVGNS, '') != 'tspan':
                continue
            cst = child_style(st, ch)
            if (ch.get('x') is not None or ch.get('dy') not in (None, '0')) and lines[-1]:
                lines.append([])
            if ch.text:
                lines[-1].append((ch.text, fill_of(cst)))
            if ch.tail and ch.tail.strip():
                lines[-1].append((ch.tail, fill))
        lines = [l for l in lines if l]
        if not lines:
            return
        size = float(st.get('font-size', 16))
        weight = str(st.get('font-weight', 'normal'))
        bold = weight in ('bold', 'bolder') or (weight.isdigit() and int(weight) >= 600)
        halo = None
        if self.subgroup_titles and 'stroke' in el.attrib and 'paint-order' in el.attrib:
            halo = parse_color(el.get('stroke'))  # white outline under the glyphs -> filled text box
        out.append({'kind': 'text', 'p': mapply(m, (x, y)), 'size': size * mscale(m), 'lines': lines,
                    'anchor': st.get('text-anchor', 'start'), 'bold': bold, 'halo': halo})

# ---------------------------------------------------------------- DrawingML writers

PRESET_DASH = {'sysDot': [1, 1], 'sysDash': [3, 1], 'dot': [1, 3], 'dash': [4, 3], 'lgDash': [8, 3],
               'dashDot': [4, 3, 1, 3], 'lgDashDot': [8, 3, 1, 3], 'sysDashDot': [3, 1, 1, 1]}


def preset_dash(dash, w):
    """closest PowerPoint preset dash for an SVG dash array (presets port to Google Slides/Keynote)."""
    rel = [max(d / w, 0.05) for d in dash]
    best, bd = None, 1e9
    for name, pat in PRESET_DASH.items():
        if len(pat) != len(rel):
            continue
        dist = sum(abs(math.log(a / b)) for a, b in zip(rel, pat))
        if dist < bd:
            best, bd = name, dist
    return best or 'dash'


def _clr(color, alpha):
    a = '' if alpha >= 0.999 else '<a:alpha val="%d"/>' % round(alpha * 100000)
    return '<a:srgbClr val="%s">%s</a:srgbClr>' % (color, a)


def fill_xml(fill):
    if not fill:
        return '<a:noFill/>'
    return '<a:solidFill>%s</a:solidFill>' % _clr(fill['color'], fill['alpha'])


def ln_xml(stroke):
    if not stroke:
        return '<a:ln><a:noFill/></a:ln>'
    cap = {'round': 'rnd', 'square': 'sq'}.get(stroke['cap'], 'flat')
    w = int(round(stroke['width'] * 12700))  # 1 output px of stroke = 1 pt
    dash = '<a:prstDash val="%s"/>' % (preset_dash(stroke['dash'], stroke['wraw']) if stroke['dash'] else 'solid')
    join = {'round': '<a:round/>', 'bevel': '<a:bevel/>'}.get(stroke['join'], '<a:miter lim="800000"/>')
    return '<a:ln w="%d" cap="%s"><a:solidFill>%s</a:solidFill>%s%s</a:ln>' % (
        w, cap, _clr(stroke['color'], stroke['alpha']), dash, join)


def _frag(xml):
    return etree.fromstring('<r xmlns:a="%s">%s</r>' % (A_NS, xml))[0]


def style_shape(shape, fill, stroke, geom_xml=None):
    sp = shape._element
    st = sp.find(qn('p:style'))
    if st is not None:
        sp.remove(st)
    spPr = sp.spPr
    for tagname in ('a:noFill', 'a:solidFill', 'a:ln'):
        for e in spPr.findall(qn(tagname)):
            spPr.remove(e)
    if geom_xml is not None:
        pg = spPr.find(qn('a:prstGeom'))
        idx = list(spPr).index(pg)
        spPr.remove(pg)
        spPr.insert(idx, _frag(geom_xml))
    spPr.append(_frag(fill_xml(fill)))
    spPr.append(_frag(ln_xml(stroke)))


class Placer:
    """maps output px -> slide EMU"""

    def __init__(self, ox, oy, s):
        self.ox, self.oy, self.s = ox, oy, s  # s = EMU per px

    def X(self, x):
        return int(round(self.ox + x * self.s))

    def Y(self, y):
        return int(round(self.oy + y * self.s))


def emit(shapes, prims, P):
    for pr in prims:
        k = pr['kind']
        if k == 'group':
            g = shapes.add_group_shape()
            g.name = pr['name']
            emit(g.shapes, pr['items'], P)
        elif k == 'line':
            (x1, y1), (x2, y2) = pr['p1'], pr['p2']
            c = shapes.add_connector(MSO_CONNECTOR.STRAIGHT, P.X(x1), P.Y(y1), P.X(x2), P.Y(y2))
            style_shape(c, None, pr['stroke'])
        elif k in ('rect', 'ellipse', 'diamond'):
            kind = {'rect': MSO_SHAPE.RECTANGLE, 'ellipse': MSO_SHAPE.OVAL, 'diamond': MSO_SHAPE.DIAMOND}[k]
            if k == 'rect' and pr.get('rx'):
                kind = MSO_SHAPE.ROUNDED_RECTANGLE
            l, t = P.X(pr['x']), P.Y(pr['y'])
            w, h = max(1, P.X(pr['x'] + pr['w']) - l), max(1, P.Y(pr['y'] + pr['h']) - t)
            shp = shapes.add_shape(kind, l, t, w, h)
            if kind == MSO_SHAPE.ROUNDED_RECTANGLE:
                shp.adjustments[0] = min(0.5, pr['rx'] / min(pr['w'], pr['h']))
            style_shape(shp, pr['fill'], pr['stroke'])
        elif k == 'path':
            subs = [s for s in pr['subs'] if s['segs']]
            if not subs:
                continue
            pts = [p for s in subs for p in [s['start']] + [q for sg in s['segs'] for q in sg[1:]]]
            minx = min(p[0] for p in pts)
            miny = min(p[1] for p in pts)
            maxx = max(p[0] for p in pts)
            maxy = max(p[1] for p in pts)
            l, t = P.X(minx), P.Y(miny)
            W = max(1, P.X(maxx) - l)
            H = max(1, P.Y(maxy) - t)

            def pt(p):
                return '<a:pt x="%d" y="%d"/>' % (P.X(p[0]) - l, P.Y(p[1]) - t)
            body = []
            for s in subs:
                body.append('<a:moveTo>%s</a:moveTo>' % pt(s['start']))
                for sg in s['segs']:
                    if sg[0] == 'L':
                        body.append('<a:lnTo>%s</a:lnTo>' % pt(sg[1]))
                    elif sg[0] == 'C':
                        body.append('<a:cubicBezTo>%s%s%s</a:cubicBezTo>' % (pt(sg[1]), pt(sg[2]), pt(sg[3])))
                    elif sg[0] == 'Q':
                        body.append('<a:quadBezTo>%s%s</a:quadBezTo>' % (pt(sg[1]), pt(sg[2])))
                if s['closed']:
                    body.append('<a:close/>')
            attrs = '' if pr['fill'] else ' fill="none"'
            if not pr['stroke']:
                attrs += ' stroke="0"'
            geom = ('<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/>'
                    '<a:pathLst><a:path w="%d" h="%d"%s>%s</a:path></a:pathLst></a:custGeom>') % (W, H, attrs, ''.join(body))
            shp = shapes.add_shape(MSO_SHAPE.RECTANGLE, l, t, W, H)
            style_shape(shp, pr['fill'], pr['stroke'], geom)
        elif k == 'text':
            add_svg_text(shapes, pr, P)
        else:
            raise ValueError(k)


def add_svg_text(shapes, pr, P):
    size_pt = pr['size'] * P.s / 12700
    n = len(pr['lines'])
    longest = max(sum(len(t) for t, _ in line) for line in pr['lines'])
    halo = pr.get('halo')
    w_px = max(longest * pr['size'] * (0.56 if halo else 0.62), pr['size'] * 0.7) + 2
    h_px = pr['size'] * (1.12 if halo else 1.2) * n
    x, y = pr['p']
    anchor = pr['anchor']
    left = x - w_px / 2 if anchor == 'middle' else (x - w_px if anchor == 'end' else x)
    top = y - pr['size'] * 0.905
    tb = shapes.add_textbox(P.X(left), P.Y(top), max(1, int(w_px * P.s)), max(1, int(h_px * P.s)))
    tf = tb.text_frame
    tf.word_wrap = False
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.TOP
    if halo:
        tb.fill.solid()
        tb.fill.fore_color.rgb = RGBColor.from_string(halo[0])
    for i, line in enumerate(pr['lines']):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {'middle': PP_ALIGN.CENTER, 'end': PP_ALIGN.RIGHT}.get(anchor, PP_ALIGN.LEFT)
        p.line_spacing = 1.0
        for text, fill in line:
            r = p.add_run()
            r.text = text
            f = r.font
            f.size = Pt(round(size_pt * 2) / 2 or 1)
            f.name = FONT
            f.bold = pr['bold']
            if fill:
                f.color.rgb = RGBColor.from_string(fill['color'])
    return tb

# ---------------------------------------------------------------- slide helpers


def add_text(slide_shapes, l, t, w, h, text, size, bold=False, color=INK, align=PP_ALIGN.LEFT, wrap=True,
             name=None, anchor=MSO_ANCHOR.TOP, space_before=0):
    tb = slide_shapes.add_textbox(int(l), int(t), int(w), int(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap = wrap
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    paras = text if isinstance(text, list) else [(text, size, bold, color)]
    for i, (tx, sz, bd, col) in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        if i and space_before:
            p.space_before = Pt(space_before)
        r = p.add_run()
        r.text = tx
        r.font.size = Pt(sz)
        r.font.bold = bd
        r.font.name = FONT
        r.font.color.rgb = RGBColor.from_string(col)
    return tb


def set_descr(shape, text):
    shape._element.xpath('./*[1]/p:cNvPr')[0].set('descr', text)


def svg_size(svg_el):
    _, (W, H) = Converter.viewport(svg_el, outer=True)
    return W, H


def symbol_prims(sym):
    root = ET.fromstring(sym['svg'])
    vm, (W, H) = Converter.viewport(root, outer=True)
    return Converter(root, stroke_norm=1 / mscale(vm)).run(vm), W, H


class Stats:
    native = []
    picture = []


def place_symbol(shapes, sym, cx, top, s, max_w, max_h):
    """draw symbol centred at cx with its svg box starting at `top`; s = EMU per svg display px."""
    root = ET.fromstring(sym['svg'])
    _, (W, H) = Converter.viewport(root, outer=True)
    s = min(s, max_w / W, max_h / H)
    ox = cx - W * s / 2
    try:
        prims, _, _ = symbol_prims(sym)
        g = shapes.add_group_shape()
        emit(g.shapes, prims, Placer(ox, top, s))
        if sym['id'] not in Stats.native:
            Stats.native.append(sym['id'])
    except Exception as e:  # picture fallback
        print('picture fallback for %s: %s' % (sym['id'], e), file=sys.stderr)
        png = render_png(sym)
        g = shapes.add_group_shape()
        g.shapes.add_picture(png, int(ox), int(top), int(W * s), int(H * s))
        if sym['id'] not in Stats.picture:
            Stats.picture.append(sym['id'])
    g.name = sym['id']
    set_descr(g, '%s (%s): %s' % (sym['name'], sym['id'], sym['meaning']))
    return g, W * s, H * s


def render_png(sym):
    d = tempfile.mkdtemp()
    svg = os.path.join(d, 's.svg')
    png = os.path.join(d, 's.png')
    with open(svg, 'w') as f:
        f.write(sym['svg'])
    subprocess.run(['rsvg-convert', '-z', '8', svg, '-o', png], check=True)
    return png


def core_ids():
    ids = set()
    for line in open(os.path.join(HERE, 'SPEC.md'), encoding='utf-8'):
        m = re.match(r'\| `([a-z0-9-]+)` \| [^|]* \| (Core|Extended) \|', line)
        if m and m.group(2) == 'Core':
            ids.add(m.group(1))
    return ids

# ---------------------------------------------------------------- deck

SW, SH = int(13.333 * EMU_PER_IN), int(7.5 * EMU_PER_IN)
MARGIN = int(0.45 * EMU_PER_IN)


def new_slide(prs, title, subtitle=None):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_text(s.shapes, MARGIN, int(0.3 * EMU_PER_IN), SW - 2 * MARGIN, int(0.5 * EMU_PER_IN), title, 24, True,
             name='Title')
    if subtitle:
        add_text(s.shapes, MARGIN, int(0.8 * EMU_PER_IN), SW - 2 * MARGIN, int(0.3 * EMU_PER_IN), subtitle, 11,
                 color=MUTED, name='Subtitle')
    add_text(s.shapes, MARGIN, SH - int(0.38 * EMU_PER_IN), SW - 2 * MARGIN, int(0.25 * EMU_PER_IN),
             'Open Genogram Notation 1.0 · ' + LICENCE, 8, color='94A3B8', name='Licence')
    return s


def grid_slide(prs, title, subtitle, syms, cols, rows, core, max_px_in=0.02):
    s = new_slide(prs, title, subtitle)
    top0 = int(1.25 * EMU_PER_IN)
    bottom = SH - int(0.5 * EMU_PER_IN)
    cw = (SW - 2 * MARGIN) / cols
    ch = (bottom - top0) / rows
    cap_h = int(0.48 * EMU_PER_IN)
    draw_w = cw - int(0.2 * EMU_PER_IN)
    draw_h = ch - cap_h - int(0.12 * EMU_PER_IN)
    # one scale per slide so symbols read at the same size
    scale = max_px_in * EMU_PER_IN
    for sym in syms:
        W, H = svg_size(ET.fromstring(sym['svg']))
        scale = min(scale, draw_w / W, draw_h / H)
    box_h = max(svg_size(ET.fromstring(sym['svg']))[1] for sym in syms) * scale
    pad = (ch - box_h - cap_h - int(0.1 * EMU_PER_IN)) / 2
    for i, sym in enumerate(syms):
        r, c = divmod(i, cols)
        cx = MARGIN + cw * (c + 0.5)
        ctop = top0 + ch * r + pad
        W, H = svg_size(ET.fromstring(sym['svg']))
        top = ctop + (box_h - H * scale) / 2
        place_symbol(s.shapes, sym, cx, top, scale, draw_w, draw_h)
        lvl = 'Core' if sym['id'] in core else 'Extended'
        add_text(s.shapes, cx - cw / 2 + int(0.05 * EMU_PER_IN), ctop + box_h + int(0.1 * EMU_PER_IN),
                 cw - int(0.1 * EMU_PER_IN), cap_h,
                 [(sym['name'], 9, True, INK), ('%s · %s' % (sym['id'], lvl), 6.5, False, MUTED)], 9,
                 align=PP_ALIGN.CENTER, name=sym['id'] + ' caption')
    return s


def title_slide(prs, n_symbols, n_core):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_text(s.shapes, MARGIN * 2, int(1.7 * EMU_PER_IN), SW - 4 * MARGIN, int(0.9 * EMU_PER_IN),
             'Open Genogram Notation — shape library', 36, True, name='Title')
    add_text(s.shapes, MARGIN * 2, int(2.6 * EMU_PER_IN), SW - 4 * MARGIN, int(0.5 * EMU_PER_IN),
             '%d genogram symbols (%d Core, %d Extended) as editable shapes for PowerPoint, Google Slides and Keynote.'
             % (n_symbols, n_core, n_symbols - n_core), 16, color='334155', name='Subtitle')
    add_text(s.shapes, MARGIN * 2, int(3.4 * EMU_PER_IN), SW - 4 * MARGIN, int(1.6 * EMU_PER_IN), [
        ('How to use: copy a symbol and paste it into your own slide. Each symbol is one group named with its '
         'Open Genogram Notation id; ungroup it to recolour or restyle parts. Line colour, weight and dash style '
         'are ordinary shape formatting, so you can edit them like any other line.', 14, False, INK),
        ('Draw the people, connect them with the partnership and child lines, then add the emotional lines. '
         'Finish with a key (template at the end): every symbol you use should appear in it.', 14, False, INK),
    ], 14, name='How to use', space_before=10)
    add_text(s.shapes, MARGIN * 2, int(5.6 * EMU_PER_IN), SW - 4 * MARGIN, int(0.4 * EMU_PER_IN), LICENCE, 12,
             color=MUTED, name='Licence')
    add_text(s.shapes, MARGIN * 2, int(6.0 * EMU_PER_IN), SW - 4 * MARGIN, int(0.4 * EMU_PER_IN),
             'Specification, symbol meanings and SVG downloads: https://genogramai.com/notation', 12, color=MUTED,
             name='Spec link')


def example_slide(prs):
    s = new_slide(prs, 'Example: three-generation genogram',
                  "Rivera and O'Neill families (examples/three-generation.json): a divorce, an adoption, "
                  'cohabitation, medical shading and emotional lines. Every person is its own group.')
    svg = render_example()
    root = ET.fromstring(svg)
    vm, (W, H) = Converter.viewport(root, outer=True)
    prims = Converter(root, skip_root_text=True, subgroup_titles=True).run(vm)
    top0 = int(1.2 * EMU_PER_IN)
    avail_h = SH - top0 - int(0.45 * EMU_PER_IN)
    avail_w = SW - 2 * MARGIN
    sc = min(avail_h / (H - 50), avail_w / W)  # first 50px held the svg title, drawn as the slide subtitle
    ox = (SW - W * sc) / 2
    g = s.shapes.add_group_shape()
    emit(g.shapes, prims, Placer(ox, top0 - 50 * sc, sc))
    g.name = 'example-three-generation'
    set_descr(g, "Three-generation genogram of the Rivera and O'Neill families in Open Genogram Notation.")


def render_example():
    js = ("import('./lib/index.js').then(m=>{const fs=require('fs');"
          "const d=JSON.parse(fs.readFileSync('examples/three-generation.json','utf8'));"
          "process.stdout.write(m.renderGenogram(d,{legend:false,credit:false}).svg)})")
    if not os.path.exists(os.path.join(HERE, 'lib', 'index.js')):
        subprocess.run(['npx', 'tsc', '-p', '.'], cwd=HERE, check=True)
    return subprocess.run(['node', '-e', js], cwd=HERE, check=True, capture_output=True, text=True).stdout


KEY_IDS = ['person-male', 'person-female', 'status-deceased', 'marker-index-person',
           'relationship-marriage', 'relationship-divorce', 'relationship-cohabitation', 'child-biological',
           'child-adopted', 'emotional-close', 'emotional-hostile', 'emotional-estranged',
           'medical-shading-illness', 'medical-shading-substance', 'medical-shading-remission',
           'annotation-household']


def key_slide(prs, by_id):
    s = new_slide(prs, 'Key', 'Template: edit the labels, delete rows you do not use and paste in any other '
                  'symbol you draw. Every symbol on the chart should appear in its key.')
    top0 = int(1.35 * EMU_PER_IN)
    rows = 8
    rh = (SH - top0 - int(0.95 * EMU_PER_IN)) / rows
    colw = (SW - 2 * MARGIN) / 2
    for i, sid in enumerate(KEY_IDS):
        c, r = divmod(i, rows)
        x0 = MARGIN + c * colw
        y0 = top0 + r * rh
        sym = by_id[sid]
        sw = int(1.3 * EMU_PER_IN)
        W, H = svg_size(ET.fromstring(sym['svg']))
        sc = min(sw / W, (rh - int(0.08 * EMU_PER_IN)) / H)
        place_symbol(s.shapes, sym, x0 + sw / 2, y0 + (rh - H * sc) / 2, sc, sw, rh)
        add_text(s.shapes, x0 + sw + int(0.25 * EMU_PER_IN), y0, colw - sw - int(0.4 * EMU_PER_IN), rh,
                 sym['name'], 13, name='Key label ' + sid, anchor=MSO_ANCHOR.MIDDLE)
    add_text(s.shapes, MARGIN, SH - int(0.72 * EMU_PER_IN), SW - 2 * MARGIN, int(0.3 * EMU_PER_IN),
             'Open Genogram Notation 1.0', 11, True, color='334155', name='Notation line')


SLIDES = [
    ('People, markers and status', 'Who someone is (gender), index person and orientation markers, and life status.',
     ['person', 'person-marker', 'status'], 7, 3),
    ('Partnerships and couple status', 'Lines between partners. Slashes mark separation and divorce.',
     ['partner', 'couple-status'], 6, 4),
    ('Children, twins, family links, immigration and annotations',
     'Lines of descent, twins, links to birth parents, institutions and pets, migration marks and household outlines.',
     ['child', 'twins', 'family-link', 'immigration', 'annotation'], 7, 3),
    ('Emotional relationships (1 of 2)', 'Colour and line pattern carry the meaning; arrows point at the person '
     'affected.', ['emotional:0:20'], 5, 4),
    ('Emotional relationships (2 of 2)', 'Colour and line pattern carry the meaning; arrows point at the person '
     'affected.', ['emotional:20:40'], 5, 4),
    ('Medical shading', 'Classic halves and quarters (illness left, substance use bottom), recovery lines and the '
     'quadrant style.', ['medical-shading'], 6, 2, 0.026),
    ('Medical categories', 'One colour per condition, drawn as the classic half fill. Recolour the fill to match '
     'your key.', ['medical-category'], 8, 3),
    ('Heritage patterns and social class', 'Heritage is a fill pattern inside the symbol; social class is a row of '
     'dollar signs.', ['heritage', 'social-class'], 8, 2, 0.024),
    ('Religion and education', 'Small badges at the corner of the person symbol.', ['religion', 'education'], 8, 3),
]


def main():
    data = json.load(open(os.path.join(HERE, 'dist', 'genogram-symbols.json'), encoding='utf-8'))
    syms = data['symbols']
    by_id = {s['id']: s for s in syms}
    core = core_ids()
    by_cat = {}
    for s in syms:
        by_cat.setdefault(s['category'], []).append(s)

    prs = Presentation()
    prs.slide_width, prs.slide_height = SW, SH
    prs.core_properties.title = 'Open Genogram Notation — shape library'
    prs.core_properties.author = 'GenogramAI'
    prs.core_properties.subject = LICENCE
    title_slide(prs, len(syms), len(core))
    placed = set()
    for title, sub, cats, cols, rows, *mx in SLIDES:
        lst = []
        for c in cats:
            if ':' in c:
                name, a, b = c.split(':')
                lst.extend(by_cat[name][int(a):int(b)])
            else:
                lst.extend(by_cat[c])
        assert len(lst) <= cols * rows, title
        placed.update(s['id'] for s in lst)
        grid_slide(prs, title, sub, lst, cols, rows, core, *mx)
    missing = [s['id'] for s in syms if s['id'] not in placed]
    assert not missing, missing
    example_slide(prs)
    key_slide(prs, by_id)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    prs.save(OUT)
    report = {'slides': len(prs.slides), 'symbols': len(syms),
              'native': len([i for i in Stats.native if i not in Stats.picture]),
              'picture': sorted(Stats.picture)}
    print(json.dumps(report))


if __name__ == '__main__':
    main()
