"""public/models/actor.glb: Muhammad, six heads tall, on the skeleton of the animation packs.

    blender --background --python scripts/build_actor.py [-- --quick] [-- --views wide,face,...]

The skeleton and the hands come from Quaternius' Universal Base Characters (CC0), read from scripts/.tmp/vendor/; see README.md for the
download. The head is the one Muhammad has had since the first figure of this site and wants to keep: same face, eyes, brows, smile and
hair, on a taller body. It and everything he wears are modelled here as distance fields (sdf_kit.py). One unit of those fields is a third of a metre. He stands in a T-pose
and looks along -Y; his left hand is +X.
"""
import math
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import sdf_kit as k  # noqa: E402
from sdf_kit import Part, bezier, capsule, chain, ellipsoid, length, ribbon, smax, smin, smoothstep, srgb, v3  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TMP, OUT = os.path.join(HERE, ".tmp"), os.path.join(HERE, "..", "public", "models", "actor.glb")
VENDOR = os.path.join(TMP, "vendor")
U = 1 / 3  # metres per unit
LITE = "--lite" in ARGS  # the phone's figure: the same shapes on fewer triangles
if LITE:
    OUT = OUT.replace("actor.glb", "actor-lite.glb")
t0 = time.time()
k.clear_scene()


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


mirror = lambda p: np.concatenate([np.abs(p[:, :1]), p[:, 1:]], 1)
near = lambda q, c, r: np.exp(-np.einsum("ij,ij->i", q - v3(*c), q - v3(*c)) / (r * r))
grid = lambda table, z: np.interp(z, *table).astype(np.float32)

# ── the base: skeleton, head, hands ──────────────────────────────────────────
bpy.ops.import_scene.gltf(filepath=os.path.join(VENDOR, "Superhero_Male_FullBody.gltf"))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
rig.name = rig.data.name = "Rig"
for o in [o for o in bpy.data.objects if o.name.startswith("Icosphere")]:
    bpy.data.objects.remove(o)
J = {b.name: np.array(rig.matrix_world @ b.head_local) / U for b in rig.data.bones}
SHO, ELB, WRI = J["upperarm_l"], J["lowerarm_l"], J["hand_l"]
HIP, KNE, ANK, BALL = J["thigh_l"], J["calf_l"], J["foot_l"], J["ball_l"]


def coords(ob):
    co = np.empty(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get("co", co)
    M = np.array(ob.matrix_world)
    return co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]


def put(ob, world):
    M = np.linalg.inv(np.array(ob.matrix_world))
    ob.data.vertices.foreach_set("co", (world @ M[:3, :3].T + M[:3, 3]).ravel())
    ob.data.update()


skin = bpy.data.objects["SuperHero_Male"]
for name in ("Eyes", "Eyebrows"):
    bpy.data.objects.remove(bpy.data.objects[name])


