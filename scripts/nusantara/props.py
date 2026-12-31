"""The things that stand for the projects, and the rectorate of ITS. Every one says something true about its project:
the city has 235 crossings, the weave is a honeycomb with its two kinds of atoms, the glass ball bends the stars behind it."""
import math, sys
from pathlib import Path
import numpy as np
import things as Q
V, unit = Q.V, Q.unit
MEDIA = Path(__file__).resolve().parents[2] / "public/media"

def torus(t, c, R, r, tone, n=120, m=14, up="y"):
    c = np.asarray(c, float); t.sheet(lambda u, v: c + (lambda a, b: V((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a)) if up == "y" else V((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))(-u * 2 * math.pi if up == "y" else u * 2 * math.pi, v * 2 * math.pi), n, m, tone)
def disc(t, x, y, z, R, h, tone, n=48): t.tube([(x, y, z), (x, y + h, z)], R, tone, n)
def panel(t, x, y, z, w, h, tone, d=.0): t.box(x, y, z, w, h, max(d, .01), tone, "f")
def strip(t, pts, wide, side, tone, thick=.02):
    """A bamboo strip along points; `side` points across it."""
    p = np.asarray(pts, float); s = np.asarray(side, float) * wide / 2; n = len(p); up = np.cross(np.gradient(p, axis=0), side); up /= np.linalg.norm(up, axis=1, keepdims=True); up *= np.sign(up[:, 1:2] + 1e-9); t.part += 1; k = len(t.p)
    for i in range(n):
        for q, m in ((p[i] - s, up[i]), (p[i] + s, up[i]), (p[i] - s - up[i] * thick, -np.asarray(side)), (p[i] + s - up[i] * thick, np.asarray(side))): t.p.append(q); t.n.append(m); t.c.append(Q.T[tone]); t.k.append(t.part); t.g.append((q[0] * side[2] - q[2] * side[0] + t.part * 3.1, q @ np.asarray(side), 0))
    turned = np.cross(side, p[min(1, n - 1)] - p[0])[1] < 0
    for i in range(n - 1):
        a, b = k + i * 4, k + i * 4 + 4; f = [(a, a + 1, b + 1), (a, b + 1, b), (a + 2, a, b), (a + 2, b, b + 2), (a + 1, a + 3, b + 3), (a + 1, b + 3, b + 1)]; t.f += [q[::-1] for q in f] if turned else f
def bead(t, x, y, z, r, tone, m=40):
    """A ball without a seam: its light is worked out from its middle."""
    u, v = np.meshgrid(np.linspace(0, 2 * math.pi, m + 1), np.linspace(.002, math.pi - .002, m // 2)); N = np.stack([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)], -1); h, w = u.shape; k = len(t.p); t.part += 1; n = N.reshape(-1, 3); t.p += list(n * r + (x, y, z)); t.n += list(n); t.c += [Q.T[tone]] * len(n); t.k += [t.part] * len(n); t.g += [tuple(q * r + t.part) for q in n]
    for i in range(h - 1):
        for j in range(w - 1): e = k + i * w + j; t.f += [(e, e + 1, e + w + 1), (e, e + w + 1, e + w)]

def crossings(R=2.42, want=235):
    """A street grid laid so that exactly `want` crossings fall inside the circle."""
    for s in np.linspace(.270, .300, 61):
        for ox in (0, .25, .5):
            for oz in (0, .3, .5):
                i = np.arange(-14, 15); X, Z = np.meshgrid((i + ox) * s, (i + oz) * s); ok = X ** 2 + Z ** 2 < R * R
                if ok.sum() == want: return s, np.stack([X[ok], Z[ok]], 1), (ox, oz)
    raise SystemExit("no such grid")
def kota():
    """UrbanPulse: a city on a winnowing tray. One brass pin on each of its 235 crossings, small cameras on some, and a red thread for the way that was found."""
    r = np.random.default_rng(4); t = Q.Thing(); R = 2.95; n = 40; w = 2 * R / n
    for i in range(n):
        x = -R + (i + .5) * w; L = math.sqrt(max(0, R * R - x * x)); k = np.arange(n + 1); z = -R + k * w; z = z[(z > -L) & (z < L)]
        if len(z) < 2: continue
        lift = np.array([.022 * (1 if (i + int(round((q + R) / w))) % 2 else -1) for q in z]); strip(t, [(x, .10 + h, q) for q, h in zip(z, lift)], w * .93, (1, 0, 0), "anyam", .012); strip(t, [(q, .10 - h, x) for q, h in zip(z, lift)], w * .93, (0, 0, 1), "anyam2", .012)
    torus(t, (0, .17, 0), R + .02, .10, "bamboo", 160); torus(t, (0, .27, 0), R - .03, .055, "anyam2", 160); [t.tube([(math.cos(a) * (R + .15), .05, math.sin(a) * (R + .15)), (math.cos(a) * (R + .02), .30, math.sin(a) * (R + .02)), (math.cos(a) * (R - .10), .20, math.sin(a) * (R - .10))], .020, "rotan", 6) for a in np.linspace(0, 2 * math.pi, 44, endpoint=False)]
    y = .155; disc(t, 0, .135, 0, 2.56, .02, "aspal", 120); s, pins, _ = crossings(); road = .062
    have = {(round(a, 4), round(b, 4)) for a, b in pins}
    for x, z in pins:
        cx, cz = x + s / 2, z + s / 2
        if cx * cx + cz * cz > 2.42 ** 2: continue
        b = s - road; kind = r.random(); near = math.exp(-((cx + .5) ** 2 + (cz - .3) ** 2) / .9); t.box(cx, y, cz, b, .016, b, "trotoar", "fblrt"); top = y + .016
        if kind < .16: # a small park
            t.box(cx, top, cz, b * .9, .008, b * .9, "rumput", "fblrt"); [t.ball(cx + r.uniform(-.07, .07), top + .055, cz + r.uniform(-.07, .07), r.uniform(.026, .044), ("leaf", "leafDark", "frond")[k % 3], 9) for k in range(5)]
        elif kind < .58 - near * .3: # houses under red roofs
            for a, c in ((-.052, -.052), (.052, -.052), (-.052, .052), (.052, .052)):
                h = r.uniform(.045, .075); q = .040; t.box(cx + a, top, cz + c, 2 * q * .92, h, 2 * q * .92, ("putihkapur", "cream", "gading")[r.integers(3)], "fblr"); p = [V(cx + a - q, top + h, cz + c + q), V(cx + a + q, top + h, cz + c + q), V(cx + a + q, top + h, cz + c - q), V(cx + a - q, top + h, cz + c - q)]; e = V(cx + a, top + h + .042, cz + c); t.part += 1; [t.face([p[k], p[(k + 1) % 4], e], "genteng") for k in range(4)]
        else: # blocks of flats and offices, taller towards the middle
            for _ in range(1 if kind > .8 else 2):
                bw, bd = r.uniform(.07, .17), r.uniform(.07, .17); h = r.uniform(.10, .26) + near * r.uniform(.15, .62); a, c = r.uniform(-1, 1) * (b - bw) / 2, r.uniform(-1, 1) * (b - bd) / 2; tone = ("jati", "maple", "putihkapur", "birupudar", "maple")[r.integers(5)]; t.box(cx + a, top, cz + c, bw, h, bd, tone, "fblrt")
                for q in np.arange(.035, h - .015, .034): t.box(cx + a, top + q, cz + c, bw + .004, .010, bd + .004, "kaca", "fblr")
                t.box(cx + a, top + h, cz + c, bw * .4, .018, bd * .4, "trotoar", "fblrt")
    for k, (x, z) in enumerate(pins):
        t.tube([(x, y, z), (x, y + .055, z)], .0045, "emas", 6, False); t.ball(x, y + .062, z, .0125, "emas", 8)
        if k % 13 == 5: t.tube([(x + .02, y, z + .02), (x + .02, y + .19, z + .02), (x + .055, y + .20, z + .02)], .0055, "besi", 6); t.box(x + .075, y + .182, z + .02, .058, .028, .028, "besi"); t.box(x + .106, y + .186, z + .02, .006, .020, .020, "merah", "fblrtu")
    way = [(-6, -2), (-6, 1), (-3, 1), (-3, 3), (1, 3), (1, 0), (4, 0), (4, -4), (6, -4)]; _, _, (ox, oz) = crossings(); P = [V((a + ox) * s, y + .070, (b + oz) * s) for a, b in way]; t.tube(P, .011, "benang", 8)
    for p, tone in ((P[0], "benang"), (P[-1], "benang")): t.tube([p, p + V(0, .26, 0)], .008, "besi", 8); t.ball(p[0], p[1] + .30, p[2], .055, tone, 16)
    for _ in range(46): # cars
        x, z = pins[r.integers(len(pins))]; d = r.uniform(.06, s - .06); a, c = ((d, .014), (.014, d))[r.integers(2)]; t.box(x + a, y, z + c, .034 if a > .02 else .018, .014, .018 if a > .02 else .034, ("merah", "putihkapur", "biru", "emas")[r.integers(4)], "fblrt")
    return t

def rak():
    """A teak cabinet with a carved head: six compartments, five projects, and one that is empty for him."""
    t = Q.Thing(); w, h, d, W = 2.35, 2.30, 1.35, 3 * 2.35 + .5; t.box(0, 0, 0, W + .30, .24, d + .22, "jatitua"); t.box(0, .24, 0, W + .12, .10, d + .10, "emas")
    for i in range(4): x = -W / 2 + .06 + i * (W - .12) / 3; t.box(x, .34, 0, .14, 2 * h + .22, d, "jatitua"); t.box(x, .34, d / 2 + .02, .05, 2 * h + .22, .03, "emas", "f")
    for j in range(3): t.box(0, .34 + j * (h + .10), 0, W, .12, d, "jatitua"); t.box(0, .375 + j * (h + .10), d / 2 + .02, W, .035, .03, "emas", "f")
    t.box(0, .34, -d / 2, W, 2 * h + .2, .05, "maple", "f"); y = .34 + 2 * h + .32
    for out, a, tone in ((.05, .12, "jatitua"), (.13, .08, "emas"), (.20, .13, "jatitua")): t.box(0, y, 0, W + 2 * out, a, d + 2 * out, tone); y += a
    c = [(-1.75, 0), (1.75, 0), (1.62, .16), (1.25, .22), (1.05, .46), (.62, .52), (.40, .80), (0, .98), (-.40, .80), (-.62, .52), (-1.05, .46), (-1.25, .22), (-1.62, .16)]; t.cut([c], (0, y, d / 2 - .02), V(1, 0, 0), V(0, 1, 0), .12, "jatitua"); t.cut([[(a * .80, b * .78 + .05) for a, b in c]], (0, y, d / 2 + .09), V(1, 0, 0), V(0, 1, 0), .035, "emas"); t.cut([[(a * .72, b * .70 + .07) for a, b in c]], (0, y, d / 2 + .11), V(1, 0, 0), V(0, 1, 0), .03, "jati")
    for i in range(9): a = math.pi * (i + .5) / 9; f = lambda r_, s_: (r_ * math.cos(a) - s_ * math.sin(a), .16 + r_ * math.sin(a) + s_ * math.cos(a)); t.cut([[f(.10, 0), f(.22, -.055), f(.36, -.045), f(.50, 0), f(.36, .045), f(.22, .055)]], (0, y, d / 2 + .13), V(1, 0, 0), V(0, 1, 0), .035, "emas")
    for i in range(3):
        for j in range(2):
            x, y0 = -W / 2 + .06 + (i + .5) * (W - .12) / 3, .34 + (j + 1) * (h + .10)
            for s in (-1, 1): t.cut([[(s * (w / 2 - .06), 0), (s * (w / 2 - .06), -.46), (s * (w / 2 - .16), -.34), (s * (w / 2 - .22), -.20), (s * (w / 2 - .42), -.13), (s * (w / 2 - .62), 0)][::s]], (x, y0, d / 2 - .06), V(1, 0, 0), V(0, 1, 0), .05, "jati")
    return t
def surat():
    """Disclosure: a sealed letter and the key that opens the door for it."""
    t = Q.Thing(); w, h = 1.22, .82; lean = lambda x, y, z: V(x, .06 + y * .94, -y * .34 + z); f = lambda P, tone, n=None: (setattr(t, "part", t.part + 1), t.face([lean(*p) for p in P], tone, n))
    f([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)], "kertas"); f([(-w / 2, 0, .012), (0, h * .50, .02), (-w / 2, h, .012)], "kertas"); f([(w / 2, h, .012), (0, h * .50, .02), (w / 2, 0, .012)], "kertas"); f([(-w / 2, 0, .02), (w / 2, 0, .02), (0, h * .56, .03)], "kertas"); f([(w / 2, h, .03), (-w / 2, h, .03), (0, h * .40, .045)], "kertas")
    c = lean(0, h * .42, .05); t.sheet(lambda u, v: c + V(math.cos(-u * 6.2832), .94 * math.sin(-u * 6.2832), -.34 * math.sin(-u * 6.2832)) * (.135 + .012 * math.sin(u * 31)) * v + V(0, .10, .30) * (.10 * (1 - v ** 6)), 60, 8, "lilin", flip=True); torus(t, c + V(0, .012, .036), .078, .010, "lilin", 40, 8, "z")
    k = V(.92, .16, .26); torus(t, k + V(0, .15, 0), .15, .034, "emas", 60, 12, "z"); t.tube([k + V(0, .0, 0), k + V(0, .0, 0) + V(.02, .0, 0)], .01, "emas", 6); t.tube([k + V(0, .29, 0), k + V(0, .98, -.08)], .035, "emas", 16); [t.box(k[0] + .10, k[1] + y, k[2] - .07, .17, .075, .045, "emas") for y in (.78, .92)]; torus(t, k + V(0, .36, -.004), .045, .018, "emas", 30, 8); return t
def sangkar():
    """The closed lab: a machine in a bird cage. What is tried in it does not get out."""
    t = Q.Thing(); R, H = .56, .92; disc(t, 0, 0, 0, R + .05, .07, "jati"); torus(t, (0, .09, 0), R + .02, .030, "emas")
    for i in range(30): a = i / 30 * 6.2832; t.tube([(R * math.cos(a), .07, R * math.sin(a)), (R * math.cos(a), H, R * math.sin(a))] + [(R * math.cos(a) * math.cos(b), H + .46 * math.sin(b), R * math.sin(a) * math.cos(b)) for b in np.linspace(.15, 1.5, 8)], .0095, "bamboo", 7)
    for y in (.36, .66, H): torus(t, (0, y, 0), R, .015, "bamboo", 90, 8)
    t.ball(0, H + .49, 0, .055, "emas", 16); torus(t, (0, H + .62, 0), .07, .014, "emas", 30, 8, "z"); t.box(0, .07, 0, .50, .05, .34, "besi"); t.box(0, .12, -.02, .12, .10, .06, "besi"); t.box(0, .22, -.04, .60, .42, .05, "besi"); panel(t, 0, .245, -.010, .54, .37, "layar", .008); [t.box(-.20 + .02 * (k % 2), .56 - k * .048, .0005, .0, .0, .0, "hijauterang") for k in ()]
    for k, L in enumerate((.18, .30, .12, .26, .36, .20)): t.box(-.24 + L / 2, .555 - k * .050, -.002, L, .016, .004, "hijauterang", "f")
    return t
def bola():
    """Weak lensing as it can be held in the hand: a ball of glass before a board of galaxies, which it bends out of place."""
    r = np.random.default_rng(9); t = Q.Thing(); t.box(0, .0, -.42, 1.75, 1.55, .05, "malam"); 
    for s in (-1, 1): t.box(s * .89, 0, -.41, .07, 1.62, .09, "emas")
    t.box(0, 1.55, -.41, 1.85, .07, .09, "emas"); t.box(0, 0, -.41, 1.85, .06, .09, "emas")
    for i in range(150):
        x, y = r.uniform(-.82, .82), r.uniform(.10, 1.50); k = r.random(); s = r.uniform(.006, .014) if k < .7 else r.uniform(.020, .046); a = r.uniform(0, 3.14); e = r.uniform(.35, 1); t.cut([[(x + s * (math.cos(q) * math.cos(a) - e * math.sin(q) * math.sin(a)), y + s * (math.cos(q) * math.sin(a) + e * math.sin(q) * math.cos(a))) for q in np.linspace(0, 6.2832, 14, endpoint=False)]], (0, 0, -.388), V(1, 0, 0), V(0, 1, 0), 0, ("putihkapur", "emas", "birupudar")[i % 3])
    bead(t, 0, .80, .16, .44, "bening", 120); torus(t, (0, .385, .16), .19, .045, "emas", 60); disc(t, 0, 0, .16, .32, .07, "jatitua"); t.tube([(0, .07, .16), (0, .18, .16), (0, .28, .16), (0, .37, .16)], lambda v: .10 + .07 * abs(math.cos(v * 4.4)), "jatitua", 30); return t
def layar():
    """The desktop: a small screen in a carved frame."""
    t = Q.Thing(); w, h = 1.60, .90; y = .34; t.box(0, y, -.05, w + .22, h + .22, .08, "jatitua"); panel(t, 0, y + .11, .0, w, h, "gambar:desktop", .012)
    for s in (-1, 1): t.box(s * (w / 2 + .055), y + .06, .005, .05, h + .10, .03, "emas"); t.box(0, y + .055 + (h + .06) * (s > 0), .005, w + .16, .05, .03, "emas")
    t.box(0, .06, -.08, .16, .34, .10, "jatitua"); t.box(0, 0, -.02, .74, .07, .40, "jatitua"); t.box(0, .0, .42, .92, .05, .27, "besi"); [t.box(-.405 + i * .0675, .05, .325 + j * .062, .056, .016, .050, "gading") for i in range(13) for j in range(4)]; return t
def tabung():
    """The biosensor: three samples in a bamboo rack and the printed strip that reads them."""
    t = Q.Thing(); [t.box(0, y, 0, 1.30, .06, .36, "jati") for y in (0, .52)]; [t.box(s * .60, .06, 0, .06, .50, .30, "jati") for s in (-1, 1)]
    for i, (x, tone) in enumerate(((-.36, "madu"), (0, "jernih"), (.36, "madu2"))): t.tube([(x, y, 0) for y in (.09, .11, .16, .5, .8, 1.02)], lambda v: .105 * min(1, .35 + v * 9), "kacatipis", 36, False); t.tube([(x, y, 0) for y in (.10, .13, .3, .46 + i * .08)], lambda v: .092 * min(1, .35 + v * 9), tone, 32); torus(t, (x, 1.02, 0), .105, .012, "kacatipis", 40, 8); t.tube([(x, .98, 0), (x, 1.13, 0)], lambda v: .092 + .014 * v, "gabus", 28)
    a = V(.50, .02, .55); q = lambda x, z: a + V(x, .012, 0) * 1 + V(0, 0, z); t.box(.12, .0, .50, 1.05, .02, .24, "kertas"); [t.box(-.05 + .10, .02, .50 + z, .62, .006, .026, tone) for z, tone in ((-.06, "besi"), (0, "emas"), (.06, "besi"))]; t.tube([(-.30, .020, .50), (-.30, .028, .50)], .082, "emas", 36); torus(t, (-.30, .026, .50), .105, .012, "besi", 50, 8); return t

A = 1.62
def anyaman():
    """2H and 1T MoS₂ as a mat: strips in three directions leave a honeycomb of triangles; in every second one lies a metal atom, in the others sulfur. Red at the sides, bare in the channel."""
    t = Q.Thing(); wide = .34; dirs = [(math.cos(a), math.sin(a)) for a in (0, math.pi / 3, 2 * math.pi / 3)]; h = A * math.sqrt(3) / 2; X, Z0, Z1 = 9.6, -15.5, 6.5
    for d, (c, s) in enumerate(dirs):
        nx, nz = -s, c
        for k in range(-22, 23):
            o = (k + .5) * h; ts = np.arange(-24, 24.01, A / 12); P = [(q * c + o * nx, q * s + o * nz) for q in ts]; run = [(q, x, z) for q, (x, z) in zip(ts, P) if -X < x < X and Z0 < z < Z1]
            if len(run) < 4: continue
            lift = lambda q: .045 * math.sin(math.pi * 2 * q / A + d * 2.0944 * 2 + k * math.pi)
            seg = []; last = None
            for q, x, z in run:
                tone = "anyammerah" if abs(x) > 4.4 else "anyam" if d != 1 else "anyam2"
                if last not in (None, tone): seg.append((q, x, z)); strip(t, [(x_, .10 + lift(q_), z_) for q_, x_, z_ in seg], wide, (nx, 0, nz), last, .02); seg = []
                seg.append((q, x, z)); last = tone
            if len(seg) > 1: strip(t, [(x_, .10 + lift(q_), z_) for q_, x_, z_ in seg], wide, (nx, 0, nz), last, .02)
    return t
def atoms():
    t = Q.Thing(); h = A * math.sqrt(3) / 2
    for i in range(-14, 15):
        for j in range(-14, 15):
            cx, cz = i * A + (j % 2) * A / 2, j * h
            for dz, tone, r in ((-h * 2 / 3 + h * .0, "molibden", .30), (h * 2 / 3 - h * .0, "belerang", .235)):
                x, z = cx, cz + dz
                if abs(x) < 9.3 and -15.2 < z < 6.2 and not (abs(x) < 1.0 and -1.2 < z < 1.0): bead(t, x, .13 + r * .82, z, r, tone, 40)
    return t

def siter():
    """The nanowire between two superconductors, as an instrument: only the waves that fit between the two bridges can stay."""
    t = Q.Thing(); L, H = 7.4, .62; out = lambda x: .98 - .16 * (x / L * 2 + 1) * .5; top = .30 + H
    side = [(-L / 2, out(-L / 2)), (L / 2, out(L / 2)), (L / 2, -out(L / 2)), (-L / 2, -out(-L / 2))]
    t.part += 1; t.grain = (0, 2, 1); t.face([(x, top, z) for x, z in side][::1], "jati", V(0, 1, 0)); 
    for (x0, z0), (x1, z1) in zip(side, side[1:] + side[:1]): t.part += 1; t.face([(x0, .30, z0), (x1, .30, z1), (x1, top, z1), (x0, top, z0)], "jatitua", unit(V(-(z1 - z0), 0, x1 - x0) * -1)); t.face([(x1, .30, z1), (x0, .30, z0), (x0, top, z0), (x1, top, z1)], "jatitua", unit(V(-(z1 - z0), 0, x1 - x0)))
    for s in (-1, 1): t.tube([(-L / 2 - .03, top + .01, s * out(-L / 2)), (L / 2 + .03, top + .01, s * out(L / 2))], .045, "emas", 12); t.box(s * (L / 2 + .06), .24, 0, .16, H + .20, 2 * out(s * L / 2) + .16, "jatitua"); [t.ball(s * L * .40, .16, z, .16, "jatitua", 16) for z in (-.6, .6)]
    torus(t, (-.2, top + .012, 0), .47, .035, "emas", 90, 10); [t.cut([[(-.2 + (.08 + .32 * q) * math.cos(a + s * .16 * (1 - q)), -(.08 + .32 * q) * math.sin(a + s * .16 * (1 - q))) for q, s in ((0, 1), (.5, 1), (1, 0), (.5, -1), (0, -1))]], (0, top + .012, 0), V(1, 0, 0), V(0, 0, -1), .014, "jatitua") for a in np.linspace(0, 6.2832, 8, endpoint=False)]
    for s in (-1, 1): t.box(s * 2.75, top, 0, .42, .30, 1.62, "timah"); t.box(s * 2.75, top + .30, 0, .16, .06, 1.62, "emas")
    for z in (-.62, -.46, -.30, .30, .46, .62): t.tube([(-L / 2 + .1, top + .05, z), (-2.75, top + .37, z), (2.75, top + .37, z), (L / 2 - .1, top + .05, z * .8)], .0085, "kawat", 6); t.tube([(L / 2 - .1, top - .02, z * .8), (L / 2 - .1, top + .20, z * .8)], .032, "emas", 10); t.tube([(-L / 2 + .1, top - .02, z), (-L / 2 + .1, top + .10, z)], .020, "emas", 10)
    return t

def bulu(t, at, way, up, L, r):
    """A duck's feather: a quill that bends towards `up`, and a slender vane that stands open in a place or two."""
    way, up = unit(way), np.asarray(up, float); up = unit(up - way * (up @ way)); side = np.cross(way, up); f = lambda v: at + way * L * v + up * L * .16 * v ** 2.2; t.tube([f(v) for v in np.linspace(0, 1, 30)], lambda v: .013 * (1 - .85 * v), "gading", 8, False)
    half = lambda v: .105 * L * (math.sin(math.pi * min(1, v * .86 + .10)) ** .75); gaps = [(r.choice((-1, 1)), r.uniform(.25, .85)) for _ in range(3)]
    for q in (-1, 1): t.sheet(lambda u, v, q=q: (lambda w: f(min(1, w + .085 * u * (1 - .5 * w))) + side * q * u * half(v) * (1 - .55 * sum(math.exp(-((v - g) / .014) ** 2) for s, g in gaps if s == q) * u) + up * (.030 * L * u * u * (.6 + .4 * math.sin(v * 5)) + .0022 * math.sin(v * 330) * u))(.18 + .80 * v), 9, 170, "bulu", flip=q > 0)
def kotak():
    """The medal of PIMNAS 37 in a carved box, and what the membrane was made of: feathers of ducks."""
    r = np.random.default_rng(3); t = Q.Thing(); w, d, h = 3.5, 2.3, .82
    for x, z, a, b in ((0, d / 2, w, .12), (0, -d / 2, w, .12)): t.box(x, .10, z, a, h, b, "jatitua")
    for s in (-1, 1): t.box(s * (w / 2 - .06), .10, 0, .12, h, d - .1, "jatitua")
    t.box(0, 0, 0, w + .22, .12, d + .22, "jatitua"); t.sheet(lambda u, v: V(-w / 2 + .1 + (w - .2) * u, .46 + 1.02 * v + .05 * math.sin(math.pi * u) * math.sin(math.pi * v), d / 2 - .14 - (d - .30) * v), 20, 12, "beludru"); [t.box(0, .10 + y, d / 2 + .065, w - .16, .035, .02, "emas") for y in (.09, h - .11)]
    for i in range(7): x = -w / 2 + .42 + i * (w - .84) / 6; [t.cut([[(x + k * .17 * math.cos(a), .10 + h / 2 + k * .22 * math.sin(a)) for a in np.linspace(0, 6.2832, 4, endpoint=False)]], (0, 0, d / 2 + .055 + .012 * (1 - k)), V(1, 0, 0), V(0, 1, 0), .03, tone) for k, tone in ((1, "emas"), (.66, "jatitua"), (.34, "emas"))]
    # the lid leans back; its inside holds the picture of the team
    a = math.radians(14); up, back = V(0, math.cos(a), -math.sin(a)), V(0, math.sin(a), math.cos(a)); o = V(0, .10 + h, -d / 2 - .02); H = 2.30; at = lambda x, y, z: o + V(1, 0, 0) * x + up * y + back * z
    def slab(x0, x1, y0, y1, z0, z1, tone): t.part += 1; P = lambda x, y, z: at(x, y, z); [t.face([P(*q) for q in f], tone) for f in (((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)))]
    slab(-w / 2, w / 2, 0, H, -.10, 0, "jatitua"); [slab(s * (w / 2 - .07) - .07, s * (w / 2 - .07) + .07, 0, H, 0, .12, "jatitua") for s in (-1, 1)]; slab(-w / 2, w / 2, H - .14, H, 0, .12, "jatitua"); slab(-w / 2, w / 2, 0, .14, 0, .12, "jatitua"); slab(-w / 2 + .14, w / 2 - .14, .14, H - .14, 0, .012, "beludru"); slab(-1.45, 1.45, .20, .20 + 2.9 * .625, .012, .05, "emas")
    pw = 1.40; t.part += 1; q = [at(-pw, .235, .056), at(pw, .235, .056), at(pw, .235 + 2 * pw * .608, .056), at(-pw, .235 + 2 * pw * .608, .056)]; t.face(q, "gambar:pimnas")
    # the medal on its ribbon, on the slope of the cushion
    s_ = math.atan2(1.02, d - .30); ax, ay, an = V(1, 0, 0), V(0, math.sin(s_), -math.cos(s_)), V(0, math.cos(s_), math.sin(s_)); m0 = V(0, .46 + 1.02 * .40, d / 2 - .14 - (d - .30) * .40) + an * .05; put = lambda x, y, z: m0 + ax * x + ay * y + an * z; start = len(t.p)
    def ring_(R, r, z, tone): a_, b_ = np.linspace(0, 2 * math.pi, 141), np.linspace(0, 2 * math.pi, 15); t.sheet(lambda u, v: put((R + r * math.cos(v * 6.28319)) * math.cos(u * 6.28319), (R + r * math.cos(v * 6.28319)) * math.sin(u * 6.28319), z + r * math.sin(v * 6.28319)), 140, 14, tone)
    t.part += 1; t.cut([[(.62 * math.cos(q), .62 * math.sin(q)) for q in np.linspace(0, 6.28319, 100, endpoint=False)]], m0, ax, ay, .08, "perak"); ring_(.585, .045, .085, "perak"); ring_(.43, .014, .085, "perak")
    for i in range(24): q = i / 24 * 6.28319; c = put(.508 * math.cos(q), .508 * math.sin(q), .085); bead(t, *c, .024, "perak", 14)
    for s, tone in ((-1, "pitamerah"), (1, "pitaputih")): t.sheet(lambda u, v, s=s: put(s * (.06 + .58 * v) + (u - .5) * .26, .60 + .72 * v, .03 + .05 * math.sin(v * 5.5)), 6, 30, tone)
    # feathers: some stand in the corner of the box, a few have fallen
    for x, z, dx, dz, L in ((1.30, -.62, .34, .10, 1.75), (1.12, -.66, .12, .02, 2.0), (1.42, -.50, .60, .22, 1.45), (-1.34, -.60, -.36, .08, 1.6), (-1.22, -.64, -.12, .0, 1.35)): bulu(t, V(x, .85, z), unit(V(dx, 1, dz)), V(-math.copysign(1, dx), .2, .3), L, r)
    for x, z, a_, L in ((-2.75, 1.35, .30, 1.35), (2.45, 1.75, 2.75, 1.25), (2.95, .65, 2.3, 1.1)): bulu(t, V(x, .03, z), unit(V(math.cos(a_), .10, math.sin(a_))), V(0, 1, 0), L, r)
    return t

def kamboja(seed=1, high=2.9):
    """Frangipani, as they stand along the pool of the rectorate."""
    r = np.random.default_rng(seed); t = Q.Thing(); tips = []
    def grow(p, d, L, w, depth):
        q = p + d * L; m = (p + q) / 2 + V(*r.uniform(-.05, .05, 3)) * L; t.tube([p, m, q], lambda v: w * (1 - .28 * v), "batang", 9, False)
        if depth == 0: tips.append((q, d)); return
        for k in range(3 if depth > 1 else 2): a = k * 2.2 + r.uniform(0, 2); s = unit(d * .75 + V(math.cos(a), .28, math.sin(a)) * .85); grow(q, s, L * r.uniform(.62, .8), w * .70, depth - 1)
    grow(V(0, 0, 0), unit(V(.06, 1, .03)), high * .34, .11, 3)
    for p, d in tips:
        for k in range(17):
            a = k * 2.4 + r.uniform(-.3, .3); o = unit(V(math.cos(a), r.uniform(.05, .7), math.sin(a)) + d * .4); L = r.uniform(.30, .46); side = unit(np.cross(o, V(0, 1, 0))); t.sheet(lambda u, v: p + o * L * v + side * (2 * u - 1) * .070 * math.sin(math.pi * min(1, v * .92 + .06)) ** .8 - V(0, .20 * L * v * v, 0) + V(0, .02 * abs(2 * u - 1), 0), 4, 8, ("leaf", "frond", "leafLight")[k % 3])
        if r.random() < .75:
            for k in range(6):
                c = p + d * .10 + V(*r.uniform(-.13, .13, 3)); 
                for j in range(5): a = j * 1.2566 + k; o = V(math.cos(a), .45, math.sin(a)); side = V(-math.sin(a), 0, math.cos(a)); t.sheet(lambda u, v: c + o * .095 * v + side * (2 * u - 1) * .036 * math.sin(math.pi * min(1, v * .85 + .12)), 2, 4, "kembang" if j % 5 else "kembang")
    return t
def rektorat():
    """The rectorate of ITS from the front: white, three storeys, the emblem over the porch, a hipped roof of two steps in orange tiles."""
    t = Q.Thing(); w, d = 15.2, 6.0; K, D = "putihkapur", d / 2
    t.box(0, 0, 0, w + 1.6, .16, d + 1.8, "trotoar"); t.box(0, .16, -.6, w - .5, 6.35, d - 1.3, K, "blrf")
    # ground floor behind columns, a wide slab that carries the name, the second floor with its band of windows, the closed white third
    for x in np.linspace(-w / 2 + .3, w / 2 - .3, 9):
        if abs(x) > 2.2: t.box(x, .16, D - .10, .26, 1.95, .26, K)
    t.box(0, 2.10, .35, w + .1, .50, d - .2, K); t.box(0, 2.10, D + .30, 5.4, .50, 1.15, K); t.box(0, 4.05, .30, w + .1, .20, d - .2, K); t.box(0, 4.25, .20, w, 2.35, d - .2, K); t.box(0, 6.60, .20, w + .35, .22, d + .15, K)
    for s in (-1, 1): t.box(s * 2.32, .16, D + .42, .40, 6.44, .50, K); t.box(s * (w / 2 - .14), .16, D - .02, .34, 6.44, .46, K)
    t.box(0, 4.35, D + .28, 4.25, 2.25, .16, K)
    glass = lambda x, y, W, H, z: (t.box(x, y, z, W, H, .03, "kacagelap", "f"), [t.box(x - W / 2 + (i + .5) * W / max(1, round(W / .55)) + W / max(1, round(W / .55)) / 2, y, z + .025, .045, H, .03, "alumunium", "f") for i in range(max(1, round(W / .55)) - 1)], t.box(x, y + H * .62, z + .025, W, .04, .03, "alumunium", "f"))
    for s in (-1, 1): glass(s * 4.98, 2.72, 4.55, 1.12, D - .18); glass(s * 4.98, .30, 4.55, 1.62, D - .60); [glass(s * x, 4.85, .62, 1.20, D + .13) for x in (3.05, 3.95)]
    glass(0, 2.72, 3.9, 1.20, D - .55); glass(0, .30, 3.9, 1.65, D - .60)
    panel(t, 0, 4.62, D + .375, 1.72, 1.72, "gambar:its", .01)
    # the roof: eaves of tiles in two steps
    for (y0, a0, b0, y1, a1, b1) in ((6.82, 5.2, 2.75, 7.55, 3.35, 1.55), (7.75, 3.75, 1.95, 9.05, .30, .12)):
        n = round(math.hypot(y1 - y0, b0 - b1) / .15)
        for j in range(n):
            u, v = j / n, (j + 1) / n; A0, B0, Y0, A1, B1, Y1 = a0 + (a1 - a0) * u, b0 + (b1 - b0) * u, y0 + (y1 - y0) * u, a0 + (a1 - a0) * v, b0 + (b1 - b0) * v, y0 + (y1 - y0) * v; lift = .035; P, R_ = [V(-A0, Y0 + lift, B0), V(A0, Y0 + lift, B0), V(A0, Y0 + lift, -B0), V(-A0, Y0 + lift, -B0)], [V(-A1, Y1, B1), V(A1, Y1, B1), V(A1, Y1, -B1), V(-A1, Y1, -B1)]
            for i in range(4): k = (i + 1) % 4; m = max(1, round(np.linalg.norm(P[k] - P[i]) / .22)); [(setattr(t, "part", t.part + 1), t.face([P[i] + (P[k] - P[i]) * c / m, P[i] + (P[k] - P[i]) * (c + 1) / m, R_[i] + (R_[k] - R_[i]) * (c + 1) / m, R_[i] + (R_[k] - R_[i]) * c / m], "genteng2")) for c in range(m)]
        for i in range(4): s, q = (-1, 1, 1, -1)[i], (1, 1, -1, -1)[i]; t.tube([(s * a0, y0 + .06, q * b0), (s * a1, y1 + .05, q * b1)], .065, "genteng2", 10)
    t.box(0, 7.52, 0, 6.7, .26, 3.1, K); t.tube([(0, 9.0, 0), (0, 9.7, 0)], .035, "besi", 8)
    # the flag
    t.box(0, .16, D + 2.0, .8, .28, .8, K); t.tube([(0, .4, D + 2.0), (0, 8.1, D + 2.0)], .038, "alumunium", 12); 
    for k, tone in enumerate(("merah", "putihkapur")): t.sheet(lambda u, v, k=k: V(.04 + 1.25 * u, 7.98 - .42 * (k + v), D + 2.0 + .10 * math.sin(u * 7 + v) * u), 16, 5, tone, flip=True)
    return t
def kolam():
    """The long pool in front of it."""
    t = Q.Thing(); w, a, b = 4.3, 5.6, 17.5
    for s in (-1, 1): t.box(s * (w + .18), 0, (a + b) / 2, .36, .20, b - a + .7, "birukolam"); t.box(s * (w + 1.05), 0, (a + b) / 2, 1.4, .07, b - a + 1.2, "bata", "fblrt")
    t.box(0, 0, a - .18, 2 * w + .1, .20, .36, "birukolam"); return t
def air(): t = Q.Thing(); t.part += 1; t.face([(-4.3, .12, 17.5), (4.3, .12, 17.5), (4.3, .12, 5.6), (-4.3, .12, 5.6)], "air", V(0, 1, 0)); return t

LOOK = {"anyam": ("c9a566", .6, "bambu"), "anyam2": ("b48a4c", .6, "bambu"), "anyammerah": ("a23a2c", .6, "bambu"), "rotan": ("8a5a30", .6, "wood"), "aspal": ("4a4744", .9, "plaster"), "trotoar": ("cfc6b6", .9, "plaster"), "rumput": ("6f8b45", .95, "leaf"), "putihkapur": ("eee8dc", .8, "paint"), "gading": ("e6d9bd", .6, "paint"), "genteng": ("b0462c", .8, "clay"), "genteng2": ("c8552a", .75, "clay"), "jati": ("9a6236", .5, "wood"), "jatitua": ("4b2b1a", .42, "wood"), "maple": ("c99c62", .55, "wood"), "birupudar": ("7f9fae", .6, "paint"), "kaca": ("2d3a42", .25, "paint"), "besi": ("33302e", .45, "paint"), "merah": ("b8302a", .5, "paint"), "biru": ("2f568c", .5, "paint"), "benang": ("c3271f", .7, "cloth"),
        "kertas": ("efe4cb", .85, "cloth"), "lilin": ("a11f22", .35, "paint"), "layar": ("10201a", .2, "paint"), "hijauterang": ("7ee08a", .6, "nyala"), "malam": ("141d3a", .8, "paint"), "bening": ("ffffff", .0, "gelas"), "kacatipis": ("eef6f4", .02, "gelastipis"), "madu": ("d08a1e", .1, "cair"), "madu2": ("a8431d", .1, "cair"), "jernih": ("bcd6c9", .1, "cair"), "gabus": ("b98f5e", .9, "plaster"), "molibden": ("3f5f86", .28, "logam"), "belerang": ("e0a92e", .32, "glasir"), "timah": ("a7abad", .38, "logam"), "kawat": ("d8c9a2", .25, "logam"), "beludru": ("6e1420", .95, "beludru"), "perak": ("d3d5d6", .22, "logam"), "pitamerah": ("b7252b", .6, "cloth"), "pitaputih": ("efe9dc", .6, "cloth"), "bulu": ("f4efe4", .7, "bulu"),
        "batang": ("8d8072", .9, "plaster"), "kembang": ("f6ecc9", .6, "leaf"), "kacagelap": ("27333a", .12, "paint"), "alumunium": ("c8cac8", .4, "paint"), "birukolam": ("2f6f9c", .5, "paint"), "air": ("0f5a52", .03, "air"),
        "gambar:desktop": (str(MEDIA / "desktop/workspace-2-800.webp"), .3, "gambar"), "gambar:pimnas": (str(MEDIA / "moments/pimnas-37.webp"), .45, "gambar"), "gambar:its": (str(MEDIA / "logos/its.webp"), .6, "gambar")}
FINE = {"kota": kota, "rak": rak, "surat": surat, "sangkar": sangkar, "bola": bola, "layar": layar, "tabung": tabung, "anyaman": anyaman, "atoms": atoms, "siter": siter, "kotak": kotak, "kambojaA": lambda: kamboja(1), "kambojaB": lambda: kamboja(5, 3.2), "rektorat": rektorat, "kolam": kolam, "air": air}
