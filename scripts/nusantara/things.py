"""Models the Nusantara things as whole shapes: real boards, carved edges, courses of tiles. No image and no sprinkled points.

Metres, y up, z towards the camera. Every corner knows its colour by number and how much sky it sees.
Run: blender --background --python scripts/nusantara/things.py [-- name name]
Writes public/media/nusantara/things.bin (gzip): a line of JSON, then per thing its corners (12 bytes each) and its triangles.
"""
import gzip, json, math, sys
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

ROOT = Path(__file__).resolve().parents[2]
TONES = "tile tileDark lace wood woodLight gold plaster shade leaf leafLight leafDark trunk brick petal petalDark spot teal tealLight sail pink stone white black".split(); T = {n: i for i, n in enumerate(TONES)}
V = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v) + 1e-12)

class Thing:
    def __init__(self): self.p, self.n, self.c, self.f, self.k, self.part, self.g, self.grain = [], [], [], [], [], 0, [], None
    def lay(self, q):
        """A point as the grain sees it: first along the board, then across; every piece is cut from another place of the tree."""
        o = self.part * 7.31 % 97; a = (0, 1, 2) if self.grain is None else self.grain; return (q[a[0]] + o, q[a[1]] + o * .37, q[a[2]])
    def face(self, pts, tone, n=None):
        pts = [np.asarray(q, float) for q in pts]; m = unit(np.cross(pts[1] - pts[0], pts[2] - pts[0])) if n is None else n; k = len(self.p); each = isinstance(m, list)
        for i, q in enumerate(pts): self.p.append(q); self.n.append(unit(np.asarray(m[i] if each else m, float))); self.c.append(T[tone]); self.k.append(self.part); self.g.append(self.lay(q))
        for i in range(1, len(pts) - 1): self.f.append((k, k + i, k + i + 1))
    def box(self, x, y, z, w, h, d, tone, sides="fblrtu"):
        """Centre in x and z, foot in y."""
        self.part += 1; self.grain = tuple(int(v) for v in np.argsort((-w, -h, -d), kind="stable"))
        a, b, c, e, g, i = x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2
        S = {"f": ((a, c, i), (b, c, i), (b, e, i), (a, e, i)), "b": ((b, c, g), (a, c, g), (a, e, g), (b, e, g)), "l": ((a, c, g), (a, c, i), (a, e, i), (a, e, g)), "r": ((b, c, i), (b, c, g), (b, e, g), (b, e, i)), "t": ((a, e, i), (b, e, i), (b, e, g), (a, e, g)), "u": ((a, c, g), (b, c, g), (b, c, i), (a, c, i))}
        for s in sides: self.face(S[s], tone)
    def sheet(self, f, nu, nv, tone, flip=False):
        """A smooth surface f(u, v). `tone` may be a function of (u, v)."""
        self.part += 1
        P = [[np.asarray(f(i / nu, j / nv), float) for i in range(nu + 1)] for j in range(nv + 1)]; e = 1e-3
        def nrm(u, v): a = np.asarray(f(min(1, u + e), v)) - np.asarray(f(max(0, u - e), v)); b = np.asarray(f(u, min(1, v + e))) - np.asarray(f(u, max(0, v - e))); m = np.cross(a, b); return unit(-m if flip else m)
        N = [[nrm(min(.999, max(.001, i / nu)), min(.999, max(.001, j / nv))) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; q = q[::-1] if flip else q; self.face([P[a][b] for a, b in q], tone((i + .5) / nu, (j + .5) / nv) if callable(tone) else tone, [N[a][b] for a, b in q])
    def tube(self, pts, rad, tone, m=10, caps=True):
        self.part += 1
        p = np.asarray(pts, float); k = len(p); R = [rad(i / (k - 1)) if callable(rad) else rad for i in range(k)]; ring = []
        for i in range(k):
            e = unit(p[min(k - 1, i + 1)] - p[max(0, i - 1)]); x = unit(np.cross(e, V(0, 0, 1) if abs(e[2]) < .9 else V(1, 0, 0))); y = np.cross(e, x); ring.append([(p[i] + (x * math.cos(a) + y * math.sin(a)) * R[i], x * math.cos(a) + y * math.sin(a)) for a in np.linspace(0, 2 * math.pi, m + 1)])
        for i in range(k - 1):
            for j in range(m): q = [ring[i][j], ring[i][j + 1], ring[i + 1][j + 1], ring[i + 1][j]]; self.face([a for a, _ in q], tone(i / (k - 1)) if callable(tone) else tone, [b for _, b in q])
        if caps: self.face([a for a, _ in ring[-1][:-1]], tone(1) if callable(tone) else tone)
    def ball(self, x, y, z, r, tone, m=12, squash=1.0): self.sheet(lambda u, v: V(x + r * math.sin(math.pi * v) * math.cos(-2 * math.pi * u), y - r * squash * math.cos(math.pi * v), z + r * math.sin(math.pi * v) * math.sin(-2 * math.pi * u)), m, max(4, m // 2), tone)
    def cut(self, loops, at, x, y, thick, tone, edge=None):
        """A flat shape sawn out of a board: outline first, then holes, in the plane of x and y at `at`."""
        at, x, y = np.asarray(at, float), np.asarray(x, float), np.asarray(y, float); n = unit(np.cross(x, y)); flat = [q for l in loops for q in l]; w = [at + x * a + y * b + n * thick for a, b in flat]; k = len(self.p)
        self.part += 1
        for q in w: self.p.append(q); self.n.append(n); self.c.append(T[tone]); self.k.append(self.part); self.g.append(self.lay(q))
        for t in tessellate_polygon([[Vector((a, b, 0)) for a, b in l] for l in loops]):
            a, b, c = (np.array(flat[i]) for i in t); s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(s) > 1e-9: self.f.append(tuple(k + i for i in (t if s > 0 else t[::-1])))
        if thick:
            for l in loops:
                area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(l, l[1:] + l[:1])); l = l if area > 0 else l[::-1]
                for a, b in zip(l, l[1:] + l[:1]): A, B = at + x * a[0] + y * a[1], at + x * b[0] + y * b[1]; self.face([A, B, B + n * thick, A + n * thick], edge or tone)

def ring(cx, cy, r, m=10): return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, m, endpoint=False)]
def lace(t, a, b, drop=.42, tone="lace", out=V(0, 0, 1), pitch=.36):
    """The sawn board under an eave: a straight rail, pointed teeth with shoulders, a hole in each."""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); x = (b - a) / L; y = unit(np.cross(out, x)); k = max(1, round(L / pitch)); w = L / k; h = drop
    for i in range(k):
        c = w * (i + .5); pts = [(c - w / 2, 0), (c - w / 2, -h * .38), (c - w * .40, -h * .46), (c - w * .28, -h * .50), (c - w * .24, -h * .62), (c - w * .15, -h * .78), (c, -h), (c + w * .15, -h * .78), (c + w * .24, -h * .62), (c + w * .28, -h * .50), (c + w * .40, -h * .46), (c + w / 2, -h * .38), (c + w / 2, 0)]
        t.cut([pts, ring(c, -h * .55, w * .115, 8), ring(c - w / 2 + .001 + w * .5, -h * .24, w * .06, 6)], a, x, y, .05, tone)

