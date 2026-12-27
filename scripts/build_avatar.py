"""public/models/muhammad-avatar.glb: a warm vinyl figurine of Muhammad that stands, sits, floats and conducts.

    blender --background --python scripts/build_avatar.py                 build, export, render the four poses
    blender --background --python scripts/build_avatar.py -- --quick      the same with small, quick previews

Units: one head is about 1. The character faces -Y (three.js +Z), its left hand is +X, the seat is z = 0 and the soles
stand at z = FLOOR. Everything is scaled by S at the end. Bones all share one orientation, which makes rotation.x a nod,
.y a turn and .z a tilt for every joint in three.js.

The body is modelled standing, arms a little away from it. Each chapter's pose lives in avatar_poses.py as joint
directions. Plain skinning pinches a hip or a knee at 90 degrees, so the same distance field is evaluated again with the
limbs in place and every cloth vertex is moved onto it: those moves are stored as morph targets, one set per pose. The
poses themselves are stored as one-frame glTF animations.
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

import avatar_poses as rig  # noqa: E402
import laptop_kit  # noqa: E402
import plinth_kit  # noqa: E402
import sdf_kit as k  # noqa: E402
from sdf_kit import Part, bezier, capsule, chain, ellipsoid, length, ribbon, round_box, smax, smin, smoothstep, soft_weights, srgb, union, v3  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TMP = os.path.join(HERE, ".tmp")
OUT = os.path.join(HERE, "..", "public", "models", "muhammad-avatar.glb")
BLEND = os.path.join(TMP, "avatar.blend")
S = 0.415

RENDERS = rig.RENDERS

if "--view" in ARGS:  # child process: one pose of the finished figure
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    rig.render(ARGS[ARGS.index("--view") + 1], TMP, S, draft="--draft" in ARGS)
    sys.exit(0)

t0 = time.time()
k.clear_scene()

# ── joints ───────────────────────────────────────────────────────────────────
HIP, KNEE, ANKLE = rig.HIP, rig.KNEE, rig.ANKLE
SHOULDER, ELBOW, WRIST = rig.SHOULDER, rig.ELBOW, rig.WRIST
mirror = lambda p: np.concatenate([np.abs(p[:, :1]), p[:, 1:]], 1)
local = rig.local


# ── skin ─────────────────────────────────────────────────────────────────────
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
    return smin(d, capsule(p, (0, 0.05, 1.50), (0, 0.03, 2.02), 0.185, 0.170), 0.07)


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


# Left hand (+X), open and relaxed. The thumb is on the inside, D runs along the fingers, UP is the back of the hand.
W, D, UP, LAT = rig.W, rig.D, rig.UP, rig.LAT
FINGERS, THUMB = rig.FINGERS, rig.THUMB


def hand(q):
    d = chain(q, [W - D * 0.10, W + D * 0.03, W + D * 0.17], [0.074, 0.078, 0.092], [UP, UP, UP], 1.55)
    for off in (-0.055, 0.050):
        d = smin(d, capsule(q, W + D * 0.05 + LAT * off * 0.5, W + D * 0.20 + LAT * off, 0.060, 0.056, UP, 1.35), 0.04)
    d = smin(d, chain(q, *THUMB), 0.045)
    fingers = [chain(q, *f) for f in FINGERS.values()]
    return smin(d, union(fingers, 0.011), 0.026)


hands = lambda p: hand(mirror(p))


# ── the Jahim HIMASIKA ITS: an open windbreaker with a teal facing, over a white polo ──
def torso(p):
    # Cut straight: the cloth hangs from the chest and keeps its width down to the hem instead of tapering into it.
    d = smin(ellipsoid(p, (0, 0.04, 0.66), (0.580, 0.462, 0.640)), ellipsoid(p, (0, 0.01, 1.18), (0.560, 0.430, 0.560)), 0.22)
    return smin(d, capsule(p, (-0.40, 0.03, 1.43), (0.40, 0.03, 1.43), 0.255, 0.255), 0.18)


upper_arm = lambda q: capsule(q, SHOULDER, ELBOW, 0.245, 0.195)
forearm = lambda q: capsule(q, ELBOW, np.array(ELBOW) * 0.10 + W * 0.90, 0.195, 0.150)
near = lambda q, c, r: np.exp(-np.einsum("ij,ij->i", q - c, q - c) / (r * r))


def bend(joint, a, b):
    """Inside of a joint: the unit vector into the crook, and how far it is bent (0 straight, 1 at a right angle)."""
    u = norm(np.subtract(a, joint)) + norm(np.subtract(b, joint))
    n = np.linalg.norm(u)
    return (u / max(n, 1e-6)).astype(np.float32), float(min(1.0, n / math.sqrt(2)))


def meet(a, b, k, own=None):
    """Smooth union. For a vertex that is being fitted, `own` = (share, first): away from the joint it only knows the limb
    it belongs to, so an arm resting against the hip never drags the hip's cloth along."""
    d = smin(a, b, k)
    return d if own is None else own[0] * d + (1 - own[0]) * np.where(own[1], a, b)


def raised(st, side):
    """How far a thigh is up: 0 standing, 1 seated."""
    h, knee = rig.joints(st, side, "Leg", "Shin")
    return bend(h, knee, h + rig.turn(st, "Torso")[:, 2])[1]


# Half the width of the open front, and how wide the teal facing beside it is, by height. The facing flares into a lapel at the top.
OPEN = ([0.10, 0.32, 0.72, 1.12, 1.38, 1.62], [0.082, 0.088, 0.112, 0.146, 0.196, 0.230])
FACE = ([0.10, 0.60, 1.05, 1.30, 1.42, 1.50], [0.052, 0.060, 0.076, 0.104, 0.128, 0.100])
at_height = lambda table, z: np.interp(z, *table).astype(np.float32)


def shell(st, p):
    """The jacket's body before anything is cut into it: distance, the point in the torso's frame, and how far it is from the middle."""
    t, q = local(st, "Torso", p), mirror(local(st, "Torso", p))
    wob = 0.5 * np.sin(q[:, 0] * 9 + q[:, 2] * 7) + 0.5 * np.sin(q[:, 1] * 11 - q[:, 2] * 5)
    d = torso(t)
    # Thin windbreaker cloth: a few long folds from the armpits and across the belly.
    d = d + 0.015 * near(q, v3(0.47, -0.18, 1.14), 0.25) * np.sin((q[:, 0] * 0.8 + q[:, 2] * 0.7) * 27 + wob)
    d = d + 0.017 * near(q, v3(0.40, -0.26, 0.50), 0.28) * np.sin(q[:, 2] * 25 + np.cos(q[:, 0] * 4.0) * 2.2 + wob * 0.8)
    d = d + 0.011 * near(q, v3(0.42, 0.12, 0.62), 0.30) * np.sin(q[:, 2] * 27 + q[:, 1] * 6 + wob)
    # A slanted welt pocket on either side: one pressed line.
    welt = np.abs((q[:, 0] - 0.375) * 0.94 + (q[:, 2] - 0.60) * 0.34) + 0.35 * np.maximum(np.abs(q[:, 2] - 0.60) - 0.135, 0)
    d = d + 0.013 * np.exp(-((welt / 0.013) ** 2)) * (t[:, 1] < 0)
    # The hem: gathered on elastic, a touch tighter than the cloth above it. A raised thigh pushes it out on that side, as far as the hips need.
    h = local(st, "Pelvis", p)
    lap = np.interp(h[:, 0], [-0.25, 0.25], [raised(st, "R"), raised(st, "L")])
    wide, deep = 0.502 + 0.060 * lap, 0.402 + 0.050 * lap
    round_ = np.sqrt((h[:, 0] / wide) ** 2 + ((h[:, 1] - 0.036) / deep) ** 2)
    hem = smax(np.abs(h[:, 2] - 0.215) - 0.078, (round_ - 1) * deep * 1.04 + 0.10 * np.maximum(0.25 - h[:, 2], 0) - 0.003 * np.cos(np.arctan2(h[:, 0], h[:, 1]) * 28), 0.030)
    d = smin(smax(d, 0.272 - h[:, 2], 0.035), hem - 0.026, 0.022)
    # Chest and hip may turn against each other: the front line follows the hip at the hem and the chest from the belt up.
    up = smoothstep(0.18, 0.52, t[:, 2])
    return d, t, np.abs(h[:, 0]) * (1 - up) + np.abs(t[:, 0]) * up