def keep(ob, test):
    """Only what shows outside the clothes."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v, ok in zip(bm.verts, test) if not ok], context="VERTS")
    bm.to_mesh(ob.data)
    bm.free()


p = coords(skin)
keep(skin, np.abs(p[:, 0]) > 0.640)  # the hands

# ── the Jahim: an open windbreaker, teal facing, polo ────────────────────────
Z = 2.885  # the collar was first drawn for a smaller figure, this much lower


def torso(p):
    d = smin(ellipsoid(p, (0, 0.115, 3.93), (0.620, 0.410, 0.760)), ellipsoid(p, (0, 0.110, 3.06), (0.585, 0.415, 0.800)), 0.26)
    return smin(d, capsule(p, (-0.46, 0.170, 4.345), (0.46, 0.170, 4.345), 0.225, 0.225), 0.20)


OPEN = ([2.32, 2.90, 3.40, 3.90, 4.22, 4.50], [0.088, 0.098, 0.124, 0.160, 0.205, 0.235])
FACE = ([2.32, 3.20, 3.75, 4.08, 4.24, 4.36], [0.058, 0.066, 0.084, 0.116, 0.140, 0.110])
HEM = 2.470


def body(p):
    q = mirror(p)
    wob = 0.5 * np.sin(q[:, 0] * 9 + q[:, 2] * 7) + 0.5 * np.sin(q[:, 1] * 11 - q[:, 2] * 5)
    d = torso(p)
    # Thin nylon: long folds from the armpits, across the belly and where it blouses over the hem.
    d = d + 0.022 * near(q, (0.55, -0.12, 3.95), 0.34) * np.sin((q[:, 0] * 0.8 + q[:, 2] * 0.7) * 23 + wob)
    d = d + 0.020 * near(q, (0.40, -0.22, 3.05), 0.36) * np.sin(q[:, 2] * 20 + np.cos(q[:, 0] * 5) * 2.0 + wob)
    d = d + 0.018 * near(q, (0.42, 0.40, 3.20), 0.55) * np.sin(q[:, 2] * 15 + q[:, 0] * 6 + wob)
    d = d - 0.045 * np.exp(-(((p[:, 2] - 2.74) / 0.13) ** 2))
    welt = np.abs((q[:, 0] - 0.400) * 0.94 + (q[:, 2] - 3.05) * 0.34) + 0.35 * np.maximum(np.abs(q[:, 2] - 3.05) - 0.16, 0)
    d = d + 0.014 * np.exp(-((welt / 0.013) ** 2)) * (p[:, 1] < 0.1)
    a = np.sqrt((p[:, 0] / 0.580) ** 2 + ((p[:, 1] - 0.125) / 0.425) ** 2)
    band = smax(np.abs(p[:, 2] - HEM - 0.085) - 0.085, (a - 1) * 0.41 - 0.0045 * np.cos(np.arctan2(p[:, 0], p[:, 1] - 0.125) * 46), 0.030)
    return smin(smax(d, HEM + 0.12 - p[:, 2], 0.05), band, 0.025)


def sleeve(p):
    q = mirror(p)
    d = smin(capsule(q, SHO + (-0.10, -0.01, -0.02), ELB, 0.236, 0.182), capsule(q, ELB, WRI - (0.10, 0, 0), 0.182, 0.140), 0.08)
    wob = 0.5 * np.sin(q[:, 1] * 9 + q[:, 2] * 7)
    d = d + 0.017 * near(q, ELB, 0.36) * np.sin(q[:, 0] * 25 + wob * 2.2) + 0.015 * near(q, WRI - (0.34, 0, 0), 0.26) * np.sin(q[:, 0] * 38 + wob * 1.5)
    d = d + 0.013 * near(q, SHO + (0.12, 0, 0), 0.34) * np.sin(q[:, 0] * 17 + q[:, 2] * 9 + wob)
    return smax(d, q[:, 0] - (WRI[0] - 0.13), 0.03)


def jacket(p):
    q = mirror(p)
    d = smin(body(p), sleeve(p), 0.13)
    cut = np.maximum(np.maximum(q[:, 0] - grid(OPEN, p[:, 2]), p[:, 1] - 0.05), -(body(p) + 0.085))
    d = smax(d, -cut, 0.022)
    return smax(d, -capsule(p, (0, 0.06, 4.44), (0, 0.12, 5.0), 0.225, 0.245), 0.02)  # nothing of it stands up inside the collar


AZ = np.array([0.0, 0.5, 1.1, 1.6, 2.3, math.pi])
NECK_Y = 0.110


def leaf(top_r, top_z, slope, reach, off):
    """A turned-down collar as three rings: its fold round the neck, its middle, and its outer edge, which lies `off` above the jacket."""
    r, z = np.array(top_r, dtype=np.float32), np.array(top_z, dtype=np.float32) + Z
    a = np.radians(slope)
    low = np.stack([r + np.array(reach) * np.cos(a), z - np.array(reach) * np.sin(a)], 1).astype(np.float32)
    place = lambda c: np.stack([np.sin(AZ) * c[:, 0], NECK_Y - np.cos(AZ) * c[:, 0], c[:, 1]], 1).astype(np.float32)
    f = lambda c: body(place(c)) - off

    def rest(c, lift_only=False):
        for _ in range(30):
            e = 2e-3
            g = np.stack([(f(c + np.float32([e, 0])) - f(c - np.float32([e, 0]))), (f(c + np.float32([0, e])) - f(c - np.float32([0, e])))], 1) / (2 * e)
            gap = np.minimum(f(c), 0) if lift_only else f(c)
            c = c - np.clip(gap / np.maximum((g * g).sum(1), 0.05), -0.05, 0.05)[:, None] * g * 0.8
        return c
    low = rest(low)
    mid = rest((np.stack([r, z], 1) + low) / 2 + np.float32([0.018, 0.024]), True)
    return r, z, mid[:, 0], mid[:, 1], low[:, 0], low[:, 1]


TEAL = leaf([0.236, 0.236, 0.238, 0.236, 0.232, 0.230], [1.665, 1.705, 1.790, 1.845, 1.890, 1.905], [74, 70, 54, 44, 58, 68], [0.31, 0.30, 0.215, 0.185, 0.20, 0.215], 0.030)
POLO = leaf([0.204, 0.204, 0.205, 0.205, 0.205, 0.205], [1.625, 1.655, 1.735, 1.790, 1.835, 1.850], [70, 68, 54, 52, 64, 70], [0.185, 0.180, 0.11, 0.08, 0.08, 0.08], 0.004)


def sheet(q, rings, thick, open_top, open_low):
    a = np.arctan2(q[:, 0], -(q[:, 1] - NECK_Y))
    r = np.sqrt(q[:, 0] ** 2 + (q[:, 1] - NECK_Y) ** 2)
    r0, z0, r1, z1, r2, z2 = (np.interp(a, AZ, v).astype(np.float32) for v in rings)

    def piece(ra, za, rb, zb):
        dr, dz = rb - ra, zb - za
        t = np.clip(((r - ra) * dr + (q[:, 2] - za) * dz) / np.maximum(dr * dr + dz * dz, 1e-6), 0, 1)
        return np.sqrt((r - ra - dr * t) ** 2 + (q[:, 2] - za - dz * t) ** 2), t
    (d0, s0), (d1, s1) = piece(r0, z0, r1, z1), piece(r1, z1, r2, z2)
    t = np.where(d0 < d1, s0, 1 + s1) / 2
    return smax(smin(d0, d1, 0.03) - thick, (open_top + (open_low - open_top) * t - a) * np.maximum(r, 0.1), 0.016)


def facing(p):
    d, x, z = body(p), np.abs(p[:, 0]), p[:, 2]
    w, f = grid(OPEN, z), grid(FACE, z)
    strip = smax(d - 0.021, np.maximum(x - w - f, w - 0.016 - x), 0.014)
    strip = smax(smax(strip, z - 4.375 + (x - w) * 0.45, 0.014), np.maximum(p[:, 1] - 0.05, -(d + 0.055)), 0.012)
    return np.minimum(strip, sheet(mirror(p), TEAL, 0.0150, 0.42, 0.60))


def shirt(p):
    d, q = body(p), mirror(p)
    s = smax(smax(d + 0.034, q[:, 0] - grid(OPEN, p[:, 2]) - 0.055, 0.020), p[:, 1] - 0.02, 0.020)
    s = s - 0.007 * (1 - smoothstep(-0.004, 0.004, np.maximum(np.abs(p[:, 0]) - 0.040, 4.02 - p[:, 2])))
    s = s + 0.009 * near(q, (0.02, -0.28, 3.20), 0.46) * np.sin(p[:, 2] * 19 + p[:, 0] * 9)
    s = smax(s, -capsule(q, (0, 0.045, 4.47), (0, 0.11, 4.80), 0.172, 0.200), 0.020)
    return np.minimum(s, sheet(q, POLO, 0.0125, 0.18, 0.50))


CUFF = WRI[0] - 0.165


def cuffs(p):
    """Sleeve ends turned back: a wide band, a rolled lip at the hand and the dark of the sleeve inside."""
    q = mirror(p)
    a, r = q[:, 0] - CUFF, np.sqrt((q[:, 1] - WRI[1]) ** 2 + (q[:, 2] - WRI[2]) ** 2)
    d = smax(r - 0.162 + 0.05 * a, np.abs(a) - 0.080, 0.028)
    d = smin(d, np.sqrt((r - 0.142) ** 2 + (a - 0.070) ** 2) - 0.020, 0.018)
    d = smax(d, -smax(r - 0.116, 0.040 - a, 0.02), 0.014)
    tab = np.maximum(np.abs(a + 0.010) - 0.038, np.abs(q[:, 1] - WRI[1]) - 0.080)
    return np.where(q[:, 2] > WRI[2], d - 0.010 * (1 - smoothstep(-0.008, 0.008, tab)), d)


# ── trousers and shoes ───────────────────────────────────────────────────────
def trousers(p):
    q = mirror(p)
    leg = smin(capsule(q, HIP + (-0.030, 0.02, -0.10), KNE, 0.236, 0.180), capsule(q, KNE, ANK + (0, -0.010, 0.10), 0.180, 0.138), 0.10)
    hips = ellipsoid(p, (0, 0.125, 2.80), (0.470, 0.360, 0.420))
    d = smin(hips, leg, 0.12)
    wob = np.sin(q[:, 0] * 10 + q[:, 2] * 6)
    d = d + 0.013 * near(q, KNE, 0.34) * np.sin(q[:, 2] * 27 + wob * 1.3) + 0.014 * near(q, (0.30, -0.10, 2.62), 0.28) * np.sin(q[:, 2] * 22 - q[:, 0] * 14 + wob)
    d = d + 0.017 * near(q, ANK + (0, -0.02, 0.26), 0.28) * np.sin(q[:, 2] * 31 + np.sin(q[:, 0] * 10 + q[:, 1] * 6) * 1.5)
    crease = 0.010 * np.exp(-(((q[:, 0] - 0.342) / 0.020) ** 2)) * (q[:, 1] < 0) * smoothstep(2.5, 2.2, q[:, 2])
    return smax(smax(d - crease, 0.235 - q[:, 2], 0.03), p[:, 2] - 2.78, 0.03)


HEEL, TOE, SOLE = -1.045, -1.555, -1.265


def last(q, r0, r1):
    """Footprint distance in the ground plane: a rounded wedge, wider at the toes, turned slightly out."""
    a, b = np.array([0.305, HEEL]), np.array([0.340, TOE])
    ab, ap = b - a, q[:, :2] - a
    t = np.clip(ap @ ab / (ab @ ab), 0, 1)
    waist = 0.020 * np.sin(np.pi * np.clip(t, 0, 1)) ** 2
    return np.sqrt(((ap - t[:, None] * ab) ** 2).sum(1)) - (r0 + (r1 - r0) * t - waist)


# The throat: a line down the middle of the instep, from the tongue's root towards the toes. INSTEP points out of the shoe there.
THROAT = (np.array([0.312, -1.150, -1.020]), np.array([0.330, -1.400, -1.165]))
INSTEP = norm((0, -0.50, 0.87))
along = lambda t: THROAT[0] * (1 - t) + THROAT[1] * t


def collar(q):
    """The padded rim of the opening: low at the ankle bones, higher at the heel and towards the tongue."""
    a = np.linspace(0, 2 * math.pi, 21)
    ring = np.stack([0.308 + 0.118 * np.sin(a), -1.085 - 0.128 * np.cos(a), -0.985 + 0.040 * np.cos(2 * a) + 0.012 * np.cos(a)], 1)
    return chain(q, ring, [0.033] * 21)


def upper(q):
    d = smin(capsule(q, (0.305, HEEL - 0.005, -1.155), (0.338, TOE + 0.010, -1.215), 0.156, 0.122), capsule(q, (0.31, -1.10, -1.045), (0.325, -1.33, -1.145), 0.135, 0.126), 0.10)
    return smin(d, capsule(q, (0.308, -1.085, -1.08), (0.308, -1.085, -1.005), 0.142, 0.132), 0.05)


def sneaker(p):
    q = mirror(p)
    d = smax(upper(q), -capsule(q, (0.308, -1.085, -1.050), (0.308, -1.085, -0.80), 0.104, 0.112), 0.012)
    d = smin(d, collar(q), 0.012)
    # An open throat for the tongue, then the seam of the toe cap.
    d = smax(d, -capsule(q, along(-0.30) + INSTEP * 0.150, along(1.0) + INSTEP * 0.142, 0.050, 0.040), 0.010)
    d = d + 0.009 * np.exp(-(((q[:, 1] + 1.500 + 3 * (q[:, 0] - 0.335) ** 2) / 0.010) ** 2))
    return smax(d, SOLE + 0.020 - p[:, 2], 0.012)


def tongue(p):
    """A soft slab in the throat. Its top stands clear of the collar and leans away from the shin."""
    q = mirror(p)
    line = [along(1.02) + INSTEP * 0.094, along(0.5) + INSTEP * 0.108, along(0.0) + INSTEP * 0.118, (0.310, -1.236, -0.862)]
    return chain(q, line, [0.040, 0.052, 0.062, 0.060], [INSTEP, INSTEP, INSTEP, norm((0, -0.90, 0.42))], 2.3)


def midsole(p):
    """A cup that carries the shoe: widest near the ground, its upper edge bevelled in towards the upper."""
    q, z = mirror(p), p[:, 2]
    bevel = 0.60 * np.maximum(z - (SOLE - 0.016), 0) + 0.25 * np.maximum(SOLE - 0.048 - z, 0)
    return smax(last(q, 0.171, 0.157) + bevel, np.abs(z - SOLE + 0.018) - 0.043, 0.012)


def sole(p):
    q = mirror(p)
    return smax(last(q, 0.166, 0.152), np.abs(p[:, 2] - SOLE + 0.068) - 0.018, 0.008)


SHOE = np.float32([0.030, 1.362, 1.352])  # where the last stands under this figure's ankle
on_foot = lambda f: (lambda p: f(mirror(p) - SHOE))

# ── hair: modelled round its own skull, then fitted to this one ──────────────
HC, HR = np.array([0, 0.055, 2.445]), np.array([0.452, 0.478, 0.452])
CROWN = norm((0.05, 0.30, 0.95))
rng = np.random.default_rng(37)


def lock(az, z_end, *, sweep=0.0, lift=0.10, flick=0.05, width=0.13, crown=CROWN, flat=2.3, tip=0.26):
    """A strand over the skull from the crown to azimuth `az` (0 = brow, pi = nape), ending at height `z_end`."""
    zn = np.clip((z_end - HC[2]) / HR[2], -0.98, 0.98)
    rho = math.sqrt(1 - zn * zn)
    pts, nrm, rad = [], [], []
    for t in np.linspace(0, 1, 17):
        a = az + sweep * (1 - t) ** 1.4
        end = np.array([math.sin(a) * rho, -math.cos(a) * rho, zn])
        ang = math.acos(np.clip(crown @ end, -1, 1))
        d = (math.sin((1 - t) * ang) * crown + math.sin(t * ang) * end) / max(math.sin(ang), 1e-3)
        r = 1.0 + lift * math.sin(math.pi * min(t * 1.02, 1)) ** 0.7 + flick * max(0.0, t - 0.55) ** 1.5 * 3.4
        pts.append(HC + d * HR * r)
        nrm.append(norm(d / HR))
        grow = min(1.0, 0.50 + 0.95 * t)
        rad.append(width * grow * max(tip, 1 - max(0.0, (t - 0.50) / 0.50) ** 1.9))
    return np.array(pts), np.array(rad), nrm, np.interp(np.linspace(0, 1, 17), [0, 0.6, 1], [flat, flat, 1.25])


# The hair falls from a parting high on his right side and is swept across the forehead to his left.
PART = norm((-0.200, -0.060, 0.985))
TOP = norm(CROWN + PART)  # between the whorl and the parting

LOCKS = []
# Underlayer: close to the head, short over the ears, tapered at the nape.
for az, z, w in [(1.24, 2.285, 0.104), (1.54, 2.235, 0.112), (1.88, 2.140, 0.124), (2.24, 2.050, 0.128), (2.60, 1.990, 0.130), (2.96, 1.960, 0.130)]:
    for s in (1, -1):
        LOCKS.append(lock(s * (az + rng.uniform(-0.04, 0.04)), z + rng.uniform(-0.02, 0.03), sweep=-s * rng.uniform(0.15, 0.40), lift=0.070, flick=rng.uniform(0.00, 0.03), width=w))
# Top layer: long loose sweeps over the crown. They stand up more than the sides, and more on his left, where the wind takes them.
for az, z, sw, fl, w, li in [(1.30, 2.400, -0.95, 0.10, 0.104, 0.165), (1.62, 2.350, -0.85, 0.12, 0.110, 0.150), (2.02, 2.290, -0.70, 0.10, 0.122, 0.150), (2.52, 2.210, -0.50, 0.08, 0.130, 0.155),
                             (-1.34, 2.360, 0.30, 0.02, 0.108, 0.125), (-1.70, 2.300, 0.40, 0.03, 0.116, 0.130), (-2.16, 2.235, 0.50, 0.06, 0.128, 0.140), (-2.66, 2.180, 0.40, 0.07, 0.132, 0.150), (3.10, 2.170, 0.30, 0.06, 0.134, 0.155)]:
    LOCKS.append(lock(az, z, sweep=sw, lift=li, flick=fl, width=w))
# The fringe. On his right of the parting three strands fall straight down; the others all run to his left, long and short in turn, so the
# forehead shows between their points.
for az, z, sw, w, li, fl in [
    (-1.14, 2.275, 0.14, 0.094, 0.125, 0.00), (-0.92, 2.365, 0.10, 0.086, 0.150, 0.00), (-0.72, 2.455, 0.02, 0.072, 0.170, 0.00),
    (-0.36, 2.560, -0.30, 0.074, 0.205, 0.00), (-0.12, 2.480, -0.60, 0.086, 0.212, 0.00), (0.13, 2.520, -0.78, 0.074, 0.222, 0.01), (0.34, 2.440, -0.90, 0.090, 0.214, 0.02),
    (0.58, 2.476, -0.95, 0.078, 0.216, 0.03), (0.78, 2.385, -0.92, 0.092, 0.200, 0.05), (1.02, 2.315, -0.80, 0.092, 0.180, 0.08),
]:
    LOCKS.append(lock(az, z, sweep=sw, lift=li, flick=fl, width=w, crown=PART, flat=2.1, tip=0.10))
# Thin strands over it: they cross the others at a flatter angle and fall into the gaps.
for az, z, sw, w, li, fl, c in [(-0.54, 2.500, -0.10, 0.028, 0.200, 0.02, PART), (-0.25, 2.455, -0.45, 0.030, 0.225, 0.02, PART), (0.02, 2.440, -0.80, 0.030, 0.235, 0.02, PART), (0.24, 2.415, -0.98, 0.032, 0.236, 0.03, PART),
                                (0.47, 2.400, -1.05, 0.034, 0.236, 0.04, PART), (0.69, 2.360, -1.02, 0.036, 0.226, 0.06, PART),
                                # and these stand out from the outline on his left, and a few from the crown
                                (1.10, 2.430, -0.95, 0.044, 0.205, 0.34, PART), (1.30, 2.480, -0.95, 0.046, 0.205, 0.46, PART), (1.52, 2.440, -0.85, 0.044, 0.190, 0.38, PART), (1.78, 2.400, -0.75, 0.046, 0.180, 0.30, CROWN),
                                (-1.26, 2.330, 0.20, 0.036, 0.140, 0.08, PART), (2.34, 2.36, -0.8, 0.050, 0.195, 0.24, CROWN), (-2.3, 2.36, 0.8, 0.050, 0.180, 0.18, CROWN)]:
    LOCKS.append(lock(az, z, sweep=sw, lift=li, flick=fl, width=w, crown=c, flat=1.6, tip=0.10))


H, HO = 0.275, np.array([0, 0.016, 1.0670])  # the head's own unit in metres, and where its origin lies on this body
to_head = lambda v: HO + np.asarray(v, dtype=float) * H


def face(p):
    q = mirror(p)
    d = smin(ellipsoid(p, (0, 0.04, 2.42), (0.43, 0.45, 0.44)), ellipsoid(p, (0, -0.06, 2.17), (0.35, 0.33, 0.29)), 0.16)
    d = smin(d, ellipsoid(q, (0.19, -0.21, 2.14), (0.15, 0.15, 0.15)), 0.14)
    d = smin(d, ellipsoid(p, (0, -0.245, 1.965), (0.13, 0.11, 0.085)), 0.12)
    return smax(d, -ellipsoid(q, (0.165, -0.545, 2.315), (0.135, 0.13, 0.095)), 0.08)


def head(p):
    q = mirror(p)
    d = face(p)
    nose = smin(capsule(p, (0, -0.375, 2.37), (0, -0.445, 2.235), 0.026, 0.044), ellipsoid(q, (0.036, -0.425, 2.222), (0.030, 0.034, 0.026)), 0.03)
    d = smin(d, nose, 0.055)
    ear = smax(ellipsoid(q, (0.435, 0.04, 2.26), (0.060, 0.088, 0.125)), -ellipsoid(q, (0.500, 0.015, 2.265), (0.040, 0.050, 0.080)), 0.03)
    d = smin(d, ear, 0.035)
    # Lips: two soft swells under the drawn mouth line.
    d = smin(d, ellipsoid(p, (0, -0.372, 2.092), (0.066, 0.030, 0.018)), 0.035)
    d = smin(d, ellipsoid(p, (0, -0.366, 2.050), (0.052, 0.030, 0.020)), 0.035)
    return smin(d, capsule(p, (0, 0.05, 1.24), (0, 0.03, 2.02), 0.205, 0.172), 0.07)


def hair(p):
    a = np.arctan2(np.abs(p[:, 0]), -(p[:, 1] - 0.05))
    line = np.interp(a, [0, 0.5, 0.9, 1.25, 1.75, 2.3, math.pi], [2.700, 2.640, 2.490, 2.360, 2.225, 2.050, 1.995])
    d = smax(ellipsoid(p, HC, HR * 1.050), line - p[:, 2], 0.05)
    # Every lock starts on the crown. A smooth cap fills the whorl between their roots, so the top of the head is one clean curve.
    out = (p - HC.astype(np.float32)) / HR.astype(np.float32)
    away = np.arccos(np.clip(out @ TOP.astype(np.float32) / np.maximum(length(out), 1e-4), -1, 1))
    cap = ellipsoid(p, HC, HR * 1.150) + 0.34 * smoothstep(0.16, 0.85, away)
    for pts, rad, nrm, flat in LOCKS:
        lo, hi = pts.min(0) - 0.24, pts.max(0) + 0.24
        near = np.all((p > lo) & (p < hi), 1)
        if near.any():
            d[near] = smin(d[near], ribbon(p[near], pts, rad, nrm, flat, 0.0062, 2.6), 0.008)
    return smin(d, cap, 0.070)


hair_proxy = lambda p: smax(ellipsoid(p, HC, HR * 1.10), np.interp(np.arctan2(np.abs(p[:, 0]), -(p[:, 1] - 0.05)), [0, 0.6, 1.1, 1.6, math.pi], [2.56, 2.47, 2.33, 2.20, 1.95]) - p[:, 2], 0.05)


def blush(p, n, rgb):
    """Warmth where blood sits close to the skin: cheeks, nose, ears, lips."""
    q = mirror(p)
    warm = 0.55 * near(q, (0.235, -0.33, 2.155), 0.105) + 0.42 * near(q, (0, -0.47, 2.23), 0.065) + 0.55 * near(q, (0.47, 0.03, 2.27), 0.10)
    lips = near(q, (0, -0.385, 2.095), 0.040) * 0.5 + near(q, (0, -0.38, 2.050), 0.046) * 0.75
    warm, lips = np.clip(warm, 0, 1)[:, None], np.clip(lips, 0, 1)[:, None]
    rgb = rgb * (1 - warm) + rgb * np.array([1.0, 0.70, 0.62]) * warm
    return rgb * (1 - lips) + rgb * np.array([0.86, 0.50, 0.47]) * lips


def neck_weights(p):
    z = p[:, 2]
    up, mid = smoothstep(1.78, 1.98, z), smoothstep(1.46, 1.70, z)
    return {"Head": up, "neck_01": mid * (1 - up), "spine_03": (1 - mid) * (1 - up)}


def sheen(p, n, rgb):
    r = length((p - HC.astype(np.float32)) / HR.astype(np.float32))
    return rgb * (0.60 + 0.70 * smoothstep(1.03, 1.24, r))[:, None]


# ── weights: which bones carry a piece of cloth ──────────────────────────────
def spine(z):
    """Pelvis to neck by height, each change spread over a hand's breadth."""
    at = [(J["spine_01"][2] - 0.05, "pelvis", "spine_01"), (J["spine_02"][2], "spine_01", "spine_02"), (J["spine_03"][2], "spine_02", "spine_03")]
    w = {"pelvis": np.ones(len(z))}
    for h, low, up in at:
        t = smoothstep(h - 0.20, h + 0.20, z)
        w[up] = w[low] * t
        w[low] = w[low] * (1 - t)
    return w