def house():
    """Rumah Bubungan Lima, after the one in the Bengkulu pavilion of Taman Mini."""
    t = Thing(); floor, eave = 1.9, 4.05
    prof = np.array([(7.3, 5.3, eave), (5.6, 4.05, 4.62), (4.1, 2.95, 5.28), (3.05, 2.05, 6.25), (2.35, 1.25, 7.6), (1.72, .42, 9.25)]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    at = lambda u: V(*(np.interp(min(1, max(0, u)) * d[-1], d, prof[:, a]) for a in range(3))); smooth = lambda u: sum(at(u + o) * w for o, w in ((-.10, .15), (-.05, .22), (0, .26), (.05, .22), (.10, .15)))
    rows = 34
    for j in range(rows):
        (w, q, y), (W, Q, Y) = smooth(j / rows), smooth((j + 1) / rows); lift = .055; tone = "tileDark" if j % 7 == 3 else "tile"
        # each course lies on the one below it, and its lower edge stands off
        A = [V(-w, y + lift, q + lift), V(w, y + lift, q + lift), V(w, y + lift, -q - lift), V(-w, y + lift, -q - lift)]; B = [V(-W, Y, Q), V(W, Y, Q), V(W, Y, -Q), V(-W, Y, -Q)]; A = [p + V(math.copysign(lift, p[0]), 0, 0) for p in A]
        t.part += 1
        for i in range(4): k = (i + 1) % 4; t.face([A[i], A[k], B[k], B[i]], tone); t.face([A[i] - V(0, lift * 1.5, 0), A[k] - V(0, lift * 1.5, 0), A[k], A[i]], "tileDark")
    for a in (-1, 1):
        for b in (-1, 1): t.tube([smooth(u) * V(a, 0, 0) + V(0, smooth(u)[2] + .10, b * smooth(u)[1]) for u in np.linspace(0, 1, 18)], .085, "lace", 8)
    w, q, y = smooth(1); t.box(0, y - .02, 0, 2 * w + .3, .16, 2 * q + .2, "lace")
    for a in (-1, 1): t.tube([(a * (w + .05), y + .1, 0), (a * (w + .22), y + .42, 0), (a * (w + .12), y + .82, 0)], lambda u: .13 * (1 - .88 * u), "lace", 8)
    W, Q, Y = prof[0]; e = Y - .02
    lace(t, (-W, e, Q + .04), (-3.8, e, Q + .04)); lace(t, (3.8, e, Q + .04), (W, e, Q + .04)); lace(t, (W + .04, e, Q), (W + .04, e, -Q), out=V(1, 0, 0)); lace(t, (-W - .04, e, -Q), (-W - .04, e, Q), out=V(-1, 0, 0)); t.face([(-W, e - .08, -Q), (W, e - .08, -Q), (W, e - .08, Q), (-W, e - .08, Q)], "shade")
    # porch: a gable that comes forward over the steps
    z0, z1, top, low, half = 3.2, 7.1, 5.78, 4.12, 3.8; slope = lambda u: low + (top - low) * u - .16 * math.sin(math.pi * u); n = 14
    for a in (-1, 1):
        for j in range(n):
            u, v = j / n, (j + 1) / n; P = [V(a * half * (1 - u), slope(u) + .05, z1), V(a * half * (1 - u), slope(u) + .05, z0), V(a * half * (1 - v), slope(v), z0), V(a * half * (1 - v), slope(v), z1)]; t.face(P if a > 0 else P[::-1], "tileDark" if j % 7 == 3 else "tile")
        edge = [(a * half * (1 - u), slope(u)) for u in np.linspace(0, 1, 15)]; under = [(x, y - .24) for x, y in edge]; loop = edge + under[::-1]; t.cut([loop if a < 0 else loop[::-1]], (0, 0, z1), V(1, 0, 0), V(0, 1, 0), .10, "lace")
        for i in range(12): u = (i + .5) / 12; x, y = a * half * (1 - u), slope(u) - .22; t.cut([[(x - .13, y + .02), (x - .11, y - .12), (x, y - .27), (x + .11, y - .12), (x + .13, y + .02)], ring(x, y - .09, .036, 6)], (0, 0, z1 + .01), V(1, 0, 0), V(0, 1, 0), .06, "lace")
    t.tube([(0, top + .06, z0), (0, top + .06, z1 + .12)], .09, "lace", 8); t.tube([(0, top, z1 + .05), (0, top + .3, z1 + .05), (0, top + .95, z1 + .05)], lambda u: .12 * (1 - .9 * u), "lace", 8)
    t.cut([[(-half + .35, low - .05), (half - .35, low - .05), (0, top - .16)]], (0, 0, z1 - .4), V(1, 0, 0), V(0, 1, 0), .0, "wood")
    c = low + .20; t.cut([ring(0, c, .20, 20)], (0, 0, z1 - .38), V(1, 0, 0), V(0, 1, 0), .10, "gold")
    for i in range(9):
        a = math.pi * (i + .5) / 9; f = lambda r, s: (r * math.cos(a) - s * math.sin(a), c + r * math.sin(a) + s * math.cos(a)); t.cut([[f(.26, 0), f(.42, -.085), f(.62, -.075), f(.86, 0), f(.62, .075), f(.42, .085)]], (0, 0, z1 - .38), V(1, 0, 0), V(0, 1, 0), .06, "lace")
    for a in (-1, 1): t.cut([[(a * 1.15, c - .12), (a * 1.45, c + .16), (a * 2.05, c + .02), (a * 2.55, c - .16), (a * 1.9, c - .20)][::a]], (0, 0, z1 - .38), V(1, 0, 0), V(0, 1, 0), .05, "gold")
    lace(t, (-half + .2, low - .06, z1 - .16), (half - .2, low - .06, z1 - .16), .50)
    # floor, posts, footings
    t.box(0, floor - .28, -.1, 12.5, .28, 9.1, "woodLight"); t.box(0, floor - .28, 5.5, 6.7, .28, 2.7, "woodLight"); t.box(0, floor - .40, -.1, 12.2, .12, 8.8, "wood", "flru"); t.box(0, floor - .40, 5.5, 6.4, .12, 2.4, "wood", "flru")
    for x in np.linspace(-5.7, 5.7, 5):
        for z in (4.0, 0, -4.0): t.box(x, .22, z, .34, floor - .5, .34, "wood", "fblr"); t.box(x, 0, z, .58, .26, .58, "plaster", "fblrt")
    for x in (-3.0, 3.0): t.box(x, .22, 6.5, .34, floor - .5, .34, "wood", "fblr"); t.box(x, 0, 6.5, .58, .26, .58, "plaster", "fblrt")
    def post(x, z, h, w=.22): t.box(x, floor, z, w, h, w, "wood", "fblr"); t.box(x, floor, z, w + .12, .22, w + .12, "gold", "fblrt"); t.box(x, floor + h - .5, z, w + .10, .12, w + .10, "gold")
    for x in (-5.9, -3.95, 3.95, 5.9): post(x, 4.2, eave + .2 - floor)
    for x in (-3.05, -1.62, 1.62, 3.05): post(x, 6.5, low + .1 - floor, .24)
    def rail(a, b, side=False):
        a, b = V(*a), V(*b); L = np.linalg.norm(b - a); m = (a + b) / 2; size = lambda h, d: (d, h, L) if side else (L, h, d)
        for y, h, d in ((.12, .07, .08), (.92, .09, .13)): t.box(m[0], floor + y, m[2], *size(h, d), "lace")
        for i in range(k := max(2, round(L / .27))): q = a + (b - a) * (i + .5) / k; t.tube([(q[0], floor + .18 + .74 * v, q[2]) for v in (0, .12, .3, .5, .72, .88, 1)], lambda v: .030 + .034 * math.sin(math.pi * v) ** 2 + .012 * (v < .05 or v > .95), "lace", 6, False)
    rail((-5.8, 0, 4.35), (-4.05, 0, 4.35)); rail((-3.85, 0, 4.35), (-3.3, 0, 4.35)); rail((4.05, 0, 4.35), (5.8, 0, 4.35)); rail((3.3, 0, 4.35), (3.85, 0, 4.35)); rail((-2.95, 0, 6.6), (-1.75, 0, 6.6)); rail((1.75, 0, 6.6), (2.95, 0, 6.6)); rail((3.2, 0, 6.4), (3.2, 0, 4.4), True); rail((-3.2, 0, 4.4), (-3.2, 0, 6.4), True)
    # walls of boards, doors, louvred windows with their shutters open
    zf = 2.6
    for i in range(k := 32): w = 11.2 / k; t.box(-5.6 + w * (i + .5), floor, zf - .05 - .03 * (i % 2), w * .97, eave + .4 - floor, .1, "wood" if i % 2 else "woodLight", "flr")
    t.box(0, floor, zf - .16, 11.2, eave + .4 - floor, .02, "shade", "f")
    for a in (-1, 1):
        for i in range(k := 18): w = 6.4 / k; z = zf - w * (i + .5); t.box(a * (5.55 + .03 * (i % 2)), floor, z, .1, eave + .3 - floor, w * .97, "wood" if i % 2 else "woodLight", "lrfb")
    def frame(x, y, w, h, z, tone="lace", s=.10): t.box(x - w / 2, y, z, s, h, .12, tone); t.box(x + w / 2, y, z, s, h, .12, tone); t.box(x, y + h, z, w + s * 1.8, s * 1.2, .16, tone); t.box(x, y - s, z, w + s * 1.8, s, .18, tone)
    t.box(0, floor + .02, zf + .02, 1.9, 1.86, .04, "shade", "f"); frame(0, floor + .05, 1.95, 1.86, zf + .05, "gold")
    for a in (-1, 1):
        t.box(a * .47, floor + .06, zf + .07, .88, 1.78, .05, "woodLight", "flrt")
        for y, h in ((.18, .62), (.92, .78)): t.box(a * .47, floor + y, zf + .11, .60, h, .04, "wood", "flrtu"); t.cut([[(a * .47 - .18, floor + y + h / 2), (a * .47, floor + y + h / 2 - .22), (a * .47 + .18, floor + y + h / 2), (a * .47, floor + y + h / 2 + .22)]], (0, 0, zf + .13), V(1, 0, 0), V(0, 1, 0), .03, "gold")
    for x in (-4.45, -2.35, 2.35, 4.45):
        t.box(x, floor + .55, zf + .01, .84, 1.2, .04, "shade", "f"); frame(x, floor + .55, .86, 1.2, zf + .05)
        for i in range(9): y = floor + .60 + i * .128; t.face([(x - .39, y, zf + .13), (x + .39, y, zf + .13), (x + .39, y + .11, zf + .05), (x - .39, y + .11, zf + .05)], "gold")
        for a in (-1, 1): t.box(x + a * .66, floor + .55, zf + .10, .34, 1.2, .05, "woodLight", "flrtu"); t.box(x + a * .66, floor + .70, zf + .14, .20, .9, .03, "gold", "flrtu")
    # nine steps between plastered walls
    for i in range(9): y = floor * (9 - i) / 9.6; t.box(0, 0, 6.95 + i * .30, 2.7, y, .30, "plaster", "f"); t.box(0, y - .05, 6.97 + i * .30, 2.74, .07, .34, "lace", "ftu")
    for a in (-1, 1):
        side = [(6.8, 0), (9.62, 0), (9.62, .55), (6.8, floor + .42)]; x0, x1 = a * 1.32, a * 1.66
        for x, n in ((x0, -a), (x1, a)): q = [(x, y, z) for z, y in side]; t.face(q if n < 0 else q[::-1], "plaster", V(n, 0, 0))
        t.face([(min(x0, x1) - .05, .60, 9.62), (max(x0, x1) + .05, .60, 9.62), (max(x0, x1) + .05, floor + .47, 6.8), (min(x0, x1) - .05, floor + .47, 6.8)], "lace"); t.face([(min(x0, x1), 0, 9.62), (max(x0, x1), 0, 9.62), (max(x0, x1), .6, 9.62), (min(x0, x1), .6, 9.62)], "plaster")
        for z, h in ((9.78, 1.25), (6.75, floor + .95)): t.box(a * 1.49, 0, z, .54, h, .54, "plaster", "fblr"); t.box(a * 1.49, h - .32, z, .60, .07, .60, "gold"); t.box(a * 1.49, h, z, .72, .13, .72, "lace"); t.ball(a * 1.49, h + .34, z, .24, "lace", 14)
    return t

def palm(high=7.4, lean=.9, seed=1, fronds=14):
    r = np.random.default_rng(seed); t = Thing(); u = np.linspace(0, 1, 22); trunk = np.stack([lean * u ** 1.7, high * u, .25 * np.sin(u * 2.2) * lean], 1); t.tube(trunk, lambda v: .22 * (1 - v) ** 3 + .145 - .04 * v + .012 * (round(v * 21) % 2), lambda v: "trunk" if round(v * 21) % 2 else "wood", 9); c = trunk[-1]
    for i in range(6): a = i * 1.047; t.ball(c[0] + .24 * math.cos(a), c[1] - .24, c[2] + .24 * math.sin(a), .17, "gold" if i % 2 else "brick", 8)
    for i in range(fronds):
        a = i / fronds * 2 * math.pi + r.uniform(-.14, .14); lift = r.uniform(.15, 1.0) if i % 3 else r.uniform(1.05, 1.4); L = r.uniform(2.6, 3.3); o, side = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a)); f = lambda v: c + o * (L * v * (1 - .16 * v)) * math.cos(lift * .7) + V(0, 1, 0) * L * (math.sin(lift * .8) * v - (.62 + .35 * math.cos(lift)) * v ** 2.1)
        t.tube([f(v) for v in np.linspace(0, 1, 9)], lambda v: .035 * (1 - .8 * v), "leafLight", 4, False); k = 17
        for j in range(1, k + 1):
            w = j / k; q = f(w); along = unit(f(min(1, w + .02)) - f(w - .02)); long = .98 * math.sin(math.pi * min(1, w * .84 + .15)) ** .8
            for b in (-1, 1):
                e = q + (side * b * .74 + along * .55 - V(0, .52, 0)) * long; m = (q + e) / 2 + V(0, .10 * long, 0) + along * .07; g = (q + e) / 2 + V(0, .10 * long, 0) - along * .07; P = [q, g, e, m]; n = unit(np.cross(g - q, e - q)); n = n * (np.sign(n[1]) or 1)
                t.face(P, "leaf" if i % 2 else "leafDark", n); t.face(P[::-1], "leaf" if i % 2 else "leafDark", n)
    return t