def bodice(st, p):
    """Everything of the jacket but its sleeves, open down the front. The cut is as deep as the shirt behind it needs."""
    d, t, x = shell(st, p)
    cut = np.maximum(np.maximum(x - at_height(OPEN, t[:, 2]), t[:, 1] + 0.02), -(d + 0.080))
    return smax(d, -cut, 0.020)


AZ = np.array([0.0, 0.5, 1.1, 1.6, 2.3, math.pi])  # round the neck: 0 is the throat, pi the nape
NECK_Y = 0.045


def leaf(top_r, top_z, slope, reach, off):
    """A turned-down collar as three rings: its fold round the neck, its middle, and its outer edge, which comes to lie `off` above the
    jacket. The middle is lifted wherever the shoulder would come through."""
    r, z = np.array(top_r, dtype=np.float32), np.array(top_z, dtype=np.float32)
    a = np.radians(slope)
    low = np.stack([r + np.array(reach) * np.cos(a), z - np.array(reach) * np.sin(a)], 1).astype(np.float32)
    put = lambda c: np.stack([np.sin(AZ) * c[:, 0], NECK_Y - np.cos(AZ) * c[:, 0], c[:, 1]], 1).astype(np.float32)
    f = lambda c: shell(None, put(c))[0] - off

    def rest(c, lift_only=False):
        for _ in range(30):
            e = 2e-3
            g = np.stack([(f(c + np.float32([e, 0])) - f(c - np.float32([e, 0]))), (f(c + np.float32([0, e])) - f(c - np.float32([0, e])))], 1) / (2 * e)
            gap = np.minimum(f(c), 0) if lift_only else f(c)
            c = c - np.clip(gap / np.maximum((g * g).sum(1), 0.05), -0.05, 0.05)[:, None] * g * 0.8
        return c
    low = rest(low)
    mid = rest((np.stack([r, z], 1) + low) / 2 + np.float32([0.018, 0.022]), True)
    return r, z, mid[:, 0], mid[:, 1], low[:, 0], low[:, 1]


TEAL = leaf([0.268, 0.268, 0.268, 0.262, 0.254, 0.250], [1.655, 1.690, 1.775, 1.835, 1.880, 1.895], [68, 62, 40, 24, 46, 62], [0.36, 0.36, 0.27, 0.235, 0.24, 0.25], 0.034)
POLO = leaf([0.206, 0.206, 0.208, 0.208, 0.208, 0.208], [1.585, 1.620, 1.700, 1.755, 1.800, 1.815], [62, 60, 42, 40, 60, 66], [0.215, 0.215, 0.13, 0.09, 0.09, 0.09], 0.004)