def upper_weights(p):
    x, left = np.abs(p[:, 0]), p[:, 0] >= 0
    w = spine(p[:, 2])
    # Below the armpit the side of the jacket stays with the chest; above it the sleeve takes over across the shoulder.
    start = np.interp(p[:, 2], [3.95, 4.20, 4.45], [0.64, 0.52, 0.40])
    arm = smoothstep(start, start + 0.34, x)
    cla = smoothstep(0.16, 0.46, x) * smoothstep(4.00, 4.36, p[:, 2]) * (1 - arm) * 0.75
    fore = smoothstep(ELB[0] - 0.17, ELB[0] + 0.17, x)
    w = {b: v * (1 - arm - cla) for b, v in w.items()}
    # The hem rides on the hips but gives way to a leg that swings out or up.
    give = smoothstep(2.98, 2.50, p[:, 2]) * smoothstep(0.04, 0.34, x) * 0.55
    w["pelvis"] = w["pelvis"] * (1 - give)
    for s, on in (("l", left), ("r", ~left)):
        w[f"thigh_{s}"] = (1 - arm) * give * on
    for s, on in (("l", left), ("r", ~left)):
        w[f"clavicle_{s}"], w[f"upperarm_{s}"], w[f"lowerarm_{s}"] = cla * on, arm * (1 - fore) * on, arm * fore * on
    return w


