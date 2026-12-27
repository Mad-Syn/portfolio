"""The avatar's joints and its four chapter poses.

A pose is written the way one would direct a person: where each limb points, where the palm faces, how far the fingers
curl. `Stance` turns that into one world rotation per bone; from there come the skin, the fitted cloth, the previews and
the glTF animations. The character faces -Y, its left hand is +X.
"""
import json
import math
import os
import sys

import numpy as np

S = 0.415


def unit(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


def spin(axis, angle):
    """Rotation matrix about an axis."""
    x, y, z = unit(axis)
    c, s = math.cos(angle), math.sin(angle)
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


def between(a, b):
    """Shortest rotation that takes direction a to direction b."""
    a, b = unit(a), unit(b)
    n = np.cross(a, b)
    if np.linalg.norm(n) < 1e-9:
        return np.eye(3) if a @ b > 0 else spin((1, 0, 0), math.pi)
    return spin(n, math.atan2(np.linalg.norm(n), a @ b))


def euler(x=0.0, y=0.0, z=0.0):
    """Degrees. x leans back (+) or forward (-), y rolls towards its left (+), z turns to its left (+)."""
    r = math.radians
    return spin((0, 0, 1), r(z)) @ spin((0, 1, 0), r(y)) @ spin((1, 0, 0), r(-x))


# ── the typing pose, in joint positions: every limb takes its length from here ──
SEAT = dict(hip=(0.27, -0.06, 0.28), knee=(0.31, -1.12, 0.32), ankle=(0.31, -1.10, -0.96), shoulder=(0.55, 0.02, 1.44), elbow=(0.76, -0.10, 0.80), wrist=(0.31, -0.76, 0.90))
span = lambda a, b: float(np.linalg.norm(np.subtract(SEAT[a], SEAT[b])))
THIGH, SHIN, UPPER, FORE = span("hip", "knee"), span("knee", "ankle"), span("shoulder", "elbow"), span("elbow", "wrist")
tup = lambda v: tuple(float(x) for x in v)

# ── rest: upright, legs a hand apart, arms well clear of the body, elbows and knees soft ──
HIP = SEAT["hip"]
KNEE = tup(np.array(HIP) + THIGH * unit((0.055, -0.045, -1)))
ANKLE = tup(np.array(KNEE) + SHIN * unit((0.020, 0.050, -1)))
SHOULDER = SEAT["shoulder"]
ELBOW = tup(np.array(SHOULDER) + UPPER * unit((0.60, -0.02, -0.80)))
WRIST = tup(np.array(ELBOW) + FORE * unit((0.46, -0.24, -0.85)))
NECK = (0, 0.04, 1.86)
COLLAR = (0.22, 0.02, 1.46)

W = np.array(WRIST)
D = unit(np.subtract(WRIST, ELBOW))
UP = unit(np.array([1.0, 0.0, 0.55]) - D * (np.array([1.0, 0.0, 0.55]) @ D))
LAT = np.cross(UP, D)  # away from the thumb

# Two phalanges per finger. The typing curl comes from the seated hand, the rest is open.
FINGERS, KNUCKLE, TYPING = {}, {}, {}
for name, off, ln, r, lift in [("Index", -0.074, 0.224, 0.0335, 0.0), ("Middle", -0.024, 0.245, 0.0345, 0.012), ("Ring", 0.027, 0.229, 0.0325, 0.004), ("Pinky", 0.074, 0.180, 0.0285, -0.004)]:
    frame = np.stack([D, LAT, UP], 1)
    a4, b4 = np.array([ln * 0.56, off * 0.22, 0.022 + lift]), np.array([ln * 0.36, off * 0.05, -(0.105 + lift)])
    a = unit((1, off * 1.9, -0.10)) * np.linalg.norm(a4)
    b = unit((1, off * 1.6, -0.34)) * np.linalg.norm(b4)
    base = W + D * (0.215 - abs(off) * 0.35) + LAT * off
    mid = base + frame @ a
    FINGERS[name] = ([base, mid, mid + frame @ b], [r * 1.12, r * 0.98, r * 0.74])
    if name != "Pinky":
        KNUCKLE[name], TYPING[name] = (base, mid), (between(a, a4), between(b, b4))
THUMB = ([W + D * 0.055 - LAT * 0.050 - UP * 0.010, W + D * 0.130 - LAT * 0.145 - UP * 0.022, W + D * 0.205 - LAT * 0.212 - UP * 0.040], [0.046, 0.038, 0.029])

# ── bones ──
flip = lambda v: np.array([-v[0], v[1], v[2]], dtype=np.float64)
REST, PARENT = {"Pelvis": (0, 0, 0.20), "Torso": (0, 0.06, 0.42), "Head": NECK}, {"Pelvis": None, "Torso": "Pelvis", "Head": "Torso"}
for side in "LR":
    at = (lambda v: np.array(v, dtype=np.float64)) if side == "L" else flip
    for bone, pos, up in [("Shoulder", COLLAR, "Torso"), ("Arm", SHOULDER, "Shoulder"), ("Forearm", ELBOW, "Arm"), ("Hand", WRIST, "Forearm"), ("Thumb", THUMB[0][0], "Hand"),
                          *[(f, KNUCKLE[f][0], "Hand") for f in KNUCKLE], *[(f"{f}Tip", KNUCKLE[f][1], f) for f in KNUCKLE],
                          ("Leg", HIP, "Pelvis"), ("Shin", KNEE, "Leg"), ("Foot", ANKLE, "Shin")]:
        REST[f"{bone}{side}"] = at(pos)
        PARENT[f"{bone}{side}"] = up if up in ("Torso", "Pelvis") else f"{up}{side}"
REST = {k: np.array(v, dtype=np.float64) for k, v in REST.items()}
FAN = {"Index": -1, "Middle": 0, "Ring": 1}
ARM_CHAIN = ["ShoulderR", "ArmR", "ForearmR", "HandR", "ThumbR", *(f"{f}{t}R" for f in KNUCKLE for t in ("", "Tip"))]
FLOOR, SOLE_DROP = -1.350, 0.390  # the ground, and how far the ankle stands above it

# ── poses ──
# arm: upper arm, forearm, fingers, back of the hand, curl of the fingers in degrees (or "typing"), thumb, how high the shoulder is
# drawn, how far the fingers spread and how much more each one curls than the last, from the index to the little finger.
# KEYS puts a hand on the laptop instead, wherever that is: the wrist's place and the elbow's direction are given, the arm follows.
# leg: thigh and shin directions with a foot pitch and yaw, or ("plant", x, y, yaw) to put the sole on the ground there.
ARM = lambda upper, fore, hand, back, curl=12, thumb=0, shrug=0, splay=0, fan=0: dict(upper=upper, fore=fore, hand=hand, back=back, curl=curl, thumb=thumb, shrug=shrug, splay=splay, fan=fan)
KEYS = lambda x, out, press=0.0: dict(keys=(x, 0.325, 0.205 - press), out=out, hand=(-0.13 * np.sign(x), -0.99, 0.02), back=(0, 0.02, 1), curl="typing", thumb=26, shrug=0, splay=0, fan=0)
seat = lambda a, b: np.subtract(SEAT[b], SEAT[a])
x_ = lambda v: (-v[0], v[1], v[2])
type_arm = lambda m: ARM(m(seat("shoulder", "elbow")), m(seat("elbow", "wrist")), m((-0.13, -0.99, 0)), (0, 0, 1), "typing", 26)
# A wave from the elbow: the upper arm hangs low, the forearm leans out, the wrist trails a little and the open fingers are at ease.
WAVE = lambda tilt, reach: ARM((-0.70, -0.30, -0.52), unit((-0.36 + tilt, -0.34, 0.90)), unit((-0.17 + tilt * 1.4, -0.16, 1.0)), (0.22, 1.0, 0.16), reach, -16, 3, 9, 6)
# The conductor's right hand: `up` lifts the forearm for the top of the stroke.
# It stays below the lattice behind his shoulders and well in front of it.
BEAT = lambda up: ARM((-0.50, -0.40, -0.76), unit((-0.34, -0.80 + up * 0.20, 0.30 + up * 0.62)), unit((-0.24, -0.92 + up * 0.26, 0.12 + up * 0.80)), (-0.26, 0.26, 0.93), 13 - up * 6, 6, 2, 5, 9)

POSES = {
    "SeatTyping": dict(
        pelvis=(0, 0, 0), arms=dict(L=type_arm(tuple), R=type_arm(x_)),
        legs=dict(L=(seat("hip", "knee"), seat("knee", "ankle"), 0, 0), R=(x_(seat("hip", "knee")), x_(seat("knee", "ankle")), 0, 0)),
        laptop=dict(at=(0, -1.085, 0.700), turn=np.eye(3), lid=112), plinth=True),
    # Weight on the left leg, the right knee soft, the closed laptop under the left hand.
    "StandWave": dict(
        pelvis=("stand", 0.050, -0.41), hips=euler(y=-3.0, z=4), torso=euler(x=1.5, y=2.5, z=2), head=euler(y=-7.5, z=-5),
        arms=dict(R=WAVE(0.0, 9), L=ARM((0.50, 0.10, -0.86), (0.02, -0.20, -0.98), (0.00, -0.08, -1), (1, 0.05, 0.0), 58, 20)),
        legs=dict(L=("plant", 0.330, -0.36, 10), R=("plant", -0.420, -0.50, -20)),
        laptop=dict(hold="L", lid=0)),
    # Adrift: ten degrees off the upright, one knee up and one leg trailing. The open laptop hovers in front of him and he keeps typing.
    "ZeroGFloat": dict(
        pelvis=(0, 0.05, 1.05), hips=euler(x=14, y=-7, z=3), torso=euler(x=10, y=-5, z=2), head=euler(x=-10, y=4, z=-3),
        arms=dict(R=KEYS(-0.31, (-0.80, 0.30, -0.55)), L=KEYS(0.31, (0.80, 0.30, -0.55))),
        legs=dict(L=((0.18, -0.90, -0.24), (0.06, 0.02, -1), 26, 8), R=((-0.16, -0.62, -0.76), (-0.08, 0.52, -0.85), 34, -8)),
        laptop=dict(at=(-0.02, -1.36, 1.66), turn=euler(x=6, y=-5, z=3), lid=116)),
    # At ease on both feet, the weight on the left one. The right hand is raised to the shoulder and gives the beat, the left arm hangs.
    "ConductRing": dict(
        pelvis=("stand", 0.045, -0.41), hips=euler(y=-2.5, z=-4), torso=euler(x=2, y=2, z=-6), head=euler(y=-3, z=-5),
        arms=dict(R=BEAT(0.0), L=ARM((0.34, 0.05, -0.94), (0.15, -0.24, -0.96), (0.06, -0.14, -0.99), (0.96, 0.20, 0.05), 26, 6, 0, 3, 5)),
        legs=dict(L=("plant", 0.330, -0.36, 14), R=("plant", -0.400, -0.52, -22)),
        laptop=dict(at=(0.95, 0.55, 0.45), turn=np.eye(3), lid=0, hide=True)),
}
# The right arm alone, for gestures laid over any pose: both ends of a wave and the top of the conductor's stroke.
GESTURES = {
    "WaveIn": ("StandWave", WAVE(0.36, 6)), "WaveOut": ("StandWave", WAVE(-0.34, 12)),
    "ConductLift": ("ConductRing", BEAT(0.42)),
}
RENDERS = {"SeatTyping": "pose-hero-seat", "StandWave": "pose-about-wave", "ZeroGFloat": "pose-depth-float", "ConductRing": "pose-prelude-conduct"}


class Stance:
    """One world rotation and one position per bone."""

    def __init__(self, spec):
        self.spec, self.R, self.H = spec, {}, {}
        R, H = self.R, self.H
        hips = spec.get("hips", np.eye(3))
        R["Pelvis"], R["Torso"] = hips, spec.get("torso", np.eye(3))
        at = spec["pelvis"]
        if isinstance(at[0], str):
            # Stand him on the leg that carries the weight: nearly straight, the sole on the ground (or `lift` above it).
            lift = at[3] if len(at) > 3 else 0
            leg = THIGH + SHIN
            H["Pelvis"] = REST["Pelvis"] + np.array([at[1], at[2] - REST["Pelvis"][1], 0])
            foot = np.array([0.33, -0.36, FLOOR + SOLE_DROP + lift])
            hip = H["Pelvis"] + hips @ (REST["LegL"] - REST["Pelvis"])
            flat = np.hypot(*(foot - hip)[:2])
            H["Pelvis"][2] += foot[2] + math.sqrt((leg * 0.9965) ** 2 - flat ** 2) - hip[2]
        else:
            H["Pelvis"] = REST["Pelvis"] + np.array(at)
        self.follow("Torso")
        R["Head"] = R["Torso"] @ spec.get("head", np.eye(3))
        self.follow("Head")
        for side in "LR":
            self.arm(side, spec["arms"][side])
            self.leg(side, spec["legs"][side])

    def follow(self, bone):
        up = PARENT[bone]
        self.H[bone] = self.H[up] + self.R[up] @ (REST[bone] - REST[up])

    def arm(self, s, a):
        R, m = self.R, 1 if s == "L" else -1
        side = (lambda v: np.array(v)) if s == "L" else flip
        R[f"Shoulder{s}"] = R["Torso"] @ spin((0, 1, 0), -m * math.radians(a["shrug"]))
        self.follow(f"Shoulder{s}")
        up = R[f"Shoulder{s}"]
        if "keys" in a:  # two bones and a wrist: the elbow swings out to the side that is asked for
            at, lap, _ = self.laptop()
            a = {**a, "hand": lap @ a["hand"], "back": lap @ a["back"]}
            here = self.H[f"Shoulder{s}"] + up @ (REST[f"Arm{s}"] - REST[f"Shoulder{s}"])
            reach = at + lap @ np.array(a["keys"]) - here
            far = min(np.linalg.norm(reach), (UPPER + FORE) * 0.995)
            along, n = (UPPER ** 2 - FORE ** 2 + far ** 2) / (2 * far), np.array(a["out"], dtype=float)
            bow = unit(n - unit(reach) * (n @ unit(reach))) * math.sqrt(max(0, UPPER ** 2 - along ** 2))
            a["upper"] = unit(reach) * along + bow
            a["fore"] = unit(reach) * far - a["upper"]
        for bone, tail, to in ((f"Arm{s}", f"Forearm{s}", a["upper"]), (f"Forearm{s}", f"Hand{s}", a["fore"])):
            R[bone] = between(up @ (REST[tail] - REST[bone]), to) @ up
            self.follow(bone)
            up = R[bone]
        # The hand is aimed whole: fingers along `hand`, its back towards `back`.
        d, d0, u0 = unit(a["hand"]), side(D), side(UP)
        u = unit(np.array(a["back"]) - d * (np.array(a["back"]) @ d))
        R[f"Hand{s}"] = np.stack([d, u, np.cross(d, u)], 1) @ np.stack([d0, u0, np.cross(d0, u0)], 1).T
        self.follow(f"Hand{s}")
        curl, hand, axis = a["curl"], R[f"Hand{s}"], np.cross(d0, -u0)
        for f in KNUCKLE:
            for i, t in enumerate(("", "Tip")):
                bone = f"{f}{t}{s}"
                if curl == "typing":
                    F = np.stack([D, LAT, UP], 1)
                    turn = F @ TYPING[f][i] @ F.T
                    turn = turn if s == "L" else np.diag([-1, 1, 1]) @ turn @ np.diag([-1, 1, 1])
                    R[bone] = hand @ turn
                else:
                    step = FAN[f]
                    R[bone] = hand @ spin(u0, m * math.radians(a["splay"] * step)) @ spin(axis, math.radians((curl + a["fan"] * step) * (0.75 if i == 0 else 1.7)))
                self.follow(bone)
        R[f"Thumb{s}"] = hand @ spin(u0, m * math.radians(a["thumb"])) @ spin(axis, math.radians(max(0, a["thumb"]) * 0.5))
        self.follow(f"Thumb{s}")

    def leg(self, s, spec):
        R = self.R
        self.follow(f"Leg{s}")
        if isinstance(spec[0], str):
            _, x, y, yaw = spec
            hip = self.H[f"Leg{s}"]
            foot = np.array([x, y, FLOOR + SOLE_DROP])
            reach = foot - hip
            far = min(np.linalg.norm(reach), (THIGH + SHIN) * 0.9995)
            along = (THIGH ** 2 - SHIN ** 2 + far ** 2) / (2 * far)
            ahead = np.array([0.35 * np.sign(x) * abs(math.sin(math.radians(yaw))), -1.0, 0.0])
            n = unit(ahead - unit(reach) * (ahead @ unit(reach)))
            knee = hip + unit(reach) * along + n * math.sqrt(max(0, THIGH ** 2 - along ** 2))
            thigh, shin, pitch = knee - hip, hip + unit(reach) * far - knee, 0
            planted = True
        else:
            thigh, shin, pitch, yaw = spec
            planted = False
        leg, sh, ft = f"Leg{s}", f"Shin{s}", f"Foot{s}"
        base = R["Pelvis"]
        R[leg] = between(base @ (REST[sh] - REST[leg]), thigh) @ base
        self.follow(sh)
        R[sh] = between(R[leg] @ (REST[ft] - REST[sh]), shin) @ R[leg]
        self.follow(ft)
        # Planted soles lie flat; hanging feet follow the shin and let the toes drop.
        R[ft] = spin((0, 0, 1), math.radians(yaw)) if planted or (pitch == 0 and yaw == 0) else R[sh] @ euler(z=yaw) @ spin((1, 0, 0), math.radians(pitch))

    def laptop(self):
        """Position, turn (the lid opens away from the viewer at identity) and lid angle in degrees."""
        spec = self.spec["laptop"]
        if "hold" not in spec:
            return np.array(spec["at"], dtype=float), spec["turn"], spec["lid"]
        # Carried on edge: the hinge down in the fingers, the lid against the leg.
        s = spec["hold"]
        hand, wrist = self.R[f"Hand{s}"], self.H[f"Hand{s}"]
        lean = spin((0, 1, 0), math.radians(-15)) @ spin((1, 0, 0), math.radians(-14))
        turn = lean @ np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], 1).astype(float)
        grip = wrist + hand @ (D * 0.315 - UP * 0.098)
        return grip + lean @ np.array([0, 0, 0.440]), turn, 0