def sheet(q, rings, thick, open_top, open_low):
    """Distance to such a collar. It is open at the throat: `open_top` and `open_low` say from which angle on it begins, at the fold and at
    the outer edge, so the leaf ends in a point."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - NECK_Y))
    r = np.sqrt(q[:, 0] ** 2 + (q[:, 1] - NECK_Y) ** 2)
    r0, z0, r1, z1, r2, z2 = (np.interp(a, AZ, v).astype(np.float32) for v in rings)

    def piece(ra, za, rb, zb):
        dr, dz = rb - ra, zb - za
        t = np.clip(((r - ra) * dr + (q[:, 2] - za) * dz) / np.maximum(dr * dr + dz * dz, 1e-6), 0, 1)
        return np.sqrt((r - ra - dr * t) ** 2 + (q[:, 2] - za - dz * t) ** 2), t
    (d0, t0), (d1, t1) = piece(r0, z0, r1, z1), piece(r1, z1, r2, z2)
    t = np.where(d0 < d1, t0, 1 + t1) / 2
    d = smin(d0, d1, 0.03) - thick
    return smax(d, (open_top + (open_low - open_top) * t - a) * np.maximum(r, 0.1), 0.016)


def facing(st, p):
    """The teal lining, turned out along both edges of the front, and the collar that grows out of it."""
    d, t, x = shell(st, p)
    z = t[:, 2]
    w, f = at_height(OPEN, z), at_height(FACE, z)
    strip = smax(d - 0.022, np.maximum(x - w - f, w - 0.016 - x), 0.014)
    strip = smax(smax(strip, z - 1.475 + (x - w) * 0.45, 0.014), np.maximum(t[:, 1] + 0.02, -(d + 0.050)), 0.012)
    return np.minimum(strip, sheet(mirror(t), TEAL, 0.0155, 0.44, 0.62))


def shirt(st, p):
    """A white polo: the front that shows in the opening, its placket and its own small collar."""
    d, t, x = shell(st, p)
    q = mirror(t)
    s = smax(smax(d + 0.030, x - at_height(OPEN, t[:, 2]) - 0.050, 0.020), t[:, 1] + 0.05, 0.020)
    s = s - 0.007 * (1 - smoothstep(-0.004, 0.004, np.maximum(np.abs(t[:, 0]) - 0.040, 1.10 - t[:, 2])))
    s = s + 0.006 * near(q, v3(0.02, -0.40, 0.62), 0.30) * np.sin(t[:, 2] * 24 + t[:, 0] * 9)
    s = smax(s, -capsule(q, (0, -0.02, 1.56), (0, 0.05, 1.90), 0.190, 0.200), 0.020)
    return np.minimum(s, sheet(q, POLO, 0.0130, 0.16, 0.46))


def sleeve(st, p, side="L", own=None):
    s, e, w = rig.joints(st, side, "Arm", "Forearm", "Hand")
    a, f = rig.limb(st, f"Arm{side}", p), rig.limb(st, f"Forearm{side}", p)
    d = meet(upper_arm(a), forearm(f), 0.07, own)
    wob = 0.5 * np.sin(a[:, 0] * 9 + a[:, 2] * 7) + 0.5 * np.sin(a[:, 1] * 11 - a[:, 2] * 5)
    crook, much = bend(e, s, w)
    along_u = (a - v3(*SHOULDER)) @ norm(np.subtract(ELBOW, SHOULDER)).astype(np.float32)
    d = d + (0.004 + 0.016 * much) * near(p, e.astype(np.float32) + crook * 0.137, 0.24) * np.sin(along_u * 42 + wob * 1.6)
    # The cloth gathers above the rolled cuff.
    d = d + 0.013 * near(f, (W - FW * 0.300).astype(np.float32), 0.17) * np.sin((f - v3(*ELBOW)) @ FW.astype(np.float32) * 50 + wob * 1.4)
    return smax(d, (f - W.astype(np.float32)) @ FW.astype(np.float32) + 0.060, 0.030)  # it ends inside the cuff


FW = norm(W - np.array(ELBOW))
# The cuff's snap sits on the outside of the wrist, turned a little to the front.
CUFF_AT, CUFF_OUT = W - FW * 0.105, norm(UP - FW * (UP @ FW) + np.array([0.0, -0.55, 0.0]))


def cuffs(p):
    """Rolled teal cuffs with a tab. They sit on the forearm alone, so no pose bends them."""
    q = mirror(p)
    v = q - CUFF_AT.astype(np.float32)
    along_ = v @ FW.astype(np.float32)
    r = length(v - along_[:, None] * FW.astype(np.float32))
    # A sleeve end turned back over itself: a wide band, a rolled lip at the hand, and the dark of the sleeve inside it.
    d = smax(r - 0.176 + 0.10 * along_, np.abs(along_) - 0.082, 0.030)
    d = smin(d, np.sqrt((r - 0.150) ** 2 + (along_ - 0.070) ** 2) - 0.022, 0.018)
    d = smax(d, -smax(r - 0.118, 0.045 - along_, 0.02), 0.014)
    side = np.cross(FW, CUFF_OUT).astype(np.float32)
    tab = np.maximum(np.abs(along_ + 0.012) - 0.040, np.abs(v @ side) - 0.085)
    return np.where(v @ CUFF_OUT.astype(np.float32) > 0, d - 0.011 * (1 - smoothstep(-0.008, 0.008, tab)), d)


def jacket_at(st, p, side, own=None):
    return meet(bodice(st, p), sleeve(st, p, side, own and own["elbow"]), 0.10, own and own["shoulder"])


jacket = lambda p: jacket_at(None, mirror(p), "L")
facing_at = lambda st, p, side, own=None: facing(st, p)
shirt_at = lambda st, p, side, own=None: shirt(st, p)
hip_part = lambda p: ellipsoid(p, (0, 0.03, 0.16), (0.56, 0.46, 0.26))


def jacket_weights(p):
    left, q = p[:, 0] >= 0, mirror(p)
    far = np.full(len(p), 9.0)
    arm, fore = upper_arm(q), forearm(q)
    side = lambda d, on: np.where(on, d, far)
    return soft_weights({
        "Torso": torso(p) - 0.02, "Pelvis": hip_part(p),
        "ArmL": side(arm, left), "ForearmL": side(fore, left), "ArmR": side(arm, ~left), "ForearmR": side(fore, ~left),
    }, 0.055)


trunk_weights = lambda p: soft_weights({"Torso": torso(p) - 0.02, "Pelvis": hip_part(p)}, 0.055)
wrist_weights = lambda p: {"ForearmL": (p[:, 0] >= 0).astype(float), "ForearmR": (p[:, 0] < 0).astype(float)}

# ── headphones, resting round the neck on the collar ─────────────────────────
def lay(start, way, off):
    """Slides a point along `way` until it lies `off` above the jacket; returns it with the normal there."""
    p, way = np.float32([start]), np.float32(way)
    f = lambda x: shell(None, x)[0]
    for _ in range(50):
        p = p + way * (f(p) - off)[:, None] * 0.8
    n = k.gradient(f, p, 1.5e-2)[0]
    return p[0].astype(np.float64), norm(n)


CUP_AT, CUP_N = lay((0.355, -0.95, 1.515), (0, 1, 0), 0.080)
CUP_N = norm(CUP_N + np.array([0.12, -0.12, 0.10]))
CUP_R = 0.108


def on_collar(a, share, high):
    """A point over the turned-down collar: `share` of the way from its middle to its outer edge, `high` above it."""
    r1, z1, r2, z2 = (float(np.interp(a, AZ, v)) for v in TEAL[2:])
    dr, dz = r2 - r1, z2 - z1
    n = np.array([-dz, dr]) / math.hypot(dr, dz)
    r, z = r1 + dr * share + abs(n[0]) * high, z1 + dz * share + abs(n[1]) * high
    return np.array([math.sin(a) * r, NECK_Y - math.cos(a) * r, z])


# The band lies on the collar all the way round the nape.
ROOT = CUP_AT + np.array([0.030, 0.045, 0.092])
BAND = np.concatenate([bezier([ROOT, ROOT + np.array([0.030, 0.060, 0.070]), on_collar(1.35, 0.55, 0.075), on_collar(1.55, 0.45, 0.046)], 6), [on_collar(x, 0.40, 0.044) for x in (1.8, 2.1, 2.4, 2.7, 2.95, math.pi)]])


def headphones(p):
    q = mirror(p)
    v = q - CUP_AT.astype(np.float32)
    n = CUP_N.astype(np.float32)
    h = v @ n
    r = length(v - h[:, None] * n)
    cup = smax(r - CUP_R, np.abs(h - 0.012) - 0.034, 0.026)
    cup = smax(cup, -smax(np.abs(r - CUP_R * 0.70) - 0.006, 0.036 - h, 0.004), 0.006)
    pad = smax(r - CUP_R * 0.95, np.abs(h + 0.040) - 0.020, 0.022)
    d = np.minimum(cup, pad)
    band = chain(q, BAND, [0.021] + [0.025] * 10 + [0.028])
    return smin(d, band, 0.012)


# ── trousers and sneakers ────────────────────────────────────────────────────
thigh = lambda q: capsule(q, HIP, KNEE, 0.285, 0.225)
shin = lambda q: capsule(q, KNEE, ANKLE, 0.222, 0.150)


hips = lambda p: ellipsoid(p, (0, 0.05, 0.27), (0.560, 0.440, 0.300))
HEM = -0.066  # where the joggers end, below the ankle joint: above it, just clear of the shoe's collar


def trousers_at(st, p, side, own=None):
    h, k_, a_ = rig.joints(st, side, "Leg", "Shin", "Foot")
    t, s = rig.limb(st, f"Leg{side}", p), rig.limb(st, f"Shin{side}", p)
    d = meet(thigh(t), shin(s), 0.055, own and own["knee"])
    z = local(st, "Pelvis", p)
    d = meet(hips(z), d, 0.09, own and own["hip"])
    lap, sat = bend(h, k_, h + rig.turn(st, "Torso")[:, 2])
    # Upright, the trousers slip in under the jacket's hem. Sitting, the thighs push it up, as cloth does.
    d = d + 0.085 * (1 - sat) * smoothstep(0.02, 0.19, z[:, 2])
    wob = np.sin(t[:, 0] * 10 + t[:, 2] * 6)
    crook, much = bend(k_, h, a_)
    d = d + (0.003 + 0.014 * much) * near(p, k_.astype(np.float32) + crook * 0.256, 0.24) * np.sin((p - k_.astype(np.float32)) @ crook * 38 + wob * 1.3)
    # The folds die out at the collar and the hem tucks in, otherwise their crests show through the sneaker.
    tuck = np.clip((ANKLE[2] + 0.092 - s[:, 2]) / 0.045, 0, 1)
    d = d + 0.018 * (1 - tuck) * near(s, v3(ANKLE[0], ANKLE[1] - 0.02, ANKLE[2] + 0.15), 0.24) * np.sin(s[:, 2] * 40 + np.sin(s[:, 0] * 10 + s[:, 1] * 6) * 1.5) + 0.022 * tuck
    d = d + 0.012 * sat * near(p, (h + (k_ - h) * 0.34 + lap * 0.14).astype(np.float32), 0.25) * np.sin((t - v3(*HIP)) @ norm(np.subtract(KNEE, HIP)).astype(np.float32) * 24 + wob)
    return smax(d, ANKLE[2] - HEM - s[:, 2], 0.045)


trousers = lambda p: trousers_at(None, mirror(p), "L")


def trousers_weights(p):
    left, q = p[:, 0] >= 0, mirror(p)
    far = np.full(len(p), 9.0)
    a, b = thigh(q), shin(q)
    side = lambda d, on: np.where(on, d, far)
    return soft_weights({"Pelvis": ellipsoid(p, (0, 0.05, 0.27), (0.56, 0.44, 0.30)), "LegL": side(a, left), "ShinL": side(b, left), "LegR": side(a, ~left), "ShinR": side(b, ~left)}, 0.05)


HEEL, TOE, SOLE = -1.045, -1.555, -1.265


def last(q, r0, r1):
    """Footprint distance in the ground plane: a rounded wedge, wider at the toes, turned slightly out."""
    a, b = np.array([0.305, HEEL]), np.array([0.340, TOE])
    ab, ap = b - a, q[:, :2] - a
    t = np.clip(ap @ ab / (ab @ ab), 0, 1)
    waist = 0.020 * np.sin(np.pi * np.clip(t, 0, 1)) ** 2
    return np.sqrt(((ap - t[:, None] * ab) ** 2).sum(1)) - (r0 + (r1 - r0) * t - waist)


FOOT = np.subtract(ANKLE, rig.SEAT["ankle"]).astype(np.float32)  # shoes are modelled at the seated foot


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


sock = lambda p: capsule(mirror(p), (0.308, -1.09, -1.05), (0.308, -1.10, -0.88), 0.108, 0.108)
under = lambda f: (lambda p: f(mirror(p) - FOOT))  # the same shape below the standing ankle
sneaker_, sole_, sock_, midsole_, tongue_ = under(sneaker), under(sole), under(sock), under(midsole), under(tongue)
foot_weights = lambda p: {"FootL": (p[:, 0] >= 0).astype(float), "FootR": (p[:, 0] < 0).astype(float)}


# ── hair ─────────────────────────────────────────────────────────────────────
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


# ── occlusion scenes and colors ──────────────────────────────────────────────
LAP_W = 1.34
# The plinth: where the soles stand, then half width, half depth, corner and centre of the seat block and of the step.
FLOOR = rig.FLOOR
SEAT_A, SEAT_B, SEAT_C, SEAT_Y = 0.750, 0.700, 0.235, -0.120
STEP_A, STEP_B, STEP_C, STEP_Y = 1.020, 1.270, 0.350, -0.620
seat = lambda p: round_box(p, (0, SEAT_Y, FLOOR / 2), (SEAT_A - 0.03, SEAT_B - 0.01, -FLOOR / 2), 0.03)
GROUND = float(FOOT[2]) + FLOOR
# He is shaded standing, without the laptop or the seat, so no pose inherits the shadow of another one.
dressed = lambda p: union([jacket(p), facing(None, p), shirt(None, p)])
figure = lambda p: union([dressed(p), trousers(p), head(p), hair_proxy(p), hands(p)])
feet = lambda p: union([sneaker_(p), midsole_(p), tongue_(p), trousers(p), p[:, 2] - GROUND])


def tinted(shadow, floor=0.0, extra=None):
    dark = srgb(shadow) if isinstance(shadow, str) else np.array(shadow)

    def paint(p, n, ao):
        a = np.clip(floor + (1 - floor) * ao, 0, 1)[:, None]
        rgb = dark * (1 - a) + a
        return extra(p, n, rgb) if extra else rgb
    return paint


def blush(p, n, rgb):
    """Warmth where blood sits close to the skin: cheeks, nose, ears, fingertips, lips."""
    q = mirror(p)
    spot = lambda c, r: np.exp(-np.einsum("ij,ij->i", q - v3(*c), q - v3(*c)) / (r * r))
    warm = 0.55 * spot((0.235, -0.33, 2.155), 0.105) + 0.42 * spot((0, -0.47, 2.23), 0.065) + 0.55 * spot((0.47, 0.03, 2.27), 0.10)
    for pts, _ in list(FINGERS.values()) + [THUMB]:
        warm = warm + 0.35 * spot(pts[-1], 0.05)
    lips = np.maximum(spot((0, -0.385, 2.095), 0.040), 0) * 0.5 + spot((0, -0.38, 2.050), 0.046) * 0.75
    warm, lips = np.clip(warm, 0, 1)[:, None], np.clip(lips, 0, 1)[:, None]
    rgb = rgb * (1 - warm) + rgb * np.array([1.0, 0.70, 0.62]) * warm
    return rgb * (1 - lips) + rgb * np.array([0.86, 0.50, 0.47]) * lips


def sheen(p, n, rgb):
    """Hair: strands catch a little more light where they arch away from the skull."""
    r = length((p - HC.astype(np.float32)) / HR.astype(np.float32))
    return rgb * (0.62 + 0.62 * smoothstep(1.03, 1.24, r))[:, None]


def head_weights(p):
    up = smoothstep(1.66, 1.94, p[:, 2])
    return {"Head": up, "Torso": 1 - up}


def hand_weights(p):
    left, q = p[:, 0] >= 0, mirror(p)
    dist = {"Hand": capsule(q, W, W + D * 0.17, 0.08, 0.09, UP, 1.4), "Forearm": capsule(q, W - D * 0.3, W - D * 0.06, 0.09, 0.09), "Thumb": chain(q, *THUMB) + 0.012}
    for name, (pts, rad) in FINGERS.items():
        key = "Ring" if name == "Pinky" else name
        for bone, d in ((key, capsule(q, pts[0] + D * 0.012, pts[1], rad[0], rad[1])), (f"{key}Tip", capsule(q, pts[1] + (pts[2] - pts[1]) * 0.16, pts[2], rad[1], rad[2]))):
            dist[bone] = np.minimum(dist[bone], d) if bone in dist else d
    out = {}
    for bone, w in soft_weights(dist, 0.018).items():
        out[bone + "L"], out[bone + "R"] = np.where(left, w, 0), np.where(~left, w, 0)
    return out


# ── materials ────────────────────────────────────────────────────────────────
M = {
    "skin": k.material("Skin", "#c89674", 0.58), "jacket": k.material("Jacket", "#1a1d21", 0.72), "facing": k.material("Facing", "#1f9ab8", 0.68), "shirt": k.material("Shirt", "#f0eee9", 0.85), "trousers": k.material("Trousers", "#1d2126", 0.88),
    "sneaker": k.material("Sneaker", "#ece9e0", 0.60), "sole": k.material("Sole", "#191a1b", 0.74), "midsole": k.material("Midsole", "#c3bcab", 0.70),
    "tongue": k.material("Tongue", "#8f8a7e", 0.85), "lace": k.material("Lace", "#f7f5ef", 0.70), "tab": k.material("HeelTab", "#2a2e31", 0.70), "hair": k.material("Hair", "#181a1f", 0.78),
    "gold": k.material("Gold", "#d4b475", 0.28, 1.0), "detail": k.material("FaceDetail", "#ffffff", 0.55),
    "eye": k.material("Eye", "#120d0b", 0.12), "white": k.material("EyeWhite", "#f3eee4", 0.35), "brow": k.material("Brow", "#17120f", 0.75),
    "phones": k.material("Headphones", "#14171a", 0.55), "trim": k.material("Trims", "#ffffff", 0.42), "patch": k.material("Patches", "#ffffff", 0.80, vertex_color=False), "glint": k.material("Glint", "#ffffff", 0.3, 0, "#ffffff", 0.7, vertex_color=False),
}

only = lambda bone: (lambda p: {bone: np.ones(len(p))})
parts = [
    Part("Face", head, (-0.62, -0.60, 1.42), (0.62, 0.56, 2.92), 0.0165, 5000, M["skin"], scene=figure, color=tinted("#8a4a38", 0.12, blush), weights=head_weights, reach=0.30),
    Part("Hands", hands, (-1.78, -0.62, -0.30), (1.78, 0.14, 0.42), 0.0125, 4600, M["skin"], scene=figure, color=tinted("#8a4a38", 0.30, blush), weights=hand_weights, reach=0.12),
    Part("Jacket", jacket, (-1.62, -0.66, 0.08), (1.62, 0.66, 1.86), 0.0200, 10400, M["jacket"], scene=figure, color=tinted("#3a3d44", 0.10), weights=jacket_weights),
    Part("Facing", lambda p: facing(None, p), (-0.64, -0.66, 0.08), (0.64, 0.60, 2.04), 0.0115, 6400, M["facing"], scene=figure, color=tinted("#3f5a66", 0.16), weights=trunk_weights, reach=0.24),
    Part("Shirt", lambda p: shirt(None, p), (-0.44, -0.60, 0.08), (0.44, 0.44, 1.92), 0.0130, 3600, M["shirt"], scene=figure, color=tinted("#77736a", 0.12), weights=trunk_weights, reach=0.26),
    Part("Cuffs", cuffs, (-1.62, -0.46, 0.02), (1.62, 0.12, 0.62), 0.0105, 2400, M["facing"], scene=lambda p: union([cuffs(p), hands(p), jacket(p)]), color=tinted("#3f5a66", 0.20), weights=wrist_weights, reach=0.16),
    Part("Headphones", headphones, (-0.74, -0.74, 1.30), (0.74, 0.66, 2.06), 0.0120, 3800, M["phones"], scene=lambda p: np.minimum(headphones(p), dressed(p)), color=tinted("#4a4d52", 0.25), weights=only("Torso"), reach=0.14),
    Part("Trousers", trousers, (-0.70, -0.52, -2.28), (0.70, 0.60, 0.64), 0.0230, 5400, M["trousers"], scene=figure, color=tinted("#2c2f36", 0.10), weights=trousers_weights),
    Part("Sneakers", sneaker_, (-0.62, -0.92, -2.52), (0.62, 0.34, -1.90), 0.0105, 5600, M["sneaker"], scene=feet, color=tinted("#6d675c", 0.10), weights=foot_weights, reach=0.22),
    Part("Midsoles", midsole_, (-0.62, -0.92, -2.54), (0.62, 0.34, -2.30), 0.0095, 3000, M["midsole"], scene=feet, color=tinted("#5a5346", 0.25), weights=foot_weights, reach=0.2),
    Part("Soles", sole_, (-0.62, -0.92, -2.54), (0.62, 0.34, -2.40), 0.0120, 500, M["sole"], weights=foot_weights),
    Part("Tongues", tongue_, (-0.52, -0.66, -2.34), (0.52, 0.00, -1.74), 0.0110, 900, M["tongue"], scene=feet, color=tinted("#3b382f", 0.10), weights=foot_weights, reach=0.12),
    Part("Socks", sock_, (-0.52, -0.40, -2.36), (0.52, 0.22, -1.86), 0.0240, 400, M["trousers"], weights=foot_weights),
    Part("Hair", hair, (-0.74, -0.74, 1.78), (0.84, 0.84, 3.16), 0.0135, 13800, M["hair"], scene=lambda p: np.minimum(hair(p), head(p)), color=tinted("#050506", 0.0, sheen), weights=only("Head"), reach=0.16),
]
DRAFT = "--draft" in ARGS
if "--only" in ARGS:  # look at a few parts without paying for the rest; nothing is exported
    keep = ARGS[ARGS.index("--only") + 1].split(",")
    parts = [q for q in parts if q.name in keep]
if DRAFT:
    for q in parts:
        q.h *= 1.45
obs = k.build_parts(parts, S, cache=None if "--fresh" in ARGS else os.path.join(TMP, "cache"))
print(f"PARTS {time.time() - t0:.1f}s", {n: len(o.data.polygons) for n, o in obs.items()})


# ── face details, drawstrings ────────────────────────────────────────────────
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


def on_front(xs, zs, off=0.0, f=head):
    """Points and normals on the front of a field, for many (x, z) at once."""
    p = np.stack([np.asarray(xs, dtype=np.float32), np.full(len(xs), -0.9, dtype=np.float32), np.asarray(zs, dtype=np.float32)], 1)
    for _ in range(45):
        p[:, 1] += f(p) * 0.8
    n = k.gradient(f, p)
    n = n / length(n)[:, None]
    return [(a.astype(np.float64) + b * off, b.astype(np.float64)) for a, b in zip(p, n)]


on_face = lambda x, z, off=0.0, f=head: on_front([x], [z], off, f)[0]


def merge(name, chunks, mat, bone):
    verts, normals, faces, colors, at = [], [], [], [], 0
    for (v, n, f), c in chunks:
        verts.append(v); normals.append(n); colors.append(np.repeat(np.asarray(c, dtype=float)[None], len(v), 0))
        faces += [tuple(i + at for i in q) for q in f]
        at += len(v)
    me = bpy.data.meshes.new(name)
    v = np.concatenate(verts)
    me.from_pydata((v * S).tolist(), [], faces)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    k.dress(ob, v * S, np.concatenate(normals), np.concatenate(colors), mat, bone if isinstance(bone, dict) or bone is None else {bone: np.ones(len(v))})
    return ob


EYE_X, EYE_Z = 0.166, 2.292
INK, LIP = srgb("#17120f"), srgb("#7d3f35")


def features(grin=0.0):
    """Lashes and mouth. `grin` widens the smile; the mesh stays the same. The brows are pieces of their own, the page moves them."""
    chunks = []
    for s in (1, -1):
        lash = on_front(s * (EYE_X + np.linspace(-0.066, 0.078, 9)), EYE_Z + np.array([0.040, 0.064, 0.079, 0.087, 0.088, 0.083, 0.070, 0.050, 0.032]), 0.007)
        chunks.append((tube([r[0] for r in lash], [0.004, 0.009, 0.011, 0.012, 0.0125, 0.0125, 0.012, 0.010, 0.004], 7, [(r[1], 0.8) for r in lash]), INK))
    t = np.linspace(-1, 1, 13)
    smile = on_front((0.096 + grin * 0.034) * t, 2.068 + (0.027 + grin * 0.030) * t ** 2 - grin * 0.008 + 0.004 * t, 0.001 + grin * 0.002)
    fat = np.array([0.0035, 0.006, 0.0075, 0.008, 0.008, 0.0078, 0.0076, 0.0078, 0.008, 0.008, 0.0075, 0.006, 0.0035]) * (1 + grin * 0.45)
    chunks.append((tube([r[0] for r in smile], fat, 7, [(r[1], 0.7) for r in smile]), LIP))
    return chunks


chunks, bright = features(), features(1.0)
obs["FaceDetails"] = merge("FaceDetails", chunks, M["detail"], "Head")

# A brow is thick at its root and thin at its tail. Its origin lies in its own middle, so it can lift, sink and tilt.
brows = []
for s, side in ((1, "L"), (-1, "R")):
    row = on_front(s * np.linspace(0.078, 0.272, 11), 2.436 + np.array([-0.006, 0.003, 0.010, 0.016, 0.020, 0.022, 0.021, 0.017, 0.010, 0.000, -0.012]), 0.006)
    mid = np.mean([r[0] for r in row], 0)
    v, n, f = tube([r[0] - mid for r in row], [0.009, 0.018, 0.022, 0.024, 0.0235, 0.022, 0.020, 0.0175, 0.0145, 0.010, 0.004], 8, [(r[1], 0.60) for r in row])
    brow = merge(f"Brow{side}", [((v, n, f), (1, 1, 1))], M["brow"], None)
    brow.location = mid * S
    brows.append(brow)

# ── small things that ride on the cloth: snaps, zip, buttons, patches ────────
patch_file = os.path.join(TMP, "patches.png")
os.makedirs(TMP, exist_ok=True)
subprocess.run(["python3", os.path.join(HERE, "patch_art.py"), patch_file], check=True)
SNAP, ZIP, BUTTON = srgb("#141619"), srgb("#0d0f11"), srgb("#cfcabd")
front_of = lambda p: np.minimum(jacket(p), facing(None, p))
riders = {}  # name -> (host, anchor) per vertex, in rest space


def stud(c, n, r, high=1.0):
    """A snap: a flat dome with a smaller one on it."""
    v0, n0, f0 = tube([c - n * 0.010, c + n * 0.005 * high, c + n * 0.010 * high], [r, r, r * 0.74], 14)
    v1, n1, f1 = tube([c + n * 0.008 * high, c + n * 0.0125 * high], [r * 0.50, r * 0.40], 10)
    return np.concatenate([v0, v1]), np.concatenate([n0, n1]), list(f0) + [tuple(i + len(v0) for i in q) for q in f1]


trims, hosts, anchors = [], [], []


def trim(chunk, color, host, anchor=None):
    trims.append((chunk, color))
    v = chunk[0]
    hosts.extend([host] * len(v))
    anchors.append(np.repeat(np.asarray(anchor)[None], len(v), 0) if anchor is not None and np.ndim(anchor) == 1 else anchor)


if "Facing" in obs and "Jacket" in obs:
    lead = lambda z, share: float(np.interp(z, *OPEN) + np.interp(z, *FACE) * share)
    for s in (1, -1):
        for z in (1.385, 1.205, 0.985, 0.745, 0.505, 0.275):
            c, n = on_face(s * lead(z, 0.46), z, 0.0, front_of)
            trim(stud(c, n, 0.0215), SNAP, "Facing", c)
        # The zip runs along the outer edge of the facing. Its teeth are a tube that swells and thins.
        zs = np.linspace(1.395, 0.170, 62)
        row = on_front([s * (lead(z, 1.0) + 0.006) for z in zs], zs, 0.003, front_of)
        pts = [r[0] for r in row]
        trim(tube(pts, [0.0068 if i % 2 else 0.0108 for i in range(len(pts))], 6), ZIP, "Jacket", np.repeat(np.array(pts), 6, 0))
        c = CUFF_AT - FW * 0.012 + CUFF_OUT * 0.186
        put = np.array([s, 1, 1])
        v, n, f = stud(c, CUFF_OUT, 0.0225)
        trim((v * put, n * put, f if s > 0 else [q[::-1] for q in f]), SNAP, "Cuffs", c * put)
    if "Shirt" in obs:
        for z in (1.370, 1.225):
            c, n = on_face(0.0, z, 0.0, lambda p: shirt(None, p))
            trim(stud(c, n, 0.0135, 0.7), BUTTON, "Shirt", c)
    obs["Trims"] = merge("Trims", trims, M["trim"], None)
    riders["Trims"] = (np.array(hosts), np.concatenate(anchors))


def patch(c, n, up, cells, place, uv_of):
    """A sheet of cloth laid on the jacket: a grid round `c`, slid along -n onto it. Its rim goes down to the cloth, so no edge floats."""
    up = norm(up - n * (up @ n))
    across = np.cross(up, n)
    pts, uv, rim = place(cells)
    start = np.array([c + n * 0.30 + across * a + up * b for a, b in pts])
    out = onto(start, -n, jacket, np.where(rim, 0.0015, 0.0105))
    return [q[0] for q in out], [q[1] for q in out], [uv_of(*u) for u in uv]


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


def onto(starts, way, f, off):
    """Slides points along `way` until they meet the field; returns them `off` above it, with the normals there."""
    p, way = np.asarray(starts, dtype=np.float32), np.asarray(way, dtype=np.float32)
    for _ in range(40):
        p = p + way * f(p)[:, None] * 0.8
    n = k.gradient(f, p)
    n = n / length(n)[:, None]
    return [(a.astype(np.float64) + b * o, b.astype(np.float64)) for a, b, o in zip(p, n, np.broadcast_to(off, len(p)))]


if "Jacket" in obs:
    CHEST, ARM_MID = (0.352, 1.135), (np.array(SHOULDER) + (np.array(ELBOW) - np.array(SHOULDER)) * 0.40)
    c0, n0 = lay((CHEST[0], -0.95, CHEST[1]), (0, 1, 0), 0.0)
    cp, cn, cu = patch(c0, n0, np.array([0.05, 0, 1.0]), (9, 9), oblong(0.106, 0.108), lambda u, v: (0.5 * u, v))
    nx, ny = 10, 10
    cf = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    # The crest, on the outside of his right upper arm, turned to the front.
    arm = norm(np.subtract(ELBOW, SHOULDER)) * np.array([-1, 1, 1])
    out = norm(np.array([-0.62, -0.62, 0.36]))
    out = norm(out - arm * (out @ arm))
    ap, an, au = patch(np.array(ARM_MID) * np.array([-1, 1, 1]) + out * 0.20, out, -arm, (5, 28), round_(0.104), lambda u, v: (0.5 + 0.5 * u, v))
    base_ = len(cp)
    af = [(base_, base_ + 1 + (j + 1) % 28, base_ + 1 + j) for j in range(28)]
    af += [(base_ + 1 + i * 28 + j, base_ + 1 + i * 28 + (j + 1) % 28, base_ + 1 + (i + 1) * 28 + (j + 1) % 28, base_ + 1 + (i + 1) * 28 + j) for i in range(4) for j in range(28)]
    v, n = np.array(cp + ap), np.array(cn + an)
    faces = []
    for q in cf + af:  # every face looks out of the cloth, whichever way its sheet was laid out
        g = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])
        faces.append(q if g @ n[q[0]] > 0 else q[::-1])
    obs["Patches"] = merge("Patches", [((v, n, faces), (1, 1, 1))], M["patch"], None)
    me = obs["Patches"].data
    layer = me.uv_layers.new(name="UVMap")
    for loop in me.loops:
        layer.data[loop.index].uv = (cu + au)[loop.vertex_index]
    nt = M["patch"].node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(patch_file)
    nt.links.new(tex.outputs["Color"], next(q for q in nt.nodes if q.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    riders["Patches"] = (np.array(["Jacket"] * len(v)), v)


def rest_of(ob):
    p = np.empty(len(ob.data.vertices) * 3, dtype=np.float32); ob.data.vertices.foreach_get("co", p)
    return p.reshape(-1, 3) / S


def weights_of(ob):
    w = {g.name: np.zeros(len(ob.data.vertices)) for g in ob.vertex_groups}
    names = [g.name for g in ob.vertex_groups]
    for v in ob.data.vertices:
        for g in v.groups:
            w[names[g.group]][v.index] = g.weight
    total = np.maximum(sum(w.values()), 1e-9)
    return {b: x / total for b, x in w.items()}


# Every rider takes its bones, and later its corrections, from the six vertices of its host nearest to its anchor.
hold = {}
for name, (host_of, anchor) in riders.items():
    ob, grips, bones = obs[name], [], {}
    for host in np.unique(host_of):
        me_, w_ = rest_of(obs[host]), weights_of(obs[host])
        ids = np.nonzero(host_of == host)[0]
        gap = np.linalg.norm(anchor[ids][:, None].astype(np.float32) - me_[None], axis=2)
        idx = np.argsort(gap, 1)[:, :6]
        share = 1 / (np.take_along_axis(gap, idx, 1) + 0.004) ** 2
        share /= share.sum(1, keepdims=True)
        grips.append((host, ids, idx, share))
        for b, x in w_.items():
            bones.setdefault(b, np.zeros(len(host_of)))[ids] = (x[idx] * share).sum(1)
    hold[name] = grips
    kept = np.stack(list(bones.values()), 1)
    if kept.shape[1] > 4:
        kept[kept < np.sort(kept, 1)[:, -4][:, None]] = 0
    kept /= kept.sum(1, keepdims=True)
    for i, b in enumerate(bones):
        group = ob.vertex_groups.new(name=b)
        for j in np.nonzero(kept[:, i] > 0.004)[0]:
            group.add([int(j)], float(kept[j, i]), "REPLACE")

# Three lace bars across the throat, their ends let into the upper, and a tab down the back of the heel. Both are measured on the
# finished shoe, the way the brows are measured on the face.
shoe = lambda p: np.minimum(sneaker(p), tongue(p))
bars, tabs = [], []
for t in (0.16, 0.46, 0.76):
    across = np.linspace(-1, 1, 11)
    row = onto([along(t) + INSTEP * 0.30 + np.array([u * (0.092 - t * 0.012), 0.016 * u * u, 0]) for u in across], -INSTEP, shoe, 0.012 - 0.018 * np.abs(across) ** 6)
    bars.append(([r[0] for r in row], [0.0125] + [0.0165] * 9 + [0.0125], [(r[1], 0.72) for r in row]))
drop = np.linspace(-0.955, -1.150, 9)
row = onto([(0.306, -0.70, z) for z in drop], (0, -1, 0), lambda p: np.minimum(upper(p), collar(p)), 0.004)
tabs.append(([r[0] for r in row], [0.020, 0.030, 0.033, 0.034, 0.034, 0.034, 0.033, 0.030, 0.020], [(r[1], 0.36) for r in row]))


def pair(name, strips, mat, sides):
    for s, side in ((1, "L"), (-1, "R")):
        put = np.array([s, 1, 1])
        made = []
        for pts, radii, flat in strips:
            v, n, faces = tube([(q + FOOT) * put for q in pts], radii, sides, [(m * put, f) for m, f in flat])
            made.append(((v, n, faces), (1, 1, 1)))
        obs[f"{name}{side}"] = merge(f"{name}{side}", made, mat, f"Foot{side}")


pair("Laces", bars, M["lace"], 8)
pair("HeelTab", tabs, M["tab"], 10)
# A gold ring let into each earcup, and a gold pin where the band meets it.
rings = []
for s in (1, -1):
    put = np.array([s, 1, 1])
    e1 = norm(np.cross(CUP_N, (0, 0, 1)))
    e2 = np.cross(CUP_N, e1)
    a = np.linspace(0, 2 * math.pi, 33)
    loop_ = [(CUP_AT + CUP_N * 0.0455 + (e1 * math.cos(x) + e2 * math.sin(x)) * CUP_R * 0.70) * put for x in a]
    rings.append((tube(loop_, [0.0085] * 33, 8), (1, 1, 1)))
    pin = ROOT * put
    rings.append((tube([pin + CUP_N * put * 0.018, pin + CUP_N * put * 0.030], [0.014, 0.011], 10), (1, 1, 1)))
if "Headphones" in obs:
    obs["GoldTrim"] = merge("GoldTrim", rings, M["gold"], "Torso")


def ball(name, center, normal, size, mat, seg=20):
    """Flattened sphere lying on the face, with its origin at its own center so it can blink."""
    from mathutils import Matrix, Vector
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1)
    ob = bpy.context.object
    ob.name = ob.data.name = name
    n = Vector(normal)
    up = (Vector((0, 0, 1)) - n * n.z).normalized()
    side = up.cross(n) * -1
    basis = Matrix((side, n, up)).transposed()
    if basis.determinant() < 0:
        basis = Matrix((-side, n, up)).transposed()
    ob.data.transform((basis @ Matrix.Diagonal(Vector(size) * S)).to_4x4())
    ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
    ob.location = Vector(center) * S
    k.paint(ob.data, np.ones((len(ob.data.vertices), 3)))
    ob.data.materials.append(mat)
    return ob


eyes = []
for s, side in ((1, "L"), (-1, "R")):
    c, n = on_face(s * EYE_X, EYE_Z, -0.004)
    n = norm(n * np.array([0.8, 1, 0.5]))
    # The dark of the eye lies on a slightly larger white, with room for a glance to every side.
    white = ball(f"EyeWhite{side}", c - n * 0.003, n, (0.0685, 0.0215, 0.0800), M["white"])
    eye = ball(f"Eye{side}", c + n * 0.0035, n, (0.0500, 0.0245, 0.0665), M["eye"])
    glint = ball(f"Glint{side}", c + n * 0.0255 + np.array([-0.016, 0, 0.026]), n, (0.0125, 0.006, 0.0155), M["glint"], 10)
    low = ball(f"GlintLow{side}", c + n * 0.0245 + np.array([0.017, 0, -0.027]), n, (0.007, 0.004, 0.008), M["glint"], 8)
    eyes.append((eye, [glint, low, white]))

# ── plinth ───────────────────────────────────────────────────────────────────
stone, inlay, dark = plinth_kit.materials("#33393b")  # a shade lighter than under the laptop, so dark trousers stand clear of it
plinth = []
if "--only" not in ARGS:
    from plinth_kit import loft, table, tier
    shade = lambda f, reach, low: (lambda p: low + (1 - low) * k.occlusion(f, p / S, np.tile(np.float32([0, 0, 1]), (len(p), 1)), reach))
    seat_at, step_at, F = (0, SEAT_Y * S), (0, STEP_Y * S), FLOOR * S
    a, b, c = SEAT_A * S, SEAT_B * S, SEAT_C * S
    A, B, C = STEP_A * S, STEP_B * S, STEP_C * S
    sit = rig.Stance(rig.POSES["SeatTyping"])
    seated = lambda p: np.minimum(trousers_at(sit, p, "L"), trousers_at(sit, p, "R"))
    under = lambda p: union([bodice(sit, p), seated(p)])
    around = lambda p: union([sneaker(p), midsole(p), seated(p), seat(p)])
    # The compact plinth: a seat block on one step, a gold line let into each. This much stands in every chapter.
    plinth.append(laptop_kit.join("Plinth", [
        tier("s1", a, b, c, 0.0, 0.066, 0.013, stone, at=seat_at, cap=False),
        table("s1top", a - 0.013, b - 0.013, c - 0.008, 0.0, stone, shade(under, 0.24, 0.12), (18, 18), at=seat_at),
        loft("si", a, b, c, [(0.007, -0.084, 0, 0.92), (0.007, -0.064, 0, 1.0)], inlay, at=seat_at),
        tier("s2", a, b, c, -0.082, -F - 0.082 - 0.018, 0.005, stone, at=seat_at),
        loft("sg", a, b, c, [(0.030, F, 0, 0.5), (0.030, F + 0.024, 0, 0.4)], dark, at=seat_at),
        tier("t1", A, B, C, F, 0.074, 0.015, stone, at=step_at, cap=False),
        table("t1top", A - 0.015, B - 0.015, C - 0.009, F, stone, shade(around, 0.36, 0.10), (36, 42), at=step_at),
        loft("ti", A, B, C, [(0.008, F - 0.093, 0, 0.92), (0.008, F - 0.072, 0, 1.0)], inlay, at=step_at),
        tier("t1b", A, B, C, F - 0.091, 0.070, 0.005, stone, at=step_at),
    ]))
    # The hero adds one wider step, so the monolith carries the whole first screen.
    plinth.append(laptop_kit.join("PlinthFoot", [
        loft("tg", A, B, C, [(0.042, F - 0.192, 0, 0.7), (0.042, F - 0.156, 0, 0.5)], dark, at=step_at),
        tier("t2", A + 0.100, B + 0.100, C + 0.040, F - 0.182, 0.120, 0.020, stone, shade=0.90, at=step_at),
    ]))

# ── skeleton ─────────────────────────────────────────────────────────────────
arm_data = bpy.data.armatures.new("AvatarRig")
root = bpy.data.objects.new("AvatarRoot", arm_data)
bpy.context.collection.objects.link(root)
bpy.context.view_layer.objects.active = root
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, at, parent=None):
    b = arm_data.edit_bones.new(name)
    b.head = np.array(at) * S
    b.tail = (np.array(at) + np.array([0, 0, 0.12])) * S
    b.roll = 0
    b.parent = arm_data.edit_bones[parent] if parent else None


for name, at in rig.REST.items():
    bone(name, at, rig.PARENT[name])
bpy.ops.object.mode_set(mode="OBJECT")

for ob in obs.values():
    ob.parent = root
    ob.modifiers.new("Rig", "ARMATURE").object = root


def to_bone(ob, name):
    world = ob.matrix_world.copy()
    ob.parent, ob.parent_type, ob.parent_bone = root, "BONE", name
    bpy.context.view_layer.update()
    ob.matrix_world = world


bpy.context.view_layer.update()
for brow in brows:
    to_bone(brow, "Head")
for eye, glints in eyes:
    to_bone(eye, "Head")
    for g in glints:
        to_bone(g, "Head")

# ── laptop ───────────────────────────────────────────────────────────────────
lap, base, pivot, lid, screen = laptop_kit.build(LAP_W * S, ("HeroLaptop", "LaptopBase", "LidPivot", "Lid", "ScreenMesh"), detail=False)
lap.parent = root

everything = [root, *obs.values(), *(e for e, _ in eyes), *(g for _, gs in eyes for g in gs), *brows, lap, base, pivot, lid, screen, *plinth]


# ── the four poses: fit the cloth to the bent body, measure, store ───────────
def members(name, p):
    """For every cloth vertex: its side, its limb, and how much of each joint's soft blend it takes part in."""
    q, left = mirror(p), p[:, 0] >= 0
    fade = lambda c, r0, r1: 1 - smoothstep(r0, r1, length(q - v3(*c)))
    if name in ("Facing", "Shirt"):
        return left, None
    if name == "Jacket":
        arm = np.minimum(upper_arm(q), forearm(q))
        return left, dict(shoulder=(fade(SHOULDER, 0.36, 0.62), torso(p) < arm), elbow=(fade(ELBOW, 0.24, 0.44), upper_arm(q) < forearm(q)))
    leg = np.minimum(thigh(q), shin(q))
    return left, dict(hip=(fade(HIP, 0.40, 0.66), hips(p) < leg), knee=(fade(KNEE, 0.30, 0.52), thigh(q) < shin(q)))