def lower_weights(p):
    x = p[:, 0]
    thigh = smoothstep(3.00, 2.58, p[:, 2] + 0.30 * np.maximum(0.14 - np.abs(x), 0))
    calf = smoothstep(KNE[2] + 0.17, KNE[2] - 0.17, p[:, 2])
    left = smoothstep(-0.07, 0.07, x)
    w = {"pelvis": 1 - thigh}
    for s, on in (("l", left), ("r", 1 - left)):
        w[f"thigh_{s}"], w[f"calf_{s}"] = thigh * (1 - calf) * on, thigh * calf * on
    return w


def foot_weights(p):
    left, ball = p[:, 0] >= 0, smoothstep(BALL[1] + 0.10, BALL[1] - 0.10, p[:, 1])
    return {f"{b}_{s}": (w * on) for s, on in (("l", left), ("r", ~left)) for b, w in (("foot", 1 - ball), ("ball", ball))}


only = lambda b: (lambda p: {b: np.ones(len(p))})
wrist = lambda p: {"lowerarm_l": (p[:, 0] >= 0).astype(float), "lowerarm_r": (p[:, 0] < 0).astype(float)}


def tinted(shadow, floor=0.0, extra=None):
    dark = srgb(shadow)

    def paint(p, n, ao):
        a = np.clip(floor + (1 - floor) * ao, 0, 1)[:, None]
        rgb = dark * (1 - a) + a
        return extra(p, n, rgb) if extra else rgb
    return paint