def tree(high=6.5, R=2.3, seed=3, lumps=8):
    """A broad tree: a buttressed foot, and a crown of rounded heaps in three greens."""
    r = np.random.default_rng(seed); t = Thing(); u = np.linspace(0, 1, 9); t.tube(np.stack([.3 * np.sin(u * 2), high * .78 * u, 0 * u], 1), lambda v: .22 + .45 * max(0, 1 - v * 5) ** 2, "trunk", 9)
    for a in (.5, 2.4): t.tube([(.2, high * .5, 0), (.2 + R * .3 * math.cos(a), high * .66, .3), (.2 + R * .55 * math.cos(a), high * .82, .4)], lambda v: .13 * (1 - .5 * v), "trunk", 7)
    t.ball(0, high, -.2, R * .74, "leaf", 24, .80)
    for i, a in enumerate(np.linspace(0, 2 * math.pi, lumps, endpoint=False) + .3): t.ball(R * .80 * math.cos(a), high - .18 * R + r.uniform(-.25, .32) * R, R * .60 * math.sin(a), R * r.uniform(.40, .56), ("leafDark", "leaf", "leafLight")[i % 3], 22, .80)
    for i in range(3): t.ball(R * r.uniform(-.5, .5), high + R * .42, R * .35, R * r.uniform(.24, .34), "leafLight", 12, .8)
    return t