def fit(ob, field, st):
    """Moves the skinned cloth onto the posed distance field. Returns position and normal changes in rest space, unscaled."""
    me = ob.data
    n = len(me.vertices)
    p = np.empty(n * 3, dtype=np.float32); me.vertices.foreach_get("co", p); p = p.reshape(-1, 3) / S
    n0 = np.empty(len(me.loops) * 3, dtype=np.float32); me.corner_normals.foreach_get("vector", n0)
    loops = np.empty(len(me.loops), dtype=np.int32); me.loops.foreach_get("vertex_index", loops)
    normal = np.zeros((n, 3)); normal[loops] = n0.reshape(-1, 3)
    names = [g.name for g in ob.vertex_groups]
    w = np.zeros((n, len(names)))
    for v in me.vertices:
        for g in v.groups:
            w[v.index, g.group] = g.weight
    w /= w.sum(1, keepdims=True)
    weights = {b: w[:, i] for i, b in enumerate(names)}
    left, own = members(ob.name, p)
    posed, M = rig.skin(st, weights, p)

    def f(x):
        x = x.astype(np.float32)
        return np.where(left, field(st, x, "L", own), field(st, x, "R", own))

    def slope(x, e=3e-3):
        k4 = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], dtype=np.float32)
        return sum(ki * f(x + ki * e)[:, None] for ki in k4) / (4 * e)

    def settle(x, rounds, most):
        for _ in range(rounds):
            g = slope(x)
            x = x - np.clip(f(x) / np.maximum((g * g).sum(1), 0.10), -most, most)[:, None] * g
        return x
    edges = np.empty(len(me.edges) * 2, dtype=np.int32); me.edges.foreach_get("vertices", edges); edges = edges.reshape(-1, 2)
    deg = np.bincount(edges.ravel(), minlength=n)[:, None]
    x = settle(posed, 8, 0.05)
    for _ in range(6):  # share the move with the neighbours, so a crease gathers cloth instead of folding it over
        move, near_ = x - posed, np.zeros((n, 3))
        np.add.at(near_, edges[:, 0], move[edges[:, 1]]); np.add.at(near_, edges[:, 1], move[edges[:, 0]])
        x = settle(posed + 0.45 * move + 0.55 * near_ / deg, 3, 0.04)
    g = slope(x)
    want = g / np.maximum(length(g), 1e-6)[:, None]
    back = np.linalg.inv(M)
    dp = np.einsum("nij,nj->ni", back, x - posed)
    # Where skinning has nearly flattened a joint, its inverse explodes; keep every move modest.
    size = length(dp)[:, None]
    dp = dp * np.minimum(1, 0.30 / np.maximum(size, 1e-6))
    nr = np.einsum("nij,nj->ni", back, want)
    dn = nr / np.maximum(length(nr), 1e-6)[:, None] - normal
    print(f"  {ob.name:9s} off by {np.abs(f(posed)).max():.3f}, after {np.abs(f(rig.skin(st, weights, p + dp)[0])).max():.4f}, largest move {size.max():.3f}")
    return dp, dn, left


