"""The gate of the chapter Sandi: a roofed gate of brick and dark stone with its two keepers, and eleven lanterns, one for every report. Four of them are lit."""
import math, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sdf_kit as K
import things as Q
V, unit = Q.V, Q.unit

def bricks(t, x0, x1, y0, y1, z0, z1, r, long=.30, high=.098):
    """A block of masonry: mortar, and on its front and both sides bricks in bond, none laid quite like the next."""
    t.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0 - .03, y1 - y0, z1 - z0 - .03, "mortar"); rows = max(1, round((y1 - y0) / high)); h = (y1 - y0) / rows
    for face, a0, a1 in (("f", x0, x1), ("l", z0, z1), ("r", z0, z1)):
        n = max(1, round((a1 - a0) / long)); w = (a1 - a0) / n
        for j in range(rows):
            cuts = np.unique(np.clip(np.concatenate([[a0], a0 + w * (np.arange(n + 1) + (.5 if j % 2 else 0)), [a1]]), a0, a1)); y = y0 + j * h
            for p, q in zip(cuts, cuts[1:]):
                if q - p < .03: continue
                d = .05 + r.uniform(-.007, .009); gap = .010
                if face == "f": t.box((p + q) / 2, y + gap / 2, z1 - .02 + d / 2 - .02, q - p - gap, h - gap, d, "bata", "flrtu")
                else: s = -1 if face == "l" else 1; t.box((x0 if s < 0 else x1) + s * (d / 2 - .04), y + gap / 2, (p + q) / 2, d, h - gap, q - p - gap, "bata", "lfbtu" if s < 0 else "rfbtu")
def slab(t, x, y, z, w, h, d, tone="andesit"): t.box(x, y, z, w, h, d, tone)
def moulding(t, x, y, z, w, d, steps, tone="andesit"):
    """A cornice of thin slabs. `steps`: how far each stands out, and how high it is."""
    for out, h in steps: slab(t, x, y, z, w + 2 * out, h, d + 2 * out, tone); y += h
    return y
def horn(t, x, y, z, sx, sz, size, tone="andesit"):
    """The upturned leaf of stone at a corner."""
    pts = [(-.30, 0), (.42, 0), (.50, .20), (.62, .55), (.80, .98), (.46, .70), (.22, .52), (-.02, .40), (-.24, .22)]; pts = [(a * size, b * size) for a, b in pts]; t.cut([pts if sx > 0 else [(-a, b) for a, b in pts][::-1]], (x, y, z - .07 * size), V(1, 0, 0), V(0, 1, 0), .16 * size, tone)