M = {
    "jacket": k.material("Jacket", "#1c1f24", 0.62), "facing": k.material("Facing", "#1f9ab8", 0.66), "shirt": k.material("Shirt", "#f3f1ec", 0.86), "trousers": k.material("Trousers", "#20242a", 0.90),
    "sneaker": k.material("Sneaker", "#f1efe9", 0.60), "midsole": k.material("Midsole", "#dedad0", 0.70), "sole": k.material("Sole", "#1b1c1d", 0.78), "tongue": k.material("Tongue", "#cfcabf", 0.85), "lace": k.material("Lace", "#ffffff", 0.7),
    "skin": k.material("Skin", "#c89674", 0.58), "detail": k.material("FaceDetail", "#ffffff", 0.55), "eye": k.material("Eyes", "#ffffff", 0.16), "brow": k.material("Brows", "#17120f", 0.75),
    "hair": k.material("Hair", "#181a1f", 0.74), "trim": k.material("Trims", "#ffffff", 0.42), "patch": k.material("Patches", "#ffffff", 0.80, vertex_color=False),
}
neck_proxy = lambda p: capsule(p, (0, 0.12, 4.3), (0, 0.06, 4.9), 0.20, 0.20)
worn = lambda p: np.minimum(np.minimum(jacket(p), facing(p)), np.minimum(shirt(p), neck_proxy(p)))
dressed = lambda p: np.minimum(worn(p), trousers(p))
feet = lambda p: np.minimum(np.minimum(on_foot(sneaker)(p), on_foot(midsole)(p)), np.minimum(trousers(p), p[:, 2]))
parts = [
    Part("Jacket", jacket, (-2.20, -0.62, 2.30), (2.20, 0.82, 4.84), 0.0200, 5300, M["jacket"], scene=dressed, color=tinted("#3a3d44", 0.10), weights=upper_weights),
    Part("Facing", facing, (-0.66, -0.62, 2.30), (0.66, 0.70, 4.92), 0.0125, 3000, M["facing"], scene=dressed, color=tinted("#3f5a66", 0.16), weights=upper_weights, reach=0.24),
    Part("Shirt", shirt, (-0.46, -0.60, 2.30), (0.46, 0.52, 4.84), 0.0145, 1300, M["shirt"], scene=dressed, color=tinted("#77736a", 0.12), weights=upper_weights, reach=0.26),
    Part("Cuffs", cuffs, (-2.16, -0.06, 4.12), (2.16, 0.46, 4.62), 0.0120, 1300, M["facing"], scene=lambda p: np.minimum(cuffs(p), jacket(p)), color=tinted("#3f5a66", 0.20), weights=wrist, reach=0.16),
    Part("Trousers", trousers, (-0.70, -0.40, 0.16), (0.70, 0.62, 2.84), 0.0220, 3400, M["trousers"], scene=dressed, color=tinted("#2c2f36", 0.10), weights=lower_weights),
    Part("Sneakers", on_foot(sneaker), (-0.62, -0.44, -0.02), (0.62, 0.62, 0.66), 0.0120, 2500, M["sneaker"], scene=feet, color=tinted("#7a756a", 0.10), weights=foot_weights, reach=0.22),
    Part("Midsoles", on_foot(midsole), (-0.62, -0.44, -0.06), (0.62, 0.62, 0.20), 0.0110, 800, M["midsole"], scene=feet, color=tinted("#6a6356", 0.25), weights=foot_weights, reach=0.2),
    Part("Soles", on_foot(sole), (-0.62, -0.44, -0.08), (0.62, 0.62, 0.10), 0.0130, 220, M["sole"], weights=foot_weights),
    Part("Tongues", on_foot(tongue), (-0.52, -0.20, 0.10), (0.52, 0.42, 0.70), 0.0120, 380, M["tongue"], scene=feet, color=tinted("#6a655a", 0.10), weights=foot_weights, reach=0.12),
]
if LITE:
    for q in parts:
        q.target = int(q.target * 0.30)