stances = {n: rig.Stance(spec) for n, spec in rig.POSES.items()}
for n, (base_pose, arm_spec) in rig.GESTURES.items():
    spec = dict(rig.POSES[base_pose])
    spec["arms"] = {**spec["arms"], "R": arm_spec}
    stances[n] = rig.Stance(spec)


def follow(name, moves):
    """What the hosts' corrections mean for the things that ride on them."""
    dp = np.zeros((len(obs[name].data.vertices), 3))
    for host, ids, idx, share in hold[name]:
        if host in moves:
            dp[ids] = (moves[host][idx] * share[..., None]).sum(1)
    return dp


morphs, shown, frames = {}, {}, {}
if "--only" not in ARGS:
    cloth = {"Jacket": jacket_at, "Facing": facing_at, "Shirt": shirt_at, "Trousers": trousers_at, "Trims": None, "Patches": None}
    for n in rig.POSES:
        moves = {}
        for name, field in cloth.items():
            if field:
                dp, dn, left = fit(obs[name], field, stances[n])
                moves[name] = dp
            else:
                p = rest_of(obs[name])
                dp, dn, left = follow(name, moves), np.zeros((len(p), 3)), p[:, 0] >= 0
                if name == "Patches":  # they keep exactly their height above the cloth
                    w, st = weights_of(obs[name]), stances[n]
                    f = lambda x: np.where(left, jacket_at(st, x, "L"), jacket_at(st, x, "R"))
                    high = jacket(p)
                    for _ in range(4):
                        x, M_ = rig.skin(st, w, p + dp)
                        x = x.astype(np.float32)
                        k4 = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], dtype=np.float32)
                        g = sum(ki * f(x + ki * 3e-3)[:, None] for ki in k4) / 1.2e-2
                        step = np.clip((high - f(x)) / np.maximum((g * g).sum(1), 0.2), -0.03, 0.03)[:, None] * g
                        dp = dp + np.einsum("nij,nj->ni", np.linalg.inv(M_), step)
                    print(f"  {name:9s} height off by {np.abs(f(rig.skin(st, w, p + dp)[0].astype(np.float32)) - high).max():.4f}")
            for side, on in (("L", left), ("R", ~left)):
                # Below a third of a millimetre on a 2 m figure nothing is worth storing.
                keep = on & (length(dp) > 0.0022)
                if length(dp[on]).max() > 0.012:
                    morphs.setdefault(name, {})[f"{n}.{side}"] = (dp * keep[:, None] * S, dn * keep[:, None], keep)
    calm, glad = (np.concatenate([v for (v, _, _), _ in c]) for c in (chunks, bright))
    nc, ng = (np.concatenate([q for (_, q, _), _ in c]) for c in (chunks, bright))
    morphs["FaceDetails"] = {"Glad": ((glad - calm) * S, ng - nc, length((glad - calm).astype(np.float32)) > 1e-4)}

    # How much room each pose takes, from the skinned vertices themselves.
    for n in rig.POSES:
        cloud = []
        for name, ob in obs.items():
            p = np.empty(len(ob.data.vertices) * 3, dtype=np.float32); ob.data.vertices.foreach_get("co", p); p = p.reshape(-1, 3) / S
            w = {g.name: np.zeros(len(p)) for g in ob.vertex_groups}
            for v in ob.data.vertices:
                for g in v.groups:
                    w[ob.vertex_groups[g.group].name][v.index] = g.weight
            total = sum(w.values())
            cloud.append(rig.skin(stances[n], {b: x / total for b, x in w.items()}, p)[0])
        at, R, _ = stances[n].laptop()
        if not stances[n].spec["laptop"].get("hide"):  # base and open lid, as eight corners
            cloud.append(np.array([at + R @ np.array([x, y, z]) for x in (-LAP_W / 2, LAP_W / 2) for y in (-LAP_W / 3, LAP_W / 3) for z in (0, 0.02)]))
        c = np.concatenate(cloud) * S
        frames[n] = {k_: round(float(v), 4) for k_, v in dict(top=c[:, 2].max(), base=-c[:, 2].min(), left=-c[:, 0].min(), right=c[:, 0].max(), front=-c[:, 1].min(), back=c[:, 1].max()).items()}
        shown[n] = dict(morphs={f"{m}": 1.0 for name in cloth for m in morphs.get(name, {}) if m.startswith(n)})
        if n == "StandWave":
            shown[n]["morphs"]["Glad"] = 1.0
    print("FRAMES", frames)
    print("GLB bytes, plain -> packed:", k.export_glb(OUT, everything, clips=rig.clips(stances, frames), morphs=morphs, extras={n: {"curl": a} for n, a in rig.curl_axes().items()}))
    for name, keys in morphs.items():  # for the previews only: the file above already carries them
        ob = obs[name]
        co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32); ob.data.vertices.foreach_get("co", co)
        ob.shape_key_add(name="Basis")
        for key, (dp, _, _) in keys.items():
            ob.shape_key_add(name=key).data.foreach_set("co", (co.reshape(-1, 3) + dp).astype(np.float32).ravel())

os.makedirs(TMP, exist_ok=True)
rig.store(os.path.join(TMP, "poses.json"), {n: stances[n] for n in rig.POSES}, shown or {n: dict(morphs={}) for n in rig.POSES})
bpy.context.preferences.filepaths.save_version = 0
if plinth:  # preview only: the page adds the same grain from the engine's noise texture
    nt = stone.node_tree
    noise, bump = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 110, 6
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.14, 0.01
    nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED").inputs["Normal"])
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in everything if o.type == "MESH")
print(f"AVATAR {os.path.getsize(OUT) / 1048576:.2f} MB, {tris} tris, {time.time() - t0:.1f}s")

wanted = [v for v in RENDERS if v in ARGS] or list(RENDERS)
extra = (["--draft"] if "--draft" in ARGS or "--quick" in ARGS else []) + [f for f in ("--around", "--close") if f in ARGS]
jobs = [subprocess.Popen([bpy.app.binary_path, "--background", "--python", os.path.abspath(__file__), "--", "--view", v, *extra], stdout=subprocess.DEVNULL) for v in wanted]
codes = [j.wait() for j in jobs]
print(f"RENDERS {dict(zip(wanted, codes))} {time.time() - t0:.1f}s")
sys.exit(max(codes))