local = lambda st, bone, p: p if st is None else ((p - st.H[bone]) @ st.R[bone] + REST[bone]).astype(np.float32)
turn = lambda st, bone: np.eye(3) if st is None else st.R[bone]


def limb(st, bone, p):
    """Like `local`, with the right side mirrored, so one formula serves both limbs."""
    q = local(st, bone, p)
    if st is not None and bone.endswith("R"):
        q = q * np.array([-1, 1, 1], dtype=np.float32)
    return q


def joints(st, side, *bones):
    """Where the joints are now. `Hand` and `Foot` are the ends of the forearm and the shin."""
    if st is None:
        return [REST[f"{b}L"] for b in bones]
    return [st.H[f"{b}{side}"] for b in bones]


def skin(st, weights, p, n=None):
    """Linear blend skinning, exactly as the browser does it. Returns points and the blended matrices."""
    M, t = np.zeros((len(p), 3, 3)), np.zeros((len(p), 3))
    for bone, w in weights.items():
        M += w[:, None, None] * st.R[bone]
        t += w[:, None] * (st.H[bone] - st.R[bone] @ REST[bone])
    return np.einsum("nij,nj->ni", M, p) + t, M


# ── Blender side ──
def quat(R):
    from mathutils import Matrix
    q = Matrix(R.tolist()).to_quaternion()
    return [q.w, q.x, q.y, q.z]