obs = k.build_parts(parts, U, cache=None if "--fresh" in ARGS else os.path.join(TMP, "cache"))
locks = [Part("Face", head, (-0.62, -0.60, 1.16), (0.62, 0.56, 2.92), 0.0165, 3600, M["skin"], scene=lambda p: np.minimum(head(p), hair(p)), color=tinted("#8a4a38", 0.12, blush), weights=neck_weights, reach=0.30),
         Part("Hair", hair, (-0.84, -0.74, 1.78), (0.84, 0.84, 3.16), 0.0140, 5600, M["hair"], scene=lambda p: np.minimum(hair(p), head(p)), color=tinted("#050506", 0.0, sheen), weights=only("Head"), reach=0.16)]
if LITE:
    locks[0].target, locks[1].target = 1700, 2900
obs.update(k.build_parts(locks, 1.0, cache=None if "--fresh" in ARGS else os.path.join(TMP, "cache")))
for name in ("Face", "Hair"):
    me = obs[name].data
    me.vertices.foreach_set("co", to_head(coords(obs[name])).ravel())
    me.update()
print(f"PARTS {time.time() - t0:.1f}s", {n: len(o.data.polygons) for n, o in obs.items()})


# ── small things on the cloth ────────────────────────────────────────────────
def tube(points, radii, sides=8, squash=None):
    """Swept tube with closed tips. `squash` is a (normal, factor) pair per point, to press it flat on a surface."""
    pts = np.asarray(points, dtype=np.float64)
    verts, normals, faces = [], [], []
    for i, c in enumerate(pts):
        t = norm(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        n = squash[i][0] if squash else norm(np.cross(t, (0.31, 0.2, 0.93)))
        n = norm(n - t * (n @ t))
        b = np.cross(t, n)
        for j in range(sides):
            a = 2 * math.pi * j / sides
            f = squash[i][1] if squash else 1
            verts.append(c + (n * math.cos(a) * f + b * math.sin(a)) * radii[i])
            normals.append(norm(n * math.cos(a) / f + b * math.sin(a)))
    m = len(pts)
    for i in range(m - 1):
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((i * sides + j, i * sides + j2, (i + 1) * sides + j2, (i + 1) * sides + j))
    faces += [tuple(range(sides - 1, -1, -1)), tuple((m - 1) * sides + j for j in range(sides))]
    return np.array(verts), np.array(normals), faces


def on_front(xs, zs, f, off=0.0):
    p = np.stack([np.asarray(xs, dtype=np.float32), np.full(len(xs), -0.95, dtype=np.float32), np.asarray(zs, dtype=np.float32)], 1)
    for _ in range(50):
        p[:, 1] += f(p) * 0.8
    n = k.gradient(f, p)
    n = n / length(n)[:, None]
    return [(a.astype(np.float64) + b * off, b.astype(np.float64)) for a, b in zip(p, n)]


def onto(starts, way, f, off):
    """Slides points along `way` until they meet the field; returns them `off` above it, with the normals there."""
    p, way = np.asarray(starts, dtype=np.float32), np.asarray(way, dtype=np.float32)
    for _ in range(40):
        p = p + way * f(p)[:, None] * 0.8
    n = k.gradient(f, p)
    n = n / length(n)[:, None]
    return [(a.astype(np.float64) + b * o, b.astype(np.float64)) for a, b, o in zip(p, n, np.broadcast_to(off, len(p)))]


def stud(c, n, r, high=1.0):
    """A snap: a flat dome with a smaller one on it."""
    v0, n0, f0 = tube([c - n * 0.004, c + n * 0.006 * high, c + n * 0.010 * high], [r, r, r * 0.74], 6 if LITE else 9)
    v1, n1, f1 = tube([c + n * 0.009 * high, c + n * 0.0125 * high], [r * 0.50, r * 0.40], 4 if LITE else 6)
    return np.concatenate([v0, v1]), np.concatenate([n0, n1]), list(f0) + [tuple(i + len(v0) for i in q) for q in f1]


def oblong(half_w, half_h, corner=0.012):
    def place(cells):
        nx, ny = cells
        xs = np.concatenate([[-1.0], np.linspace(-0.955, 0.955, nx - 1), [1.0]])
        ys = np.concatenate([[-1.0], np.linspace(-0.955, 0.955, ny - 1), [1.0]])
        pts, uv, rim = [], [], []
        for b in ys:
            for a in xs:
                pts.append((a * half_w, b * half_h)); uv.append((a * 0.5 + 0.5, b * 0.5 + 0.5)); rim.append(max(abs(a), abs(b)) > 0.99)
        return pts, uv, np.array(rim)
    return place


def round_(radius):
    def place(cells):
        rings, sides = cells
        pts, uv, rim = [(0, 0)], [(0.5, 0.5)], [False]
        for i in range(1, rings + 1):
            r = 0.955 * i / (rings - 1) if i < rings else 1.0
            for j in range(sides):
                a = 2 * math.pi * j / sides
                pts.append((r * radius * math.sin(a), r * radius * math.cos(a))); uv.append((0.5 + 0.5 * r * math.sin(a), 0.5 + 0.5 * r * math.cos(a))); rim.append(i == rings)
        return pts, uv, np.array(rim)
    return place


def merge(name, chunks, mat):
    verts, normals, faces, colors, at = [], [], [], [], 0
    for (v, n, f), c in chunks:
        verts.append(v); normals.append(n); colors.append(np.repeat(np.asarray(c, dtype=float)[None], len(v), 0))
        faces += [tuple(i + at for i in q) for q in f]
        at += len(v)
    me = bpy.data.meshes.new(name)
    v = np.concatenate(verts)
    me.from_pydata((v * U).tolist(), [], faces)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    k.dress(ob, v * U, np.concatenate(normals), np.concatenate(colors), mat, None)
    return ob, v


SNAP, ZIP, BUTTON = srgb("#141619"), srgb("#0d0f11"), srgb("#cfcabd")
outer = lambda p: np.minimum(jacket(p), facing(p))
trims, hosts, anchors = [], [], []


def trim(chunk, color, host, anchor):
    trims.append((chunk, color))
    hosts.extend([host] * len(chunk[0]))
    anchors.append(np.repeat(np.asarray(anchor)[None], len(chunk[0]), 0) if np.ndim(anchor) == 1 else anchor)


lead = lambda z, share: float(np.interp(z, *OPEN) + np.interp(z, *FACE) * share)
for s in (1, -1):
    for z in (4.20, 3.98, 3.70, 3.38, 3.03, 2.66):
        (c, n), = on_front([s * lead(z, 0.46)], [z], outer)
        trim(stud(c, n, 0.0215), SNAP, "Facing", c)
    zs = np.linspace(4.22, 2.46, 16 if LITE else 48)
    pts = [r[0] for r in on_front([s * (lead(z, 1.0) + 0.006) for z in zs], zs, outer, 0.003)]
    trim(tube(pts, [0.0064 if i % 2 else 0.0102 for i in range(len(pts))], 3 if LITE else 5), ZIP, "Jacket", np.repeat(np.array(pts), 3 if LITE else 5, 0))
    c = np.array([s * (CUFF - 0.012), WRI[1], WRI[2] + 0.172])
    trim(stud(c, np.array([0, 0, 1.0]), 0.021), SNAP, "Cuffs", c)
for z in (4.20, 4.06):
    (c, n), = on_front([0.0], [z], shirt)
    trim(stud(c, n, 0.0125, 0.7), BUTTON, "Shirt", c)
obs["Trims"], _ = merge("Trims", trims, M["trim"])
riders = {"Trims": (np.array(hosts), np.concatenate(anchors))}

# Laces, measured on the finished shoe.
shoe = lambda p: np.minimum(on_foot(sneaker)(p), on_foot(tongue)(p))
bars = []
for s in (1, -1):
    for t in (0.10, 0.36, 0.62, 0.88):
        across = np.linspace(-1, 1, 5 if LITE else 9)
        row = onto([(along(t) + SHOE + INSTEP * 0.30 + np.array([u * (0.094 - t * 0.014), 0.016 * u * u, 0])) for u in across], -INSTEP, shoe, 0.012 - 0.018 * np.abs(across) ** 6)
        flip = np.array([s, 1, 1])
        v, n, f = tube([r[0] * flip for r in row], [0.0115] + [0.0150] * (len(across) - 2) + [0.0115], 4 if LITE else 6, [(r[1] * flip, 0.70) for r in row])
        bars.append(((v, n, f), (1, 1, 1)))
obs["Laces"], lv = merge("Laces", bars, M["lace"])
for b, w in foot_weights(lv).items():
    g = obs["Laces"].vertex_groups.new(name=b)
    for i in np.nonzero(w > 0.004)[0]:
        g.add([int(i)], float(w[i]), "REPLACE")

# The patches: HIMASIKA ITS on the left of the chest, the crest on the right upper arm.
patch_file = os.path.join(TMP, "patches.png")
subprocess.run(["python3", os.path.join(HERE, "patch_art.py"), patch_file], check=True)


def patch(c, n, up, cells, place, uv_of):
    up = norm(up - n * (up @ n))
    across = np.cross(up, n)
    pts, uv, rim = place(cells)
    out = onto(np.array([c + n * 0.26 + across * a + up * b for a, b in pts]), -n, jacket, np.where(rim, 0.0015, 0.0100))
    return [q[0] for q in out], [q[1] for q in out], [uv_of(*u) for u in uv]


(c0, _), = on_front([0.405], [3.905], jacket)
n0 = norm(k.gradient(jacket, np.float32([c0]), 3e-2)[0])
cp, cn, cu = patch(c0, n0, np.array([0.03, 0, 1.0]), (9, 9), oblong(0.112, 0.114), lambda u, v: (0.5 * u, v))
cf = [(j * 10 + i, j * 10 + i + 1, (j + 1) * 10 + i + 1, (j + 1) * 10 + i) for j in range(9) for i in range(9)]
out = norm((0, -0.62, 0.78))
ap, an, au = patch(np.array([-(SHO[0] + 0.40), SHO[1], SHO[2]]) + out * 0.10, out, np.array([1.0, 0, 0]), (5, 28), round_(0.118), lambda u, v: (0.5 + 0.5 * u, v))
b0 = len(cp)
af = [(b0, b0 + 1 + (j + 1) % 28, b0 + 1 + j) for j in range(28)] + [(b0 + 1 + i * 28 + j, b0 + 1 + i * 28 + (j + 1) % 28, b0 + 1 + (i + 1) * 28 + (j + 1) % 28, b0 + 1 + (i + 1) * 28 + j) for i in range(4) for j in range(28)]
v, n = np.array(cp + ap), np.array(cn + an)
faces = [q if np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]) @ n[q[0]] > 0 else q[::-1] for q in cf + af]
obs["Patches"], _ = merge("Patches", [((v, n, faces), (1, 1, 1))], M["patch"])
layer = obs["Patches"].data.uv_layers.new(name="UVMap")
for loop in obs["Patches"].data.loops:
    layer.data[loop.index].uv = (cu + au)[loop.vertex_index]
