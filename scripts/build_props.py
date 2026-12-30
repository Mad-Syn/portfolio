"""public/models/props.glb: the things of the film's world. The Victus, the desk with its lamp and mug, two doors, the chip, and one listener.

    blender --background --python scripts/build_props.py

Real sizes in metres. The listener is one seated figure without a face; the page draws it ninety-nine times.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import laptop_kit as lk  # noqa: E402
import numpy as np  # noqa: E402
import sdf_kit as k  # noqa: E402
from sdf_kit import Part, capsule, ellipsoid, round_box, smax, smin, srgb  # noqa: E402

OUT = os.path.join(HERE, "..", "public", "models", "props.glb")
k.clear_scene()
M = {
    "white": k.material("White", "#eceff0", 0.62), "black": k.material("Black", "#15181b", 0.55), "metal": k.material("Metal", "#c9ced2", 0.30, 0.85), "cyan": k.material("Cyan", "#1f9ab8", 0.55),
    "glow": k.material("Glow", "#ffffff", 0.5, 0, "#fff6e4", 1.0, vertex_color=False), "coffee": k.material("Coffee", "#2a1710", 0.25), "figure": k.material("Figure", "#ffffff", 0.82), "chip": k.material("ChipBody", "#16181a", 0.50), "print": k.material("Print", "#aeb6ba", 0.6),
}


def lathe(name, profile, mat, seg=28, at=(0, 0, 0), axis="z"):
    """A turned part: (radius, height) pairs from bottom to top, with smooth normals and hard steps where a point is given twice."""
    r, z = np.array(profile, dtype=float).T
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    slope = []
    for i in range(len(r)):
        lo, hi = max(i - 1, 0), min(i + 1, len(r) - 1)
        if i and r[i] == r[i - 1] and z[i] == z[i - 1]:
            lo = i
        if i < len(r) - 1 and r[i] == r[i + 1] and z[i] == z[i + 1]:
            hi = i
        d = np.array([r[hi] - r[lo], z[hi] - z[lo]])
        n = np.array([d[1], -d[0]])
        slope.append(n / max(np.linalg.norm(n), 1e-9))
    v, n, f = [], [], []
    for (ri, zi), (nr, nz) in zip(profile, slope):
        for t in a:
            v.append((ri * math.cos(t), ri * math.sin(t), zi)); n.append((nr * math.cos(t), nr * math.sin(t), nz))
    for i in range(len(profile) - 1):
        for j in range(seg):
            f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    turn = {"z": lambda q: q, "x": lambda q: (q[2], q[0], q[1])}[axis]
    return lk.mesh_object(name, [tuple(np.add(turn(q), at)) for q in v], f, [turn(q) for q in n], mat)


def rod(name, a, b, r, mat, seg=12):
    a, b = np.array(a, dtype=float), np.array(b, dtype=float)
    d = (b - a) / np.linalg.norm(b - a)
    u = np.cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)); u /= np.linalg.norm(u)
    w = np.cross(d, u)
    ring = [u * math.cos(t) + w * math.sin(t) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    v = [tuple(p + q * r) for p in (a, b) for q in ring]
    f = [(j, (j + 1) % seg, seg + (j + 1) % seg, seg + j) for j in range(seg)]
    ob = lk.mesh_object(name, v, f + [tuple(range(seg - 1, -1, -1)), tuple(range(seg, 2 * seg))], [tuple(q) for q in ring] * 2, mat)
    return ob


# ── the Victus, as wide as the real one ──────────────────────────────────────
root, base, pivot, lid, screen = lk.build(0.36, detail=True)
laptop = [root, base, pivot, lid, screen]

# ── desk, chair, lamp, mug ───────────────────────────────────────────────────
TOP = 0.735
desk = lk.join("Desk", [lk.slab("top", 1.60, 0.74, 0.036, 0.018, 0.006, M["white"], center=(0, 0, TOP - 0.018))] + [rod("leg", (sx * 0.72, sy * 0.30, TOP - 0.03), (sx * 0.75, sy * 0.33, 0), 0.017, M["black"]) for sx in (1, -1) for sy in (1, -1)]
               + [lk.slab("rail", 1.44, 0.02, 0.05, 0.004, 0.004, M["black"], center=(0, 0.30, TOP - 0.062), corner_seg=1, bevel_seg=1)])
SEAT = 0.445
chair = lk.join("Chair", [lk.slab("seat", 0.46, 0.44, 0.050, 0.070, 0.020, M["black"], center=(0, 0, SEAT - 0.025)), lk.slab("back", 0.42, 0.036, 0.30, 0.016, 0.012, M["black"], center=(0, 0.235, SEAT + 0.36), corner_seg=4)]
                + [rod("post", (sx * 0.15, 0.20, SEAT - 0.03), (sx * 0.15, 0.245, SEAT + 0.40), 0.011, M["metal"], 10) for sx in (1, -1)] + [rod("column", (0, 0, SEAT - 0.05), (0, 0, 0.10), 0.024, M["metal"])]
                + [rod("foot", (0, 0, 0.10), (0.29 * math.cos(a), 0.29 * math.sin(a), 0.035), 0.017, M["metal"], 10) for a in np.radians([18, 90, 162, 234, 306])])
lamp = lk.join("Lamp", [lathe("foot", [(0, 0), (0.085, 0), (0.085, 0), (0.085, 0.012), (0.078, 0.018), (0, 0.018)], M["black"]), rod("arm", (0, 0, 0.01), (-0.10, 0.02, 0.32), 0.0065, M["black"], 10), rod("arm", (-0.10, 0.02, 0.32), (0.10, -0.06, 0.46), 0.0065, M["black"], 10),
                        lathe("shade", [(0.020, 0.075), (0.030, 0.060), (0.078, 0.0), (0.078, 0.0), (0.074, 0.0), (0.028, 0.056)], M["black"], at=(0.11, -0.065, 0.395))])
bulb = lathe("LampGlow", [(0, -0.004), (0.072, 0.004)], M["glow"], at=(0.11, -0.065, 0.397))
bulb.parent = lamp
mug = lk.join("Mug", [lathe("cup", [(0, 0), (0.036, 0), (0.040, 0.005), (0.041, 0.090), (0.041, 0.090), (0.037, 0.090), (0.036, 0.080), (0.035, 0.012)], M["cyan"]), lathe("coffee", [(0.0365, 0.074), (0, 0.074)], M["coffee"], 20)]
              + [rod("ear", (0.040 + 0.024 * math.sin(a), 0, 0.048 - 0.026 * math.cos(a)), (0.040 + 0.024 * math.sin(b), 0, 0.048 - 0.026 * math.cos(b)), 0.0056, M["cyan"], 8) for a, b in zip(np.linspace(-0.1, math.pi - 0.2, 10), np.linspace(0.2, math.pi + 0.1, 10))])

# ── a door: frame and leaf, the leaf turns on its left edge ──────────────────
W, H = 1.16, 2.44
frame = lk.join("DoorFrame", [lk.slab("post", 0.09, 0.22, H + 0.09, 0.012, 0.008, M["black"], center=(sx * (W / 2 + 0.045), 0, (H + 0.09) / 2), corner_seg=2, bevel_seg=1) for sx in (1, -1)] + [lk.slab("head", W + 0.18, 0.22, 0.09, 0.012, 0.008, M["black"], center=(0, 0, H + 0.045), corner_seg=2, bevel_seg=1)])
leaf = lk.join("DoorLeaf", [lk.slab("leaf", W - 0.012, 0.046, H - 0.012, 0.006, 0.004, M["black"], center=(W / 2, 0, H / 2), corner_seg=1, bevel_seg=1)] + [rod("bar", (W - 0.13, s * 0.024, 1.02), (W - 0.13, s * 0.075, 1.02), 0.010, M["metal"], 10) for s in (1, -1)] + [rod("handle", (W - 0.115, s * 0.075, 1.02), (W - 0.27, s * 0.075, 1.02), 0.0105, M["metal"], 10) for s in (1, -1)])

# ── the chip: a long package with legs and a window over its die ─────────────
CW, CD, CH, WIN_W, WIN_D = 0.0720, 0.0230, 0.0062, 0.0540, 0.0076
z = 0.0030 + CH / 2


def package(name, w, d, h, corner, bevel, ww, wd, wcorner, mat, zc, seg=4, roll=3):
    """The body in one piece, with a window cut through it. Four blocks side by side showed their seams."""
    def outline(w, d, r):
        out = []
        for cx, cy, a0 in [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]:
            for i in range(seg + 1):
                a = math.radians(a0 + 90 * i / seg)
                out.append((cx * (w / 2 - r) + r * math.cos(a), cy * (d / 2 - r) + r * math.sin(a), math.cos(a), math.sin(a)))
        return out
    v, n, f, outer, inner = [], [], [], outline(w, d, corner), outline(ww, wd, wcorner)
    c = len(outer)

    def ring(points):
        v.extend(p for p, _ in points); n.extend(q for _, q in points)
        return len(v) - c

    def band(a, b):
        f.extend((a + i, a + (i + 1) % c, b + (i + 1) % c, b + i) for i in range(c))
    last = ring([((x, y, zc - h / 2), (dx, dy, 0)) for x, y, dx, dy in outer])
    for i in range(roll + 1):
        t = math.radians(90 * i / roll); inset = bevel * (1 - math.cos(t))
        now = ring([((x - dx * inset, y - dy * inset, zc + h / 2 - bevel + bevel * math.sin(t)), (dx * math.cos(t), dy * math.cos(t), math.sin(t))) for x, y, dx, dy in outer])
        band(last, now); last = now
    rim = ring([((x, y, zc + h / 2), (0, 0, 1)) for x, y, _, _ in inner]); band(last, rim)
    band(ring([((x, y, zc + h / 2), (-dx, -dy, 0)) for x, y, dx, dy in inner]), ring([((x, y, zc - h / 2), (-dx, -dy, 0)) for x, y, dx, dy in inner]))
    return lk.mesh_object(name, v, f, n, mat)


body = [package("body", CW, CD, CH, 0.0009, 0.0005, WIN_W, WIN_D, 0.0004, M["chip"], z)]
body += [lk.slab("bed", WIN_W + 0.001, WIN_D + 0.001, CH * 0.45, 0.0002, 0.0002, M["chip"], center=(0, 0, 0.0030 + CH * 0.225), corner_seg=1, bevel_seg=1)]
for i in range(14):
    x = (i - 6.5) * 0.0050
    for s in (1, -1):
        body += [lk.slab("shoulder", 0.0022, 0.0030, 0.0005, 0.0002, 0.0002, M["metal"], center=(x, s * (CD / 2 + 0.0013), 0.0058), corner_seg=1, bevel_seg=1), lk.slab("leg", 0.0016, 0.0005, 0.0060, 0.0002, 0.0002, M["metal"], center=(x, s * (CD / 2 + 0.0027), 0.0030), corner_seg=1, bevel_seg=1)]
body += [lathe("dot", [(0, 0.0001), (0.0011, 0.0001)][::-1], M["print"], 14, at=(-CW / 2 + 0.0046, 0, 0.0030 + CH))]
chip = lk.join("Chip", body)

# ── one listener on a lecture chair with a folding table ─────────────────────
mirror = lambda p: np.concatenate([np.abs(p[:, :1]), p[:, 1:]], 1)


def person(p):
    q = mirror(p)
    d = smin(capsule(p, (0, 0.02, 0.56), (0, 0.00, 0.92), 0.135, 0.165), capsule(q, (0.0, 0.0, 0.98), (0.155, 0.01, 0.985), 0.070, 0.062), 0.07)
    d = smin(d, capsule(q, (0.085, -0.02, 0.545), (0.095, -0.42, 0.555), 0.085, 0.066), 0.05)
    d = np.minimum(d, capsule(q, (0.095, -0.42, 0.545), (0.095, -0.40, 0.09), 0.062, 0.046))
    d = np.minimum(d, capsule(q, (0.095, -0.38, 0.045), (0.100, -0.52, 0.040), 0.040, 0.036))
    d = smin(d, smin(capsule(q, (0.195, 0.01, 0.965), (0.235, -0.10, 0.735), 0.056, 0.046), capsule(q, (0.235, -0.10, 0.735), (0.085, -0.33, 0.745), 0.046, 0.034), 0.02), 0.02)
    return smin(d, capsule(p, (0, 0.0, 1.0), (0, -0.01, 1.10), 0.050, 0.050), 0.03)


head = lambda p: smin(ellipsoid(p, (0, -0.015, 1.215), (0.092, 0.108, 0.125)), ellipsoid(p, (0, 0.012, 1.262), (0.104, 0.116, 0.098)), 0.03)
seat = lambda p: np.minimum(round_box(p, (0, 0.0, 0.425), (0.20, 0.21, 0.014), 0.012), np.minimum(round_box(p, (0, 0.235, 0.76), (0.19, 0.014, 0.12), 0.012), round_box(p, (0.03, -0.29, 0.690), (0.21, 0.13, 0.009), 0.006)))
legs = lambda p: np.minimum(np.minimum(capsule(mirror(p), (0.17, 0.20, 0.42), (0.19, 0.24, 0.0), 0.013, 0.013), capsule(mirror(p), (0.17, -0.17, 0.42), (0.19, -0.20, 0.0), 0.013, 0.013)), np.minimum(capsule(mirror(p), (0.17, 0.20, 0.42), (0.16, 0.24, 0.80), 0.012, 0.012), capsule(p, (0.215, -0.02, 0.42), (0.215, -0.22, 0.69), 0.012, 0.012)))
scene = lambda p: np.minimum(np.minimum(person(p), head(p)), np.minimum(np.minimum(seat(p), legs(p)), p[:, 2]))
shade = lambda color, floor=0.25: (lambda p, n, ao: srgb(color)[None] * (floor + (1 - floor) * ao)[:, None])


def cloth(p, n, ao):
    """Dark jacket and trousers. The cyan collar is drawn by the page (07-class.ts): between so few corners a colour would run."""
    up = p[:, 2]
    rgb = np.repeat(srgb("#2b3036")[None], len(p), 0)
    rgb[up < 0.052] = srgb("#e9eceb")
    return rgb * (0.30 + 0.70 * ao)[:, None]


figure = k.build_parts([
    Part("Body", person, (-0.32, -0.60, -0.01), (0.32, 0.20, 1.16), 0.019, 620, M["figure"], scene=scene, color=cloth, reach=0.2),
    Part("Mind", head, (-0.14, -0.16, 1.06), (0.14, 0.16, 1.38), 0.013, 400, M["figure"], scene=scene, color=shade("#dfe3e4"), reach=0.2),
    Part("Seat", seat, (-0.26, -0.46, 0.38), (0.28, 0.28, 0.92), 0.010, 200, M["figure"], scene=scene, color=shade("#c4cacd"), reach=0.2),
    Part("Legs", legs, (-0.24, -0.30, -0.02), (0.26, 0.28, 0.84), 0.0085, 160, M["figure"], color=shade("#8c9498")),
], 1.0)
student = lk.join("Student", [figure[n] for n in ("Body", "Mind", "Seat", "Legs")])

things = [desk, chair, lamp, bulb, mug, frame, leaf, chip, student]
before, after = k.export_glb(OUT, laptop + things)
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in laptop + things if o.type == "MESH"}
print("PROPS", before, "->", after, "bytes", sum(tris.values()), tris)

if "--look" in sys.argv:
    pivot.rotation_euler.x = -math.radians(112)
    root.location = (0, -0.05, TOP + 0.012); lamp.location = (-0.58, 0.16, TOP); mug.location = (0.44, 0.02, TOP); chip.location = (0.40, -0.22, TOP); chair.location = (0, -0.62, 0); chair.rotation_euler.z = math.pi
    frame.location = leaf.location = (2.6, 0.4, 0); leaf.location.x -= W / 2; leaf.rotation_euler.z = -0.8
    student.location = (-1.9, 0, 0)
    k.studio(900, 24, "#ffffff")
    k.shoot(os.path.join(HERE, ".tmp", "props-all.png"), (0.6, -6.4, 2.3), (0.35, 0, 0.95), 52)
    k.shoot(os.path.join(HERE, ".tmp", "props-chip.png"), (0.52, -0.60, 0.98), (0.40, -0.18, 0.74), 60)
    k.shoot(os.path.join(HERE, ".tmp", "props-student.png"), (-1.0, -2.2, 1.5), (-1.9, -0.1, 0.7), 60)