def blade(t, f, side, L, wide, tone, rib="leafLight", nv=12, dip=.30, notch=0):
    """A large leaf along the line f(v), folded a little at its rib."""
    half = lambda v: wide * math.sin(math.pi * min(1, v * .93 + .05)) ** .62 * (1 - notch * (int(v * 11) % 2))
    for s in (-1, 1):
        g = lambda u, v, s=s: np.asarray(f(v)) + side * s * u * half(v) - V(0, dip * u * half(v), 0); t.sheet(g, 2, nv, tone if s > 0 else tone, flip=s > 0); t.sheet(g, 2, nv, tone, flip=s < 0)
    t.tube([np.asarray(f(v)) + V(0, .015, .01) for v in np.linspace(0, .97, 8)], lambda v: wide * .055 * (1 - .8 * v), rib, 5, False)

def banana(seed=2, n=8, L=2.9, notch=.12):
    r = np.random.default_rng(seed); t = Thing(); t.tube([(0, 0, 0), (.03, .8, 0), (.05, 1.7, 0)], lambda v: .20 - .07 * v, "leafLight", 9)
    for i in range(n):
        a = i / n * 2 * math.pi + r.uniform(-.2, .2); o, side = V(math.cos(a), 0, math.sin(a) * .8), V(-math.sin(a), 0, math.cos(a)); l = L * r.uniform(.8, 1.1); rise = r.uniform(.9, 1.5); f = lambda v, o=o, l=l, rise=rise: V(.05, 1.6, 0) + o * l * (.15 + .85 * v) * v ** .4 * .8 + V(0, 1, 0) * l * (rise * v - .95 * v ** 2.3); blade(t, f, side, l, .40, ("leaf", "leafDark", "leafLight")[i % 3], notch=notch, nv=14)
    t.tube([(.05, 1.7, 0), (.5, 2.0, .35), (.72, 1.6, .5)], .05, "leafLight", 6); t.ball(.74, 1.42, .52, .16, "petal", 9, 1.6)
    return t