def gapura():
    r = np.random.default_rng(6); t = Q.Thing(); d = 1.7
    # steps and plinth
    for i in range(4): slab(t, 0, 0, 1.35 + (3 - i) * .30, 3.3 + (3 - i) * .16, .14 * (i + 1), .34)
    moulding(t, 0, 0, 0, 8.6, d + .5, ((.12, .20), (.04, .14), (.08, .12), (0, .10)))
    y0 = .56; top = 4.0
    for s in (-1, 1):
        a, b = sorted((s * 1.02, s * 2.72)); bricks(t, a, b, y0, top, -d / 2, d / 2, r); m = (a + b) / 2
        moulding(t, m, y0 - .02, 0, 1.72, d + .04, ((.13, .13), (.08, .10), (.04, .08))); moulding(t, m, 2.02, 0, 1.72, d + .04, ((.04, .06), (.08, .09), (.04, .06))); moulding(t, m, top - .34, 0, 1.72, d + .04, ((.03, .07), (.08, .10), (.13, .13)))
        # a carved panel between the bands: a diamond in a frame
        for (cy, h) in ((1.42, .86), (2.98, 1.16)):
            f = d / 2 + .055; t.cut([[(m - .52, cy - h / 2), (m + .52, cy - h / 2), (m + .52, cy + h / 2), (m - .52, cy + h / 2)], [(m - .43, cy - h / 2 + .09), (m + .43, cy - h / 2 + .09), (m + .43, cy + h / 2 - .09), (m - .43, cy + h / 2 - .09)]], (0, 0, f), V(1, 0, 0), V(0, 1, 0), .07, "andesit")
            for k, tone in ((1.0, "andesit"), (.62, "emas"), (.34, "andesit")): t.cut([[(m, cy - h * .36 * k), (m + .32 * k, cy), (m, cy + h * .36 * k), (m - .32 * k, cy)]], (0, 0, f + .02 * (3 - 3 * k)), V(1, 0, 0), V(0, 1, 0), .06, tone)
        # the lower wing, with a small roof of its own, and the wall that runs on from it
        a, b = sorted((s * 2.78, s * 4.05)); bricks(t, a, b, y0, 3.0, -.62, .62, r); m = (a + b) / 2; y = moulding(t, m, 3.0, 0, 1.27, 1.24, ((.04, .08), (.10, .10), (.18, .12), (.10, .08)))
        for k, w in enumerate((1.05, .72, .42)): bricks(t, m - w / 2, m + w / 2, y, y + .22, -w / 2, w / 2, r); y = moulding(t, m, y + .22, 0, w, w, ((.05, .06), (.12, .08))); [horn(t, m + q * (w / 2 + .10), y - .02, w / 2 + .08, q, 1, .26 - .05 * k) for q in (-1, 1)]
        t.ball(m, y + .12, 0, .13, "andesit", 18, 1.25); t.tube([(m, y + .22, 0), (m, y + .44, 0)], lambda v: .05 * (1 - .9 * v), "andesit", 12)
        a, b = sorted((s * 4.05, s * 7.4)); bricks(t, a, b, 0, 1.55, -.26, .26, r); m = (a + b) / 2; moulding(t, m, 1.55, 0, 3.35, .52, ((.04, .07), (.11, .10), (.05, .08))); moulding(t, m, 0, 0, 3.35, .52, ((.10, .16), (.05, .08)))
    # over the door: lintel, then storey on storey, each smaller, with a horn at every corner
    slab(t, 0, 3.52, .02, 2.3, .34, d + .02); bricks(t, -1.05, 1.05, 3.84, top + .02, -d / 2, d / 2, r); y = moulding(t, 0, top, 0, 5.5, d + .1, ((.05, .10), (.13, .11), (.22, .13), (.32, .15), (.20, .08)))
    for k, (w, h) in enumerate(((4.55, .44), (3.45, .40), (2.45, .36), (1.55, .32), (.85, .26))):
        e = 1.35 * (w / 4.55) ** .7; bricks(t, -w / 2, w / 2, y, y + h, -e / 2, e / 2, r); q = y + h * .5
        for x in np.linspace(-w / 2 + .32, w / 2 - .32, max(1, 5 - k)): t.cut([[(x, q - h * .30), (x + .15, q), (x, q + h * .30), (x - .15, q)]], (0, 0, e / 2 + .04), V(1, 0, 0), V(0, 1, 0), .05, "emas" if k % 2 == 0 else "andesit")
        y = moulding(t, 0, y + h, 0, w, e, ((.05, .07), (.13, .08), (.22, .10), (.12, .06))); [horn(t, s * (w / 2 + .17), y - .03, e / 2 + .12, s, 1, .46 - .055 * k) for s in (-1, 1)]
    y = moulding(t, 0, y, 0, .40, .40, ((.06, .08), (0, .06))); t.ball(0, y + .22, 0, .25, "andesit", 24, 1.15); t.ball(0, y + .52, 0, .12, "emas", 18, 1.2); t.tube([(0, y + .60, 0), (0, y + 1.05, 0)], lambda v: .06 * (1 - .92 * v), "emas", 14)
    # door frame and two leaves, both standing open
    for s in (-1, 1): t.box(s * 1.0, .56, .30, .20, 2.98, .34, "kayu"); t.box(s * .88, .56, .34, .06, 2.92, .30, "emas")
    t.box(0, 3.40, .30, 2.2, .16, .34, "kayu"); t.box(0, 3.34, .34, 1.8, .06, .30, "emas"); t.box(0, .54, .05, 2.1, .04, 1.5, "andesit")
    for s in (-1, 1):
        k = len(t.p); L = .86; t.box(L / 2, .60, 0, L, 2.74, .07, "kayu"); [t.box(L / 2, y, .045, L * .80, h, .03, "kayu2") for y, h in ((.72, .74), (1.60, 1.60))]
        for y, h, n in ((1.09, .50, 1), (2.02, .56, 1), (2.76, .56, 1)):
            for q, tone in ((1, "emas"), (.55, "kayu"), (.30, "emas")): t.cut([[(L / 2, y - h / 2 * q), (L / 2 + .26 * q, y), (L / 2, y + h / 2 * q), (L / 2 - .26 * q, y)]], (0, 0, .055 + .012 * (1 - q)), V(1, 0, 0), V(0, 1, 0), .022, tone)
        for y in np.arange(.72, 3.3, .17): t.ball(L * .055, y, .045, .020, "emas", 8); t.ball(L * .945, y, .045, .020, "emas", 8)
        # hung on its post and pushed inwards
        a = math.radians(62); go, face = V(-s * math.cos(a), 0, -math.sin(a)), V(-s * math.sin(a), 0, math.cos(a))
        for i in range(k, len(t.p)): x, y, z = t.p[i]; q = t.n[i]; t.p[i] = V(s * .84, y, .30) + go * x + face * z; t.n[i] = go * q[0] + V(0, q[1], 0) + face * q[2]
        if s > 0: t.f = [f if f[0] < k else f[::-1] for f in t.f]
    return t

