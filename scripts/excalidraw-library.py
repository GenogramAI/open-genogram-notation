#!/usr/bin/env python3
"""Build an Excalidraw library (.excalidrawlib v2) of core Open Genogram Notation symbols.

Geometry follows the OGN 1.0 SVGs (symbols/<category>/<id>.svg), scaled up and drawn
with native Excalidraw shapes (rectangle, ellipse, diamond, line, arrow), no images.
"""
import json, random, sys

random.seed(20261203)
NOW = 1796313600000  # 2026-12-03T00:00:00Z

INK = "#0f172a"     # person outlines
LINE = "#334155"    # partner / child lines
RED = "#dc2626"
BLUE = "#2563eb"
GREEN = "#16a34a"
PINK = "#ec4899"
YELLOW = "#facc15"
WHITE = "#ffffff"

S = 40          # person size
GAP = 120       # line length between two people


def rid(n=20):
    return "".join(random.choice("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") for _ in range(n))


class Item:
    def __init__(self, name):
        self.name = name
        self.gid = rid()
        self.els = []

    def base(self, typ, x, y, w, h, stroke=INK, bg="transparent", sw=2, style="solid"):
        e = {
            "id": rid(), "type": typ, "x": x, "y": y, "width": w, "height": h, "angle": 0,
            "strokeColor": stroke, "backgroundColor": bg, "fillStyle": "solid",
            "strokeWidth": sw, "strokeStyle": style, "roughness": 0, "opacity": 100,
            "groupIds": [self.gid], "frameId": None, "index": None, "roundness": None, "strokeSharpness": "sharp",
            "seed": random.randint(1, 2**31 - 1), "version": 1,
            "versionNonce": random.randint(1, 2**31 - 1), "isDeleted": False,
            "boundElements": None, "updated": NOW, "link": None, "locked": False,
        }
        self.els.append(e)
        return e

    def rect(self, cx, cy, size, stroke=INK, bg=WHITE, sw=2):
        return self.base("rectangle", cx - size / 2, cy - size / 2, size, size, stroke, bg, sw)

    def circle(self, cx, cy, size, stroke=INK, bg=WHITE, sw=2):
        return self.base("ellipse", cx - size / 2, cy - size / 2, size, size, stroke, bg, sw)

    def diamond(self, cx, cy, size, stroke=INK, bg=WHITE, sw=2):
        return self.base("diamond", cx - size / 2, cy - size / 2, size, size, stroke, bg, sw)

    def poly(self, pts, stroke=LINE, sw=2, style="solid", bg="transparent", typ="line", end=None, closed=False):
        x0, y0 = pts[0]
        rel = [[round(px - x0, 3), round(py - y0, 3)] for px, py in pts]
        xs = [p[0] for p in rel]; ys = [p[1] for p in rel]
        e = self.base(typ, x0, y0, max(xs) - min(xs), max(ys) - min(ys), stroke, bg, sw, style)
        e.update({"points": rel, "lastCommittedPoint": None, "startBinding": None, "endBinding": None,
                  "startArrowhead": None, "endArrowhead": end})
        if typ == "line":
            e["polygon"] = closed
        if typ == "arrow":
            e["elbowed"] = False
        return e

    def line(self, x1, y1, x2, y2, **kw):
        return self.poly([(x1, y1), (x2, y2)], **kw)

    def out(self):
        return {"id": rid(), "status": "published", "elements": self.els, "created": NOW, "name": self.name}


items = []

# ---------------------------------------------------------------- people
def person(it, kind, cx, cy, size=S):
    return {"m": it.rect, "f": it.circle, "u": it.diamond}[kind](cx, cy, size)

for name, kind in [("Male", "m"), ("Female", "f"), ("Unknown sex", "u")]:
    it = Item(name); person(it, kind, 0, 0); items.append(it)

for name, kind in [("Index person (male)", "m"), ("Index person (female)", "f")]:
    it = Item(name)
    (it.rect if kind == "m" else it.circle)(0, 0, S + 14, stroke=YELLOW, bg="transparent", sw=4)
    person(it, kind, 0, 0, S - 4)
    items.append(it)

for name, kind in [("Deceased (male)", "m"), ("Deceased (female)", "f")]:
    it = Item(name)
    person(it, kind, 0, 0)
    h = S / 2 + 6
    it.line(-h, -h, h, h, stroke=INK, sw=2)
    it.line(h, -h, -h, h, stroke=INK, sw=2)
    items.append(it)

it = Item("Pregnancy")
it.poly([(0, -18), (19, 18), (-19, 18), (0, -18)], stroke=INK, bg=WHITE, closed=True)
items.append(it)

it = Item("Miscarriage")
it.line(0, -22, 0, 8, stroke=INK)
it.circle(0, 14, 12, stroke=INK, bg=INK)
items.append(it)

it = Item("Abortion")
it.line(0, -22, 0, 12, stroke=INK)
it.line(-9, 4, 9, 22, stroke=INK, sw=2)
it.line(9, 4, -9, 22, stroke=INK, sw=2)
items.append(it)