def fern(seed=5, n=10, L=1.35):
    r = np.random.default_rng(seed); t = Thing()
    for i in range(n):
        a = i / n * 6.283 + r.uniform(-.2, .2); o, side = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a)); l = L * r.uniform(.75, 1.1); f = lambda v, o=o, l=l: o * l * v + V(0, 1, 0) * l * (1.35 * v - 1.35 * v ** 2.1); tone = "leaf" if i % 2 else "leafLight"
        t.tube([f(v) for v in np.linspace(0, 1, 6)], lambda v: .018 * (1 - .7 * v), "leafLight", 4, False)
        for j in range(1, 14):
            w = j / 14; q = f(w); long = .38 * (1 - w) ** .7 + .05
            for b in (-1, 1): e = q + side * b * long + o * long * .35 - V(0, long * .22, 0); m = o * .055; n3 = V(0, 1, .3); P = [q - m, (q + e) / 2 - m * 1.2, e, (q + e) / 2 + m * 1.2]; t.face(P, tone, n3); t.face(P[::-1], tone, n3)
    return t

def rafflesia():
    """Rafflesia arnoldii: five thick lobes with pale warts, a bowl with a rim, spikes on the disc inside."""
    r = np.random.default_rng(11); t = Thing(); R0, R1 = .55, 1.85
    for k in range(5):
        A = k / 5 * 2 * math.pi + math.pi / 2; o, side = V(math.cos(A), 0, math.sin(A)), V(-math.sin(A), 0, math.cos(A)); wide = lambda v: (.33 + .47 * math.sin(math.pi * min(1, .06 + v * .72)) ** 1.1) * (1 if v < .66 else math.sqrt(max(.0004, 1 - ((v - .66) / .345) ** 2)))
        def place(u, v, k=k): u = 2 * u - 1; return o * (R0 * .9 + (R1 - R0 * .9) * v) + side * u * wide(v) + V(0, .30 + .30 * math.sin(math.pi * min(1, v * .9)) - .55 * max(0, v - .45) ** 1.5 - .20 * u * u + .03 * math.sin(u * 5 + v * 9 + k), 0)
        t.sheet(place, 12, 14, "petal"); t.sheet(lambda u, v: place(u, v) - V(0, .10, 0) * (1 - abs(2 * u - 1) ** 4), 8, 10, "petalDark", flip=True)
        for _ in range(17): u, v = r.uniform(.12, .88), r.uniform(.10, .93); q = place(u, v); t.ball(q[0], q[1] - .01, q[2], r.uniform(.05, .115), "spot", 7, .45)
    t.sheet(lambda u, v: V((.66 + .14 * math.cos(-.5 + v * 3.4)) * math.cos(-u * 6.2832), .44 + .22 * math.sin(-.5 + v * 3.4), (.66 + .14 * math.cos(-.5 + v * 3.4)) * math.sin(-u * 6.2832)), 26, 9, lambda u, v: "petal" if v < .62 else "petalDark"); t.sheet(lambda u, v: V(.55 * (1 - v) * math.cos(-u * 6.2832), .42 - .34 * math.sin(v * 1.5), .55 * (1 - v) * math.sin(-u * 6.2832)), 22, 5, "petalDark")
    for i in range(12): a = i * .5236; t.ball(.72 * math.cos(a), .655, .72 * math.sin(a), .05, "spot", 6, .5)
    for i in range(19): a = i * 2.4; R = .05 + .30 * math.sqrt(i / 19); t.tube([(R * math.cos(a), .08, R * math.sin(a)), (R * math.cos(a) * 1.05, .40, R * math.sin(a) * 1.05)], lambda v: .036 * (1 - .75 * v), "gold", 5)
    return t