def lantern(t, x, y, z, on, r):
    """Paper over ribs, a turned cap above and below, a tassel."""
    R, H = .17, .25; paper = "lampOn" if on else "lampOff"; t.sheet(lambda u, v: V(x + (R * math.sin(math.pi * (.13 + .74 * v)) ** .75 * (1 + .035 * abs(math.cos(u * math.pi * 12)))) * math.cos(-u * 6.28319), y - H + 2 * H * v, z + (R * math.sin(math.pi * (.13 + .74 * v)) ** .75 * (1 + .035 * abs(math.cos(u * math.pi * 12)))) * math.sin(-u * 6.28319)), 96, 18, paper)
    for s in (-1, 1): t.tube([(x, y + s * (H - .02), z), (x, y + s * (H + .045), z)], .085, "kayu", 18); t.tube([(x, y + s * (H + .045), z), (x, y + s * (H + .065), z)], .10, "emas", 18)
    t.tube([(x, y + H + .06, z), (x, y + H + .30, z)], .008, "tali", 6)
    for i in range(14): a = i * .4488; t.tube([(x + .012 * math.cos(a), y - H - .06, z + .012 * math.sin(a)), (x + .030 * math.cos(a), y - H - .24 + r.uniform(-.015, .015), z + .030 * math.sin(a))], .006, "bata" if on else "tali", 4, False)
def lanterns():
    r = np.random.default_rng(1); t = Q.Thing(); wide = 6.6; sag = lambda x: 4.55 + 1.05 * (x / wide) ** 2 * 1.0 - .32
    for s in (-1, 1): t.tube([(s * wide, 0, 2.6), (s * (wide - .05), 2.8, 2.6), (s * wide, 5.75, 2.6)], lambda v: .075 - .015 * v, "bamboo", 14); [t.tube([(s * (wide - .02), y, 2.6), (s * (wide - .02), y + .035, 2.6)], .088, "bamboo", 14) for y in np.arange(.5, 5.6, .62)]
    line = lambda x: 5.55 - .95 * (1 - (x / wide) ** 2); t.tube([(x, line(x), 2.6) for x in np.linspace(-wide, wide, 60)], .014, "tali", 6)
    for i in range(11): x = -wide + 2 * wide * (i + 1) / 12; lantern(t, x, line(x) - .52, 2.6, i in (2, 5, 6, 9), r)
    return t