def store(path, stances, extra):
    """Everything a preview needs, for the child processes."""
    out = {}
    for name, st in stances.items():
        at, R, lid = st.laptop()
        out[name] = dict(bones={b: dict(R=st.R[b].tolist(), H=st.H[b].tolist()) for b in REST}, laptop=dict(at=at.tolist(), R=R.tolist(), lid=lid, hide=st.spec["laptop"].get("hide", False)), plinth=st.spec.get("plinth", False), **extra[name])
    with open(path, "w") as f:
        json.dump(out, f)


SHOTS = {  # camera, target, lens
    "SeatTyping": ((-2.75, -4.6, 1.50), (0.0, -0.18, 0.13), 74), "StandWave": ((-1.25, -5.2, 1.15), (-0.02, -0.12, 0.55), 72),
    "ZeroGFloat": ((3.05, -4.45, 1.00), (0.0, -0.32, 0.62), 72), "ConductRing": ((1.55, -5.1, 1.10), (0.0, -0.10, 0.70), 66),
}


def render(name, out, scale, draft=False):
    """Poses the saved figure and photographs it."""
    import bpy
    from mathutils import Matrix, Vector

    import sdf_kit as k
    with open(os.path.join(out, "poses.json")) as f:
        pose = json.load(f)[name]
    root = bpy.data.objects["AvatarRoot"]
    for bone in REST:  # parents come first
        pb = root.pose.bones[bone]
        rot = Matrix(pose["bones"][bone]["R"]).to_4x4() @ pb.bone.matrix_local.to_3x3().to_4x4()
        pb.matrix = Matrix.Translation(Vector(pose["bones"][bone]["H"]) * scale) @ rot
        bpy.context.view_layer.update()
    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.data.shape_keys:
            for key in ob.data.shape_keys.key_blocks:
                if key.name != "Basis":
                    key.value = pose["morphs"].get(key.name, 0)
    lap = bpy.data.objects["HeroLaptop"]
    lap.matrix_world = Matrix.Translation(Vector(pose["laptop"]["at"]) * scale) @ Matrix(pose["laptop"]["R"]).to_4x4() @ Matrix.Rotation(math.pi, 4, "Z")
    bpy.data.objects["LidPivot"].rotation_euler.x = -math.radians(pose["laptop"]["lid"])
    for ob in lap.children_recursive:
        ob.hide_render = pose["laptop"]["hide"]
    for ob in bpy.data.objects:
        if ob.name.startswith("Plinth"):
            ob.hide_render = not pose["plinth"]
    k.studio(480 if draft else 800, 16 if draft else 40)
    if name in ("StandWave", "ConductRing"):  # the studio floor, for the contact shadow. The other two do not stand on it.
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, FLOOR * scale))
        bpy.context.object.data.materials.append(k.material("Floor", "#d9d6cf", 0.95, vertex_color=False))
    if name == "ConductRing":
        # Stands in for the lattice halo of the page: HALO in Avatar.ts, turned to face this camera.
        cam = Vector(SHOTS[name][0]).to_2d().normalized()
        for r in (1.0, 1.34):
            bpy.ops.mesh.primitive_torus_add(major_radius=r * 0.60, minor_radius=0.007, major_segments=96, location=(-cam.x * 0.80, -cam.y * 0.80, 1.30))
            ring = bpy.context.object
            ring.rotation_euler = (Matrix.Rotation(math.atan2(cam.x, -cam.y), 3, "Z") @ Matrix.Rotation(math.radians(-13), 3, "Y") @ Matrix.Rotation(math.radians(60), 3, "X")).to_euler()
            ring.data.materials.append(k.material("Ring", "#1e7a5c", 0.5, vertex_color=False))
    views = {"": SHOTS[name]}
    if "--around" in sys.argv:  # extra angles while working on a pose
        loc, target, lens = SHOTS[name]
        views.update({"-side": ((-5.4, -0.6, 1.0), target, lens), "-back": ((2.4, 4.8, 1.4), target, lens), "-left": ((4.6, -2.8, 1.0), target, lens)})
    if "--close" in sys.argv:  # his head and chest from three sides, to judge seams, hair and patches
        at = Vector(pose["bones"]["Head"]["H"]) * scale + Vector((0, 0, 0.02))
        views.update({"-close": (tuple(at + Vector((-0.3, -4.6, 0.25))), tuple(at), 118), "-close-r": (tuple(at + Vector((-3.4, -3.1, 0.35))), tuple(at), 118), "-close-l": (tuple(at + Vector((3.3, -3.2, 0.35))), tuple(at), 118), "-close-b": (tuple(at + Vector((1.2, 4.4, 1.1))), tuple(at), 118)})
    for tag, (loc, target, lens) in views.items():
        k.shoot(os.path.join(out, f"{RENDERS[name]}{tag}.png"), loc, target, lens)