def flag(seed=0, high=6.6, tones=("gold", "lace", "brick")):
    """Umbul-umbul: a bamboo pole that bows at the top, with a long tapering banner."""
    t = Thing(); f = lambda v: V(.0 + .95 * max(0, v - .72) ** 1.5 * 6.4, high * (v - .42 * max(0, v - .74) ** 1.6 * 4), 0); t.tube([f(v) for v in np.linspace(0, 1, 20)], lambda v: .06 * (1 - .7 * v), "gold", 7)
    w = lambda v: .86 * (1 - v) ** .55 + .02; g = lambda u, v: V(.07 + u * w(v), high * (.80 - .66 * v) , .16 * math.sin(v * 9 + u * 1.6 + seed) * (u + .15)); pick = lambda u, v: tones[1] if u > .86 or int(v * 9) % 3 == 1 and .25 < u < .62 else tones[2] if int(v * 9) % 3 == 1 else tones[0]
    for s in (False, True): t.sheet(g, 12, 45, pick, flip=s)
    for i in range(6): v = i / 6; q = g(1, v); t.ball(q[0] + .03, q[1], q[2], .05, tones[2], 6)
    return t

def kite(tones=("gold", "brick", "lace")):
    """Layang-layang with a long tail."""
    t = Thing(); a, b, c = tones
    for s in (1, -1):
        for q, n in (([(0, 1), (-.72, .18), (0, .18)], a), ([(0, 1), (0, .18), (.72, .18)], b), ([(-.72, .18), (0, -1.05), (0, .18)], b), ([(0, .18), (0, -1.05), (.72, .18)], a)): P = [(x, y, .02 * s) for x, y in q]; t.face(P if s > 0 else P[::-1], n)
        P = [(0, .5, .04 * s), (-.22, .18, .04 * s), (0, -.16, .04 * s), (.22, .18, .04 * s)]; t.face(P if s > 0 else P[::-1], c)
        g = lambda u, v: V((u - .5) * .11 + .26 * math.sin(v * 9) * v, -1.0 - 2.7 * v, .1 * math.cos(v * 7)); t.sheet(g, 1, 22, lambda u, v: (c, b)[int(v * 12) % 2], flip=s < 0)
        for x in (-.72, .72):
            for d in (-.09, 0, .09): P = [(x, .18, .01 * s), (x + d - .03, -.24, .01 * s), (x + d + .03, -.24, .01 * s)]; t.face(P if s > 0 else P[::-1], c)
    return t

def bird():
    """Burung enggang, the hornbill: this is its body, `wing` is one of its wings. It flies towards +x."""
    t = Thing(); t.sheet(lambda u, v: V(-.62 + 1.30 * v, .02 * math.sin(v * 3), 0) + V(0, math.cos(u * 6.2832), math.sin(u * 6.2832)) * (.19 * math.sin(math.pi * min(1, v * .92 + .06)) ** .7), 10, 10, lambda u, v: "white" if v < .16 else "black"); t.tube([(.55, .05, 0), (.85, .16, 0), (1.02, .19, 0)], lambda v: .11 + .035 * v, "gold", 9); t.ball(1.08, .20, 0, .17, "black", 10)
    t.tube([(1.16, .20, 0), (1.42, .16, 0), (1.66, .02, 0)], lambda v: .10 * (1 - .8 * v), "gold", 8); t.tube([(1.08, .34, 0), (1.26, .37, 0), (1.42, .34, 0)], lambda v: .065 * (1 - .4 * v), "brick", 7); t.ball(1.15, .25, .13, .035, "white", 6); t.ball(1.15, .25, -.13, .035, "white", 6)
    for i in range(5):
        a = -.16 + .08 * i
        for s in (1, -1): P = [(-.55, 0, a * .4), (-1.10, -.02, a * 1.5 - .045), (-1.36, 0, a * 1.7), (-1.10, -.02, a * 1.5 + .045)]; t.face(P if s > 0 else P[::-1], "white" if i % 2 == 0 else "black", V(0, s, .2))
    return t
def wing():
    t = Thing()
    for i in range(9):
        u = i / 8; x = .34 - .30 * u; L = .62 + 1.0 * math.sin(math.pi * (.30 + .5 * u)); a = -.10 + 1.05 * (1 - u); q = V(x - .10, 0, .10 + .75 * u * .9); e = q + V(-math.sin(1.15 - a) * .55 * L * .7 - .1, 0, math.cos(1.1 - a) * L * .72)
        d = V(.085, 0, .03)
        for s in (1, -1): P = [q - d, q + d, (e + q) / 2 + d * 1.25, e, (e + q) / 2 - d * 1.25]; t.face(P if s > 0 else P[::-1], "black" if i % 3 else "leafDark", V(0, s, .1)); w = q + (e - q) * .84; P = [w - d * .8, w + d * .8, e]; t.face([p + V(0, .006 * s, 0) for p in (P if s > 0 else P[::-1])], "white", V(0, s, .1))
    return t