def keeper():
    """Dwarapala: one knee on the ground, a hand on the other, the club upright. Carved as one stone."""
    v, E, C, S = K.v3, K.ellipsoid, K.capsule, K.smin
    curls = [(math.cos(a) * .33 * k, 1.92 + h, math.sin(a) * .31 * k - .04) for h, k, n, o in ((.02, 1.06, 13, 0), (.13, .98, 12, .2), (.24, .78, 10, .1), (.33, .48, 6, .3)) for a in np.linspace(.35 * math.pi + math.pi / 2 - .2, 2.15 * math.pi + math.pi / 2 - .35 * math.pi, n) + o * .3]
    def f(p):
        body = S(S(E(p, v(0, .56, 0), v(.43, .33, .37)), E(p, v(0, .92, .10), v(.46, .41, .42)), .12), E(p, v(0, 1.28, .02), v(.45, .33, .32)), .12); body = S(body, C(p, v(-.45, 1.40, 0), v(.45, 1.40, 0), .19, .19), .08)
        for s in (-1, 1): body = S(body, E(p, v(s * .20, 1.27, .24), v(.19, .15, .12)), .05)
        leg = S(C(p, v(.20, .52, .08), v(.46, .64, .56), .215, .18), C(p, v(.46, .62, .56), v(.45, .14, .52), .165, .115), .05); leg = S(leg, K.round_box(p, v(.45, .075, .64), v(.10, .045, .20), .05), .06); knee = S(C(p, v(-.22, .48, .05), v(-.50, .24, .46), .22, .185), C(p, v(-.50, .20, .44), v(-.42, .15, -.32), .155, .115), .05); body = S(S(body, leg, .07), knee, .07)
        left = S(C(p, v(.50, 1.40, 0), v(.74, 1.06, .14), .165, .14), C(p, v(.74, 1.06, .14), v(.54, .88, .50), .135, .10), .04); left = S(left, E(p, v(.50, .84, .56), v(.13, .075, .13)), .04); right = S(C(p, v(-.50, 1.40, 0), v(-.76, 1.05, .16), .165, .14), C(p, v(-.76, 1.05, .16), v(-.63, .92, .52), .135, .105), .04); right = S(right, E(p, v(-.60, .93, .58), v(.125, .14, .12)), .03); d = S(S(body, left, .05), right, .05)
        head = S(E(p, v(0, 1.86, .04), v(.34, .33, .32)), E(p, v(0, 1.70, .13), v(.285, .19, .26)), .08); head = S(head, E(p, v(0, 1.83, .38), v(.095, .075, .085)), .04)
        for s in (-1, 1):
            head = S(head, E(p, v(s * .085, 1.80, .37), v(.055, .045, .05)), .03); head = S(head, E(p, v(s * .22, 1.76, .22), v(.12, .10, .11)), .05); head = S(head, C(p, v(s * .04, 2.00, .335), v(s * .25, 2.045, .22), .040, .030), .02); head = S(head, E(p, v(s * .35, 1.80, -.01), v(.05, .12, .08)), .02); head = np.minimum(head, E(p, v(s * .37, 1.63, .01), v(.055, .085, .06)))
        head = K.smax(head, -E(p, v(0, 1.655, .385), v(.185, .052, .10)), .02)
        for x in (-.10, -.05, 0, .05, .10): head = np.minimum(head, K.round_box(p, v(x, 1.685, .345), v(.017, .022, .02), .008))
        for s in (-1, 1): head = np.minimum(head, C(p, v(s * .145, 1.70, .335), v(s * .150, 1.615, .375), .027, .006)); head = np.minimum(head, E(p, v(s * .135, 1.925, .295), v(.088, .078, .075)))
        for s in (-1, 1): head = S(head, K.chain(p, [v(s * .03, 1.735, .40), v(s * .13, 1.725, .39), v(s * .23, 1.735, .32), v(s * .29, 1.79, .25), v(s * .27, 1.84, .24)], [.024, .032, .028, .020, .012]), .012)
        for c in curls: head = np.minimum(head, E(p, v(*c), v(.078, .078, .078)))
        d = S(d, head, .07)
        # what he wears, cut deep enough to throw a shadow
        q = np.sqrt((p[:, 0] / 1.05) ** 2 + (p[:, 2] - .02) ** 2); d = np.minimum(d, np.sqrt((q - .34) ** 2 + (p[:, 1] - 1.50 + .34 * p[:, 2]) ** 2) - .040); a = np.arctan2(p[:, 0], p[:, 2]); d = np.minimum(d, np.sqrt((q - .385) ** 2 + (p[:, 1] - 1.43 + .42 * p[:, 2]) ** 2 + ((np.mod(a * 11 / math.pi + .5, 1) - .5) * .11) ** 2) - .036)
        for s in (-1, 1): c = v(s * .635, 1.21, .072); e = v(s * .24, -.34, .14) / .4386; w = p - c; h = w @ e; d = np.minimum(d, np.sqrt((np.sqrt(np.maximum(0, (w * w).sum(1) - h * h)) - .158) ** 2 + h * h) - .030)
        q = np.sqrt(p[:, 0] ** 2 + (p[:, 2] + .03) ** 2); d = np.minimum(d, np.maximum(np.abs(q - .325) - .028, np.abs(p[:, 1] - 2.06 + .12 * p[:, 2]) - .045)); d = np.minimum(d, E(p, v(0, 2.15, .30), v(.075, .13, .04)))
        club = np.sqrt((p[:, 0] + .60) ** 2 + (p[:, 2] - .60) ** 2); y = p[:, 1]; rad = np.interp(y, (0, .10, .62, .80, 1.02, 1.10, 1.62, 1.78, 1.86), (.065, .055, .055, .062, .062, .115, .155, .10, .02)); rad = rad + .010 * np.cos(np.arctan2(p[:, 0] + .60, p[:, 2] - .60) * 8) * (y > 1.08); d = np.minimum(d, np.maximum((club - rad) * .85, np.abs(y - .93) - .93))
        return d + .006 * K.fbm(p * 9.0, 3, 2)
    verts, quads = K.surface_nets(f, v(-1.0, -.02, -.62), v(1.0, 2.42, 1.0), .0135); n = K.gradient(f, verts); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; t = Q.Thing(); lift = .62
    t.p = list(verts + np.array((0, lift, 0))); t.n = list(n); t.c = [Q.T["andesit2"]] * len(verts); t.k = [1] * len(verts); t.g = [tuple(p) for p in verts]; t.f = [f for q in quads for f in ((int(q[0]), int(q[1]), int(q[2])), (int(q[0]), int(q[2]), int(q[3])))]; t.part = 1
    # the chequered cloth round his hips, and the block he kneels on
    for s in (1,): t.sheet(lambda u, y: (lambda a: V(math.sin(a) * (.485 + .05 * y + .012 * math.sin(a * 13)), lift + .50 + .30 * y, .03 + math.cos(a) * (.455 + .06 * y + .012 * math.sin(a * 13))))(-math.pi + u * 2 * math.pi), 120, 12, "poleng")
    t.sheet(lambda u, y: V(-.15 + .30 * u + .02 * math.sin(y * 5), lift + .70 - .62 * y, .50 + .10 * math.sin(math.pi * min(1, y * 1.2)) + .012 * math.sin(u * 14)), 14, 24, "poleng")
    y = moulding(t, 0, 0, .12, 1.62, 1.50, ((.12, .14), (.05, .10), (0, .22), (.05, .08), (.11, .08))); return t

LOOK = {"bata": ("a04a33", .9, "clay"), "mortar": ("b9a88f", .95, "plaster"), "andesit": ("938e84", .9, "stone"), "andesit2": ("b0aa9e", .86, "stone"), "emas": ("d39a34", .38, "paint"), "kayu": ("4a2a1b", .5, "wood"), "kayu2": ("6d3f25", .5, "wood"), "tali": ("8f7a5c", .9, "cloth"), "poleng": ("f2ede2", .8, "poleng"), "lampOn": ("ffb347", .6, "lamp"), "lampOff": ("d8d0c0", .75, "cloth")}
FINE = {"gapura": gapura, "keeper": keeper, "lanterns": lanterns}