# ── glTF side ──
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype=float)  # Blender's axes to glTF's


def clips(stances, frames):
    """Each pose as {node: (translation or None, quaternion xyzw)} in glTF axes, plus what the page wants to know about it."""
    def q(R):
        w, x, y, z = quat(C @ R @ C.T)
        return [x, y, z, w]
    out = {}
    for name, st in stances.items():
        rows = {}
        gesture = name in GESTURES
        for bone in ARM_CHAIN if gesture else REST:
            up = PARENT[bone]
            rows[bone] = (None if up else (C @ st.H[bone] * S).tolist(), q(st.R[bone] if up is None else st.R[up].T @ st.R[bone]))
        if not gesture:
            at, R, lid = st.laptop()
            rows["HeroLaptop"] = ((C @ at * S).tolist(), q(R @ spin((0, 0, 1), math.pi)))
            rows["LidPivot"] = (None, q(spin((1, 0, 0), -math.radians(lid))))
        out[name] = dict(rows=rows, extras=frames.get(name, {}))
    return out


def curl_axes():
    """The axis each finger closes about, for the typing motion. Same for both phalanges."""
    return {f"{f}{t}{s}": (C @ np.cross(D if s == "L" else flip(D), -(UP if s == "L" else flip(UP)))).round(5).tolist() for f in KNUCKLE for t in ("", "Tip") for s in "LR"}