riders["Patches"] = (np.array(["Jacket"] * len(v)), v)


def picture(mat, path, socket="Base Color", raw=False):
    nt = mat.node_tree
    bsdf = next(q for q in nt.nodes if q.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path)
    if raw:
        tex.image.colorspace_settings.name = "Non-Color"
        bend = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tex.outputs["Color"], bend.inputs["Color"])
        nt.links.new(bend.outputs["Normal"], bsdf.inputs["Normal"])
    else:
        nt.links.new(tex.outputs["Color"], bsdf.inputs[socket])


picture(M["patch"], patch_file)
for name, (host_of, anchor) in riders.items():
    ob, bones = obs[name], {}
    for host in np.unique(host_of):
        me_ = coords(obs[host]) / U
        names = [g.name for g in obs[host].vertex_groups]
        w_ = np.zeros((len(me_), len(names)))
        for vert in obs[host].data.vertices:
            for g in vert.groups:
                w_[vert.index, g.group] = g.weight
        w_ /= np.maximum(w_.sum(1, keepdims=True), 1e-9)
        ids = np.nonzero(host_of == host)[0]
        gap = np.linalg.norm(anchor[ids][:, None].astype(np.float32) - me_[None], axis=2)
        idx = np.argsort(gap, 1)[:, :5]
        share = 1 / (np.take_along_axis(gap, idx, 1) + 0.004) ** 2
        share /= share.sum(1, keepdims=True)
        for i, b in enumerate(names):
            bones.setdefault(b, np.zeros(len(host_of)))[ids] = (w_[idx, i] * share).sum(1)
    kept = np.stack(list(bones.values()), 1)
    kept[kept < np.sort(kept, 1)[:, -4][:, None]] = 0
    kept /= kept.sum(1, keepdims=True)
    for i, b in enumerate(bones):
        g = ob.vertex_groups.new(name=b)
        for j in np.nonzero(kept[:, i] > 0.004)[0]:
            g.add([int(j)], float(kept[j, i]), "REPLACE")

# ── the face: eyes, lashes, brows, mouth. Every expression is the same mesh again, moved ──
SIDES = 5 if LITE else 7


def face_front(xs, zs, off=0.0):
    return on_front(xs, zs, head, off)


EYE_X, EYE_Z = 0.166, 2.292
INK, LIP = srgb("#17120f"), srgb("#7d3f35")
LASH_X, LASH_Z = np.linspace(-0.066, 0.078, 9), np.array([0.040, 0.064, 0.079, 0.087, 0.088, 0.083, 0.070, 0.050, 0.032])