# ---------------------------------------------------------------- couples (male left, female right)
def couple(name, draw_line):
    it = Item(name)
    x1, x2 = S / 2, S / 2 + GAP
    draw_line(it, x1, x2, 0)
    person(it, "m", 0, 0); person(it, "f", GAP + S, 0)
    items.append(it)

def slashes(it, x1, x2, y, n, color=LINE):
    mid = (x1 + x2) / 2
    offs = [0] if n == 1 else [-6, 6]
    for o in offs:
        it.line(mid + o - 6, y + 12, mid + o + 6, y - 12, stroke=color, sw=2)

couple("Marriage", lambda it, a, b, y: it.line(a, y, b, y))
couple("Cohabitation", lambda it, a, b, y: it.line(a, y, b, y, style="dashed"))
couple("Engagement", lambda it, a, b, y: it.line(a, y, b, y, style="dotted"))
couple("Separation", lambda it, a, b, y: (it.line(a, y, b, y), slashes(it, a, b, y, 1)))
couple("Divorce", lambda it, a, b, y: (it.line(a, y, b, y), slashes(it, a, b, y, 2)))
couple("Affair", lambda it, a, b, y: it.line(a, y, b, y, stroke=PINK, style="dashed"))

# ---------------------------------------------------------------- children
def family(name, child_line):
    it = Item(name)
    ps = 28
    it.line(ps / 2, 0, ps / 2 + 132, 0)
    person(it, "m", 0, 0, ps); person(it, "f", ps + 132, 0, ps)
    mx = (ps + 132) / 2
    child_line(it, mx, 0, 52)
    person(it, "m", mx, 52 + 16, 32)
    items.append(it)

family("Biological child", lambda it, x, a, b: it.line(x, a, x, b))
family("Adopted child", lambda it, x, a, b: (it.line(x - 3, a, x - 3, b), it.line(x + 3, a, x + 3, b, style="dotted")))
family("Foster child", lambda it, x, a, b: it.line(x, a, x, b, style="dotted"))

def twins(name, identical):
    it = Item(name)
    it.line(0, 0, 100, 0)
    it.line(50, 0, 50, 16)
    it.line(50, 16, 22, 54)
    it.line(50, 16, 78, 54)
    if identical:
        it.line(36, 35, 64, 35)
    # identical twins are always the same sex
    person(it, "m", 22, 66, 24); person(it, "m" if identical else "f", 78, 66, 24)
    items.append(it)

twins("Fraternal twins", False)
twins("Identical twins", True)

# ---------------------------------------------------------------- emotional relationships
def emo(name, draw):
    it = Item(name)
    a, b = S / 2, S / 2 + GAP
    draw(it, a, b, 0)
    person(it, "m", 0, 0); person(it, "f", GAP + S, 0)
    items.append(it)

def parallel(it, a, b, y, n, color, style="solid", step=6):
    for k in range(n):
        off = (k - (n - 1) / 2) * step
        it.line(a, y + off, b, y + off, stroke=color, sw=1, style=style)

def zigzag(a, b, y, amp, period):
    pts = [(a, y)]
    x = a; up = True
    while x + period / 2 < b:
        x += period / 2
        pts.append((x, y - amp if up else y + amp)); up = not up
    pts.append((b, y))
    return pts

emo("Harmony", lambda it, a, b, y: it.line(a, y, b, y, stroke=GREEN))
emo("Close", lambda it, a, b, y: parallel(it, a, b, y, 2, BLUE, step=8))
emo("Fused", lambda it, a, b, y: parallel(it, a, b, y, 3, RED, step=6))
emo("Distant", lambda it, a, b, y: it.line(a, y, b, y, stroke=RED, style="dashed"))
emo("Conflict", lambda it, a, b, y: parallel(it, a, b, y, 2, RED, style="dashed", step=8))
emo("Hostile", lambda it, a, b, y: it.poly(zigzag(a, b, y, 5, 10), stroke=RED, sw=2))

def cutoff(it, a, b, y, color, repaired):
    it.line(a, y, b, y, stroke=color)
    mid = (a + b) / 2
    d = 12 if repaired else 7
    it.line(mid - d, y - 13, mid - d, y + 13, stroke=color)
    it.line(mid + d, y - 13, mid + d, y + 13, stroke=color)
    if repaired:
        it.circle(mid, y, 12, stroke=color, bg=WHITE, sw=2)

emo("Cutoff", lambda it, a, b, y: cutoff(it, a, b, y, RED, False))
emo("Cutoff repaired", lambda it, a, b, y: cutoff(it, a, b, y, BLUE, True))
emo("Focused on", lambda it, a, b, y: it.poly([(a, y), (b, y)], stroke=RED, typ="arrow", end="triangle"))

def abuse(it, a, b, y):
    zz = zigzag(a, b - 28, y, 9, 16)
    it.poly(zz, stroke=INK, sw=2)
    it.poly([(b - 28, y), (b, y)], stroke=BLUE, sw=2, typ="arrow", end="triangle")

emo("Abuse", abuse)

lib = {"type": "excalidrawlib", "version": 2, "source": "https://excalidraw.com", "libraryItems": [i.out() for i in items]}
out = sys.argv[1]
with open(out, "w") as f:
    json.dump(lib, f, indent=2)
print(len(items), "items ->", out)
for i in items:
    print(" -", i.name)