def hen(cock=True):
    t = Thing(); body = "brick" if cock else "spot"; t.ball(0, .36, 0, .20, body, 12, .92); t.ball(-.14, .40, 0, .16, body, 10, .9); t.tube([(.12, .42, 0), (.20, .56, 0), (.22, .68, 0)], lambda v: .10 * (1 - .35 * v), "gold" if cock else body, 8); t.ball(.23, .72, 0, .075, "gold" if cock else body, 9); t.tube([(.29, .72, 0), (.37, .70, 0)], lambda v: .03 * (1 - .8 * v), "gold", 5); t.ball(.265, .745, .062, .015, "black", 5); t.ball(.265, .745, -.062, .015, "black", 5)
    for i in range(3): t.ball(.19 + .045 * i, .80 + .02 * (i == 1), 0, .032, "petal", 6, 1.3)
    t.ball(.27, .65, 0, .03, "petal", 6, 1.4)
    for i in range(6 if cock else 3):
        a = .55 + .28 * i; L = .44 if cock else .24
        for s in (1, -1): q = V(-.24, .42, .02 * (i - 2)); e = q + V(-math.cos(a) * L, math.sin(a) * L * .95, 0); m = (q + e) / 2 + V(-.10, .09, 0) * (1 if cock else .4); P = [q, m + V(-.03, .03, 0), e, m - V(-.04, .05, 0)]; t.face(P if s > 0 else P[::-1], ("teal", "black", "gold")[i % 3] if cock else "spot", V(0, .2, s))
    for z in (.07, -.07): t.tube([(.0, .20, z), (.02, .10, z), (.01, .0, z)], .014, "gold", 5); t.face([(.01, .012, z - .05), (.11, .012, z - .03), (.11, .012, z + .03), (.01, .012, z + .05)][::-1], "gold", V(0, 1, 0))
    return t

def boat():
    t = Thing(); L = 5.2; w = lambda x, v: .72 * (.35 + .65 * v) * (1 - abs(x) ** 2.6); hull = lambda s: (lambda u, v: V((2 * u - 1) * L / 2 * (.80 + .20 * v), .02 + v * .72 + .60 * abs(2 * u - 1) ** 3 * v, s * w(2 * u - 1, v)))
    for s in (1, -1): t.sheet(hull(s), 26, 5, lambda u, v: "lace" if v > .8 else "teal" if v > .6 else "wood", flip=s < 0); t.sheet(hull(s), 26, 5, "woodLight", flip=s > 0)
    t.tube([(.3, .4, 0), (.3, 5.7, 0)], lambda v: .07 * (1 - .4 * v), "trunk", 7); sail = lambda u, v: (V(-2.3, 1.15, 0) * (1 - u) + V(2.1, 1.0, 0) * u) * (1 - v) + V(.45, 5.5, 0) * v + V(0, 0, .60 * math.sin(math.pi * u) * (1 - v) ** .6)
    for s in (False, True): t.sheet(sail, 8, 16, lambda u, v: "brick" if .28 < v < .40 or .52 < v < .58 else "sail", flip=s)
    return t

def dhol():
    """The large drum of Bengkulu, on its stand."""
    t = Thing(); t.sheet(lambda u, v: V((.44 + .10 * math.sin(math.pi * v)) * math.cos(-u * 6.2832), .30 + .82 * v, (.44 + .10 * math.sin(math.pi * v)) * math.sin(-u * 6.2832)), 22, 8, lambda u, v: "gold" if v < .12 or v > .88 else "lace" if .44 < v < .56 and int(u * 22) % 2 else "brick"); t.cut([ring(0, 0, .45, 22)], (0, 1.12, 0), V(1, 0, 0), V(0, 0, -1), .03, "plaster")
    for i in range(11): a = i / 11 * 6.2832; t.tube([(.47 * math.cos(a), 1.08, .47 * math.sin(a)), (.56 * math.cos(a + .28), .72, .56 * math.sin(a + .28)), (.47 * math.cos(a + .57), .36, .47 * math.sin(a + .57))], .014, "lace", 4, False)
    for a in (.5, 2.6, 4.7): t.box(.42 * math.cos(a), 0, .42 * math.sin(a), .12, .36, .12, "wood")
    return t

def bush(seed=1, flowers=9):
    r = np.random.default_rng(seed); t = Thing()
    for i in range(6): t.ball(r.uniform(-.75, .75), r.uniform(.20, .42), r.uniform(-.25, .25), r.uniform(.32, .50), ("leaf", "leafDark", "leafLight")[i % 3], 11, .85)
    for i in range(flowers):
        c = V(r.uniform(-.95, .95), r.uniform(.45, .82), .30 + r.uniform(0, .25)); k = r.uniform(.10, .15); tone = ("pink", "petal", "gold")[i % 3]
        for j in range(5): a = j * 1.2566 + i; f = lambda q, s: tuple(np.array((c[0], c[1])) + k * np.array((q * math.cos(a) - s * math.sin(a), q * math.sin(a) + s * math.cos(a)))); t.cut([[f(.1, 0), f(.6, -.42), f(1.2, -.30), f(1.3, 0), f(1.2, .30), f(.6, .42)]], (0, 0, c[2]), V(1, 0, 0), V(0, 1, 0), .02, tone)
        t.ball(c[0], c[1], c[2] + .03, k * .32, "spot", 6)
    return t

def fence(n=9, w=.55):
    t = Thing()
    for i in range(n): t.tube([(i * w, 0, 0), (i * w, .95 + .08 * (i % 2), 0)], .045, "gold", 7); t.ball(i * w, .97 + .08 * (i % 2), 0, .055, "lace", 7)
    for y in (.35, .75): t.tube([(-.15, y, .05), ((n - 1) * w + .15, y, .05)], .032, "trunk", 6)
    return t

def tuft():
    """A fan of long blades, for the front of the picture: every blade is seen whole."""
    t = Thing()
    for i, (a, l) in enumerate(((-1.12, 1.25), (-.72, 1.7), (-.34, 2.05), (.02, 2.3), (.38, 2.0), (.76, 1.65), (1.16, 1.2))):
        o = V(math.sin(a), math.cos(a), 0); side = V(math.cos(a), -math.sin(a), 0); f = lambda v, o=o, side=side, l=l, a=a: o * l * v + V(math.sin(a) * .42 * l * v * v, -abs(a) * .20 * l * v * v, .02 * (3 - abs(i - 3)))
        for flip in (False, True): t.sheet(lambda u, v: f(v) + side * (2 * u - 1) * (.155 * math.sin(math.pi * min(1, v * .80 + .20)) ** .8 * (1 - v ** 5)), 4, 16, "leafDark" if i % 2 else "leaf", flip=flip)
        t.tube([f(v) + V(0, 0, .02) for v in np.linspace(.04, .93, 8)], lambda v: .014 * (1 - .6 * v), "leafLight", 4, False)
    return t