def features(grin=0.0, shut=0.0):
    """Lashes and mouth. `grin` widens the smile, `shut` lowers the lashes into a closed, smiling eye."""
    chunks = []
    for s in (1, -1):
        high = LASH_Z * (1 - shut) + (0.55 * LASH_Z - 0.052) * shut
        lash = face_front(s * (EYE_X + LASH_X), EYE_Z + high, 0.007)
        chunks.append((tube([r[0] for r in lash], [0.004, 0.009, 0.011, 0.012, 0.0125, 0.0125, 0.012, 0.010, 0.004], SIDES, [(r[1], 0.8) for r in lash]), INK))
    t = np.linspace(-1, 1, 13)
    smile = face_front((0.096 + grin * 0.034) * t, 2.068 + (0.027 + grin * 0.030) * t ** 2 - grin * 0.008 + 0.004 * t, 0.001 + grin * 0.002)
    fat = np.array([0.0035, 0.006, 0.0075, 0.008, 0.008, 0.0078, 0.0076, 0.0078, 0.008, 0.008, 0.0075, 0.006, 0.0035]) * (1 + grin * 0.45)
    chunks.append((tube([r[0] for r in smile], fat, SIDES, [(r[1], 0.7) for r in smile]), LIP))
    return chunks


def brow_pair(up=0.0, inner=0.0):
    """A brow is thick at its root and thin at its tail. `up` lifts it, `inner` lowers its root towards the nose."""
    chunks = []
    for s in (1, -1):
        x = np.linspace(0.078, 0.272, 11)
        z = 2.436 + np.array([-0.006, 0.003, 0.010, 0.016, 0.020, 0.022, 0.021, 0.017, 0.010, 0.000, -0.012]) + up * 0.040 - inner * np.linspace(0.034, -0.012, 11)
        row = face_front(s * (x - inner * 0.012), z, 0.006)
        chunks.append((tube([r[0] for r in row], [0.009, 0.018, 0.022, 0.024, 0.0235, 0.022, 0.020, 0.0175, 0.0145, 0.010, 0.004], SIDES + 1, [(r[1], 0.60) for r in row]), (1, 1, 1)))
    return chunks


def ball(center, normal, size, seg):
    """A flattened sphere lying on the face."""
    n = norm(normal)
    up = norm(np.array([0, 0, 1]) - n * n[2])
    side = np.cross(n, up)
    a, b = np.linspace(0, 2 * math.pi, seg, endpoint=False), np.linspace(0, math.pi, seg // 2 + 1)
    unit = np.array([[math.sin(t) * math.cos(u), math.cos(t), math.sin(t) * math.sin(u)] for t in b for u in a])  # its pole looks out of the face
    v = np.asarray(center) + unit[:, :1] * size[0] * side + unit[:, 1:2] * size[1] * n + unit[:, 2:] * size[2] * up
    m = unit[:, :1] / size[0] * side + unit[:, 1:2] / size[1] * n + unit[:, 2:] / size[2] * up
    m = m / np.linalg.norm(m, axis=1, keepdims=True)
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(b) - 1) for j in range(seg)]
    f = [q for q in f]
    if np.cross(v[f[seg * 2][1]] - v[f[seg * 2][0]], v[f[seg * 2][2]] - v[f[seg * 2][0]]) @ m[f[seg * 2][0]] < 0:
        f = [q[::-1] for q in f]
    return v, m, f


def eye_pair(shut=0.0, across=0.0, high=0.0):
    """White, dark and two glints per eye. A glance slides all but the white; a blink flattens them into the head."""
    big, small = (10, 6) if LITE else (16, 8)
    chunks = []
    for s in (1, -1):
        (c, n), = face_front([s * EYE_X], [EYE_Z], -0.004)
        n = norm(n * np.array([0.8, 1, 0.5]))
        flat = np.array([1, 1, 1 - 0.94 * shut])
        sink = -n * 0.075 * shut + np.array([0, 0, -0.030 * shut])
        right = norm(np.cross((0, 0, 1), n)) * -1
        look = right * across * 0.0155 + np.array([0, 0, 1]) * high * 0.0120
        chunks += [
            (ball(c - n * 0.003 + sink, n, np.array([0.0685, 0.0215, 0.0800]) * flat, big), srgb("#f3eee4")),
            (ball(c + n * 0.0035 + sink + look, n, np.array([0.0500, 0.0245, 0.0665]) * flat, big), srgb("#120d0b")),
            (ball(c + n * 0.0255 + sink + look + np.array([-0.016, 0, 0.026 * flat[2]]), n, np.array([0.0125, 0.006, 0.0155]) * flat, small), (1, 1, 1)),
            (ball(c + n * 0.0245 + sink + look + np.array([0.017, 0, -0.027 * flat[2]]), n, np.array([0.007, 0.004, 0.008]) * flat, small), (1, 1, 1)),
        ]
    return chunks


def on_head(name, make, mat, keys):
    """A mesh of the face with its expressions: {name: arguments for `make`}."""
    calm = make()
    ob, v = merge(name, calm, mat)
    put(ob, to_head(v))
    ob.vertex_groups.new(name="Head").add(list(range(len(v))), 1.0, "REPLACE")
    moves = {}
    for key, how in keys.items():
        dp = (np.concatenate([c[0][0] for c in make(**how)]) - v) * H
        moves[key] = (dp, np.zeros_like(dp), np.linalg.norm(dp, axis=1) > 2e-5)
    return ob, moves


morphs = {}
obs["Features"], morphs["Features"] = on_head("Features", features, M["detail"], {"Smile": dict(grin=1.0), "Blink": dict(shut=1.0)})
obs["Brows"], morphs["Brows"] = on_head("Brows", brow_pair, M["brow"], {"BrowUp": dict(up=1.0), "BrowDown": dict(inner=1.0)})
obs["Eyes"], morphs["Eyes"] = on_head("Eyes", eye_pair, M["eye"], {"Blink": dict(shut=1.0), "LookX": dict(across=1.0), "LookY": dict(high=1.0)})

# The hands take the colour of the face.
me = skin.data
me.materials.clear(); me.materials.append(M["skin"])
for layer in list(me.uv_layers):
    me.uv_layers.remove(layer)
for a in list(me.color_attributes):
    me.color_attributes.remove(a)
k.paint(me, np.ones((len(me.vertices), 3)) * 0.97)
skin.name = me.name = "Hands"
obs["Hands"] = skin
cut = skin.modifiers.new("Fewer", "DECIMATE")
cut.ratio = 0.32 if LITE else 0.62
bpy.context.view_layer.objects.active = skin
bpy.ops.object.modifier_move_to_index(modifier="Fewer", index=0)
bpy.ops.object.modifier_apply(modifier="Fewer")

for ob in obs.values():
    if ob.name != "Hands":
        ob.parent = rig
        ob.modifiers.new("Rig", "ARMATURE").object = rig

everything = [rig, *obs.values()]
bpy.context.view_layer.update()
for ob in obs.values():  # the exporter and the repacker both read plain local coordinates
    w = coords(ob)
    ob.matrix_world = rig.matrix_world
    bpy.context.view_layer.update()
    put(ob, w)
print("GLB bytes, plain -> packed:", k.export_glb(OUT, everything, morphs=morphs, half=True))
for name, keys in morphs.items():  # for the previews only
    ob = obs[name]
    co = coords(ob)
    ob.shape_key_add(name="Basis")
    for key, (dp, _, _) in keys.items():
        made = ob.shape_key_add(name=key)
        made.data.foreach_set("co", (co + dp).astype(np.float32).ravel())
        made.value = 0
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, "actor-lite.blend" if LITE else "actor.blend"))
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs.values()}
print(f"ACTOR {os.path.getsize(OUT) / 1048576:.2f} MB, {sum(tris.values())} tris {tris}, {time.time() - t0:.1f}s")