THINGS = {"tuft": tuft, "house": house, "palmA": lambda: palm(seed=1), "palmB": lambda: palm(high=9.2, lean=-1.3, seed=4, fronds=13), "treeA": tree, "treeB": lambda: tree(8.4, 2.9, 8, 10), "banana": banana, "leaves": lambda: banana(4, 9, 3.0, 0), "fern": fern, "rafflesia": rafflesia, "flagA": flag, "flagB": lambda: flag(2, 7.2, ("teal", "lace", "gold")),
    "kiteA": kite, "kiteB": lambda: kite(("teal", "lace", "brick")), "bird": bird, "wing": wing, "cock": hen, "hen": lambda: hen(False), "boat": boat, "dhol": dhol, "bushA": bush, "bushB": lambda: bush(6, 11), "fence": fence}

def pack(t):
    P, N, C, F = np.array(t.p), np.array(t.n), np.array(t.c), np.array(t.f, int); tree = BVHTree.FromPolygons([tuple(x) for x in P] + [(-60, -.02, -60), (60, -.02, -60), (60, -.02, 60), (-60, -.02, 60)], [tuple(map(int, f)) for f in F] + [(len(P), len(P) + 3, len(P) + 2, len(P) + 1)])
    size = np.linalg.norm(P.max(0) - P.min(0)); reach = min(2.2, size * .25); rays = 18; seen = {}; sky = np.ones(len(P))
    a = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, V(0, 1, 0), V(1, 0, 0))); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(N, a); dirs = [(math.sqrt(1 - z * z) * math.cos(k * 2.4), math.sqrt(1 - z * z) * math.sin(k * 2.4), z) for k in range(rays) for z in [math.sqrt((k + .5) / rays)]]
    mid = {}
    for f in F: 
        for i in f: mid.setdefault(int(i), P[f].mean(0))
    for i in range(len(P)):
        q = P[i] + (mid.get(i, P[i]) - P[i]) * .06; key = (*np.round(q, 2), *np.round(N[i], 1))
        if key not in seen: o = Vector(q + N[i] * .02); seen[key] = 1 - sum(1 - .6 * h[3] / reach for d in dirs for h in [tree.ray_cast(o, Vector(a[i] * d[0] + b[i] * d[1] + N[i] * d[2]), reach)] if h[0] is not None) / rays
        sky[i] = seen[key]
    rec = np.hstack([P, N, C[:, None], sky[:, None]]); rec = np.round(rec, 3); u, back = np.unique(rec, axis=0, return_inverse=True); back = back.ravel(); lo, hi = P.min(0) - .001, P.max(0) + .001; m = len(u); body = np.zeros((m, 12), np.uint8)
    body[:, :6] = np.round((u[:, :3] - lo) / (hi - lo) * 65535).astype("<u2").view(np.uint8).reshape(m, 6); body[:, 6:9] = np.round(u[:, 3:6] * 127).astype("i1").view(np.uint8); body[:, 9] = u[:, 6]; body[:, 10] = np.round(np.clip(u[:, 7], 0, 1) * 255); wide = m > 65535
    return {"n": m, "t": len(F), "wide": wide, "lo": [round(float(x), 4) for x in lo], "hi": [round(float(x), 4) for x in hi]}, body.tobytes() + back[F].astype("<u4" if wide else "<u2").tobytes()

def main():
    """Shares the things out among four Blenders and joins what they bring back. Names after `--` build only those and keep the rest."""
    import bpy, subprocess, tempfile
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; out = ROOT / "public/media/nusantara/things.bin"
    if args[:1] == ["part"]:
        for name in args[2:]: head, body = pack(THINGS[name]()); (Path(args[1]) / name).write_bytes(json.dumps(head).encode() + b"\n" + body + b"\0" * (-len(body) % 4))
        return
    names, old = args or list(THINGS), {}
    if args: raw = gzip.decompress(out.read_bytes()); k = raw.index(b"\n"); h = json.loads(raw[:k])["things"]; size = lambda p: (n := p["n"] * 12 + p["t"] * (12 if p["wide"] else 6)) + -n % 4; old = {n: (p, raw[k + 1 + p["at"]:k + 1 + p["at"] + size(p)]) for n, p in h.items()}
    rest = [n for n in names if n != "house"]; sets = ([["house"]] if "house" in names else []) + [s for i in range(3) if (s := rest[i::3])]
    with tempfile.TemporaryDirectory() as d:
        runs = [subprocess.Popen([bpy.app.binary_path, "--background", "--python", __file__, "--", "part", d, *s], stdout=subprocess.DEVNULL) for s in sets]
        if any([r.wait() for r in runs]): raise SystemExit("a part failed")
        for n in names: raw = (Path(d) / n).read_bytes(); k = raw.index(b"\n"); old[n] = (json.loads(raw[:k]), raw[k + 1:])
    head, body, at = {}, [], 0
    for n in THINGS: h, b = old[n]; head[n] = {**h, "at": at}; at += len(b); body.append(b); print(f"{n:9} {h['n']:6} corners {h['t']:6} triangles")
    line = json.dumps({"tones": TONES, "things": head}, separators=(",", ":")) + "\n"; z = gzip.compress(line.encode() + b"".join(body), 9, mtime=0); out.write_bytes(z); print("total", len(z), "bytes")
if __name__ == "__main__": main()
