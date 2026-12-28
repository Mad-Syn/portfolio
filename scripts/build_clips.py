"""public/models/clips.bin + clips.json: every move of the actor, on his own skeleton.

    blender --background --python scripts/build_clips.py    (only for its numpy; nothing is drawn)

Sources: Quaternius' Universal Animation Library 1 and 2 (CC0), read from scripts/.tmp/vendor/. The packs use two skeletons, so each clip is
carried over in world space: the turn of a bone away from its T-pose is the same on both. Typing, writing on a board, refusing, looking around
and waving do not exist in the packs; they are posed here with two-bone IK. Three numbers per turn, sixteen bits each.
"""
import json
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VENDOR, OUT = os.path.join(HERE, ".tmp", "vendor"), os.path.join(HERE, "..", "public", "models")

# ── quaternions, x y z w ─────────────────────────────────────────────────────
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0)
    bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


inv = lambda q: q * np.array([-1, -1, -1, 1])
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def turn(q, v):
    t = 2 * np.cross(q[..., :3], v)
    return v + q[..., 3:] * t + np.cross(q[..., :3], t)


def about(axis, angle):
    a = np.asarray(angle, dtype=float) / 2
    return np.concatenate([np.sin(a)[..., None] * unit(np.asarray(axis, dtype=float)), np.cos(a)[..., None]], -1)


def between(a, b):
    a, b = unit(a), unit(b)
    return unit(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))


def of_matrix(m):
    from math import sqrt
    m = m / np.linalg.norm(m, axis=0, keepdims=True)
    k = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
    w, v = np.linalg.eigh(k)
    return v[:, w.argmax()]


def slerp(a, b, t):
    b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
    d = np.clip((a * b).sum(-1, keepdims=True), -1, 1)
    o = np.arccos(d)
    s = np.sin(o)
    near = s < 1e-4
    s = np.where(near, 1, s)
    return unit(np.where(near, a + (b - a) * t, (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / s))


# ── reading a skeleton and its clips ─────────────────────────────────────────
class Pack:
    def __init__(self, path, standing=False):
        raw = open(path, "rb").read()
        if path.endswith(".glb"):
            n = struct.unpack("<I", raw[12:16])[0]
            self.doc, self.blob = json.loads(raw[20:20 + n]), raw[28 + n:]
        else:
            self.doc = json.loads(raw)
            self.blob = open(os.path.join(os.path.dirname(path), os.path.basename(self.doc["buffers"][0]["uri"])), "rb").read()
        self.nodes = self.doc["nodes"]
        self.id = {n.get("name", str(i)): i for i, n in enumerate(self.nodes)}
        self.up = {c: i for i, n in enumerate(self.nodes) for c in n.get("children", [])}
        skin = self.doc["skins"][0]
        self.joints = skin["joints"]
        bind = self.read(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.rest, self.at = {}, {}
        for j, m in zip(self.joints, bind):
            w = np.linalg.inv(m)
            self.rest[j], self.at[j] = of_matrix(w[:3, :3]), w[:3, 3]
        if standing:  # the T-pose as the nodes themselves hold it
            for j in self.joints:
                q, p, i = np.array([0, 0, 0, 1.0]), np.zeros(3), j
                while i is not None:
                    n = self.nodes[i]
                    r = np.array(n.get("rotation", [0, 0, 0, 1]), dtype=float)
                    p = np.array(n.get("translation", [0, 0, 0]), dtype=float) + turn(r, p * np.array(n.get("scale", [1, 1, 1]), dtype=float))
                    q, i = mul(r, q), self.up.get(i)
                self.rest[j], self.at[j] = unit(q), p
        self.clips = {a["name"]: a for a in self.doc.get("animations", [])}

    def read(self, i):
        a = self.doc["accessors"][i]
        v = self.doc["bufferViews"][a["bufferView"]]
        kind = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}[a["componentType"]]
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        out = np.frombuffer(self.blob, dtype=kind, count=a["count"] * width, offset=v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, width).astype(float)
        return out / np.iinfo(kind).max if a.get("normalized") else out

    def world(self, name, fps):
        """World turn and place of every joint over time."""
        clip = self.clips[name]
        tracks, end = {}, 0
        for c in clip["channels"]:
            s = clip["samplers"][c["sampler"]]
            t = self.read(s["input"])[:, 0]
            v = self.read(s["output"])
            if s.get("interpolation") == "CUBICSPLINE":
                v = v[1::3]
            tracks[(c["target"]["node"], c["target"]["path"])] = (t, v)
            end = max(end, t[-1])
        n = max(2, round(end * fps) + 1)
        T = np.linspace(0, end, n)
        turns, places = {}, {}

        def local(i):
            node = self.nodes[i]
            q = np.tile(node.get("rotation", [0, 0, 0, 1]), (n, 1)).astype(float)
            p = np.tile(node.get("translation", [0, 0, 0]), (n, 1)).astype(float)
            if (i, "rotation") in tracks:
                t, v = tracks[(i, "rotation")]
                k = np.clip(np.searchsorted(t, T, "right") - 1, 0, max(len(t) - 2, 0))
                if len(t) > 1:
                    q = slerp(v[k], v[k + 1], np.clip((T - t[k]) / (t[k + 1] - t[k]), 0, 1)[:, None])
                else:
                    q = np.tile(v[0], (n, 1))
            if (i, "translation") in tracks:
                t, v = tracks[(i, "translation")]
                p = np.stack([np.interp(T, t, v[:, a]) for a in range(3)], 1)
            return q, p

        def solve(i):
            if i in turns:
                return turns[i], places[i]
            q, p = local(i)
            if i in self.up:
                Q, P = solve(self.up[i])
                scale = self.nodes[self.up[i]].get("scale", [1, 1, 1])[0]
                q, p = mul(Q, q), P + turn(Q, p * scale)
            turns[i], places[i] = unit(q), p
            return turns[i], places[i]
        for j in self.joints:
            solve(j)
        return T, turns, places


ME = Pack(os.path.join(OUT, "actor.glb"), standing=True)  # the finished figure: exporting may turn a bone's own axes
BONES = [ME.nodes[j]["name"] for j in ME.joints]
PARENT = [BONES.index(ME.nodes[ME.up[j]]["name"]) if ME.up.get(j) in ME.joints else -1 for j in ME.joints]
REST = np.array([ME.rest[j] for j in ME.joints])
AT = np.array([ME.at[j] for j in ME.joints])
B = {b: i for i, b in enumerate(BONES)}
ORDER = sorted(range(len(BONES)), key=lambda i: sum(1 for _ in iter(lambda c=[i]: c.__setitem__(0, PARENT[c[0]]) or c[0], -1)))
OFFSET = np.array([turn(inv(REST[p]), AT[i] - AT[p]) if p >= 0 else AT[i] for i, p in enumerate(PARENT)])

NAMES = {"root": "root", "pelvis": "DEF-hips", "spine_01": "DEF-spine.001", "spine_02": "DEF-spine.002", "spine_03": "DEF-spine.003", "neck_01": "DEF-neck", "Head": "DEF-head"}
for s, S in (("l", "L"), ("r", "R")):
    NAMES |= {f"clavicle_{s}": f"DEF-shoulder.{S}", f"upperarm_{s}": f"DEF-upper_arm.{S}", f"lowerarm_{s}": f"DEF-forearm.{S}", f"hand_{s}": f"DEF-hand.{S}", f"thigh_{s}": f"DEF-thigh.{S}", f"calf_{s}": f"DEF-shin.{S}", f"foot_{s}": f"DEF-foot.{S}", f"ball_{s}": f"DEF-toe.{S}"}
    for f in ("index", "middle", "ring", "pinky"):
        NAMES |= {f"{f}_0{i}_{s}": f"DEF-f_{f}.0{i}.{S}" for i in (1, 2, 3)}
    NAMES |= {f"thumb_0{i}_{s}": f"DEF-thumb.0{i}.{S}" for i in (1, 2, 3)}


class Clip:
    """World turns (frames, bones, 4) and the pelvis (frames, 3), plus the root's own travel."""

    def __init__(self, T, Q, hip, root):
        self.T, self.Q, self.hip, self.root = T, Q, hip, root

    def copy(self):
        return Clip(self.T.copy(), self.Q.copy(), self.hip.copy(), self.root.copy())

    def local(self):
        L = self.Q.copy()
        for i, p in enumerate(PARENT):
            if p >= 0:
                L[:, i] = mul(inv(self.Q[:, p]), self.Q[:, i])
        return unit(L)

    def places(self):
        P = np.zeros((len(self.T), len(BONES), 3))
        for i in ORDER:
            p = PARENT[i]
            P[:, i] = self.root if p < 0 else self.hip if i == B["pelvis"] else P[:, p] + turn(self.Q[:, p], OFFSET[i])
        return P


def carry(pack, name, fps=24):
    T, turns, places = pack.world(name, fps)
    same = "pelvis" in pack.id
    src = [pack.id.get(b if same else NAMES.get(b, "")) for b in BONES]
    Q = np.zeros((len(T), len(BONES), 4))
    for i in ORDER:
        j, p = src[i], PARENT[i]
        if j is None or j not in pack.rest:
            Q[:, i] = mul(Q[:, p], mul(inv(REST[p]), REST[i])[None]) if p >= 0 else REST[i]
        else:
            Q[:, i] = mul(mul(turns[j], inv(pack.rest[j])[None]), REST[i][None])
    h, r = pack.id["pelvis" if same else "DEF-hips"], pack.id["root"]
    k = AT[B["pelvis"]][1] / pack.at[h][1]
    root = (places[r] - pack.at[r]) * k
    hip = AT[B["pelvis"]] + (places[h] - pack.at[h]) * k
    return Clip(T, unit(Q), hip, root + AT[B["root"]])


def tree(i):
    out = [i]
    for j in ORDER:
        if PARENT[j] in out and j not in out:
            out.append(j)
    return out


def rotate(c, bone, q):
    """Turns a bone and all that hangs on it, in world axes."""
    for i in tree(B[bone]):
        c.Q[:, i] = unit(mul(np.broadcast_to(q, c.Q[:, i].shape), c.Q[:, i]))


def reach(c, side, goal, pole):
    """Two-bone IK: the wrist to `goal`, the elbow towards `pole` (both per frame, world)."""
    up, low, hand = f"upperarm_{side}", f"lowerarm_{side}", f"hand_{side}"
    P = c.places()
    a, b, d = P[:, B[up]], P[:, B[low]], P[:, B[hand]]
    l1, l2 = np.linalg.norm(b - a, axis=1), np.linalg.norm(d - b, axis=1)
    v = goal - a
    n = np.clip(np.linalg.norm(v, axis=1), 0.05, (l1 + l2) * 0.995)
    e = unit(v)
    side_ = pole - a
    side_ = unit(side_ - e * (side_ * e).sum(1, keepdims=True))
    x = (l1 ** 2 - l2 ** 2 + n ** 2) / (2 * n)
    y = np.sqrt(np.maximum(l1 ** 2 - x ** 2, 0))
    elbow = a + e * x[:, None] + side_ * y[:, None]
    rotate(c, up, between(b - a, elbow - a))
    P = c.places()
    rotate(c, low, between(P[:, B[hand]] - P[:, B[low]], a + e * n[:, None] - P[:, B[low]]))


def aim_hand(c, side, forward, palm):
    """Fingers along `forward`, the palm facing `palm`."""
    P = c.places()
    h = B[f"hand_{side}"]
    now_f = unit(P[:, B[f"middle_01_{side}"]] - P[:, h])
    across = P[:, B[f"index_01_{side}"]] - P[:, B[f"pinky_01_{side}"]]
    now_p = unit(np.cross(now_f, across)) * (1 if side == "l" else -1)
    q = between(now_f, np.broadcast_to(forward, now_f.shape))
    rotate(c, f"hand_{side}", q)
    p2 = turn(q, now_p)
    f = unit(np.broadcast_to(forward, now_f.shape))
    want = unit(np.broadcast_to(palm, f.shape) - f * (np.broadcast_to(palm, f.shape) * f).sum(1, keepdims=True))
    ang = np.arctan2((np.cross(p2, want) * f).sum(1), (p2 * want).sum(1))
    rotate(c, f"hand_{side}", about(f, ang))


def curl(c, side, finger, amount):
    """Bends a finger towards the palm; `amount` per joint in radians, (frames, 3) or three numbers."""
    amount = np.broadcast_to(np.asarray(amount, dtype=float), (len(c.T), 3))
    for k in (1, 2, 3):
        P = c.places()
        f = unit(P[:, B[f"{finger}_03_{side}"]] - P[:, B[f"{finger}_02_{side}"]])
        across = unit(P[:, B[f"index_01_{side}"]] - P[:, B[f"pinky_01_{side}"]])
        rotate(c, f"{finger}_0{k}_{side}", about(across * (-1 if side == "l" else 1), -amount[:, k - 1]))


def looped(c, seconds, fps=24):
    """The same clip played over and over for `seconds`."""
    n = round(seconds * fps) + 1
    m = len(c.T) - 1
    idx = np.arange(n) % m
    return Clip(np.arange(n) / fps, c.Q[idx].copy(), c.hip[idx].copy(), c.root[idx].copy())


def resample(c, seconds, fps=24):
    n = round(seconds * fps) + 1
    at = np.linspace(0, len(c.T) - 1, n)
    k = np.clip(at.astype(int), 0, len(c.T) - 2)
    t = (at - k)[:, None]
    return Clip(np.arange(n) / fps, slerp(c.Q[k], c.Q[k + 1], t[:, None]), c.hip[k] * (1 - t) + c.hip[k + 1] * t, c.root[k] * (1 - t) + c.root[k + 1] * t)


def relax_open(c, side, share=1.0):
    """Fingers from whatever they do towards nearly straight."""
    for f in ("index", "middle", "ring", "pinky", "thumb"):
        for k in (1, 2, 3):
            i = B[f"{f}_0{k}_{side}"]
            p = PARENT[i]
            rest = mul(c.Q[:, p], np.broadcast_to(mul(inv(REST[p]), REST[i]), c.Q[:, p].shape))
            new = slerp(c.Q[:, i], rest, share)
            rotate(c, f"{f}_0{k}_{side}", mul(new, inv(c.Q[:, i])))


def ease_arms(c, angle=0.16):
    """The packs are made for heroes: at rest their arms stand off like a gunslinger's. His hang."""
    for s, k in (("l", -1), ("r", 1)):
        rotate(c, f"upperarm_{s}", np.broadcast_to(about([0, 0, 1], k * angle), (len(c.T), 4)))
        rotate(c, f"lowerarm_{s}", np.broadcast_to(about([0, 0, 1], -k * angle * 0.35), (len(c.T), 4)))
    return c


# ── the hand-made clips ──────────────────────────────────────────────────────
TYPE_KEYS = 0.200  # the wrists hang this high over the seat's pelvis joint while typing on the lap


def typing(base, seconds, speed, seed, wrists, lean, nod):
    """Seated, both hands on a keyboard: every finger has its own strokes, the wrists drift from key to key, the head follows the lines."""
    c = resample(base, seconds)
    n, T = len(c.T), c.T
    rng = np.random.default_rng(seed)
    w = 2 * np.pi / seconds
    rotate(c, "spine_01", np.broadcast_to(about([1, 0, 0], lean * 0.5), (n, 4)))
    rotate(c, "spine_03", np.broadcast_to(about([1, 0, 0], lean * 0.5), (n, 4)))
    rotate(c, "neck_01", about([1, 0, 0], nod * 0.5 + 0.02 * np.sin(w * T)))
    rotate(c, "Head", mul(about([0, 1, 0], 0.07 * np.sin(w * T + 0.6)), about([1, 0, 0], nod * 0.5 + 0.02 * np.sin(2 * w * T))))
    hip = c.hip
    for s, sx in (("l", 1), ("r", -1)):
        drift = np.stack([0.014 * np.sin(w * T * 2 + sx), 0.004 * np.sin(w * T * 5 + sx), 0.010 * np.sin(w * T * 3 - sx)], 1)
        goal = hip + np.array([sx * wrists[0], wrists[1], wrists[2]]) + drift
        reach(c, s, goal, hip + np.array([sx * 0.62, 0.02, -0.02]))
        relax_open(c, s)
        aim_hand(c, s, unit(np.array([-sx * 0.20, -0.22, 1.0])), np.array([0, -1, 0]))
        for f, reach_ in (("index", 0.34), ("middle", 0.40), ("ring", 0.38), ("pinky", 0.30)):
            hits = np.zeros(n)
            for t0 in np.arange(rng.uniform(0, 0.3), seconds, 0.42 / speed):
                t0 += rng.uniform(-0.07, 0.07)
                gap = (T - t0 + seconds / 2) % seconds - seconds / 2
                hits += np.exp(-(gap / 0.045) ** 2)
            hits = np.clip(hits, 0, 1)
            curl(c, s, f, np.stack([reach_ + 0.26 * hits - 0.12 * (1 - hits), np.full(n, 0.48) + 0.10 * hits, np.full(n, 0.30)], 1))
        curl(c, s, "thumb", (0.05, 0.10, 0.15))
    for k in ("Q", "hip"):  # the seam of the loop
        v = getattr(c, k); v[-1] = v[0]
    return c


def look(base, seconds=3.2):
    """He gets his bearings: left, right, up at the wall."""
    c = looped(base, seconds)
    t = c.T / seconds
    yaw = np.interp(t, [0, .10, .30, .44, .66, .82, 1], [0, .15, .85, .85, -.80, -.72, 0])
    pitch = np.interp(t, [0, .3, .5, .7, .86, 1], [0, .05, -.18, .02, -.22, 0])
    k = np.exp(-0.5 * (np.arange(-6, 7) / 2.6) ** 2); k /= k.sum()
    yaw, pitch = (np.convolve(np.pad(v, 6, mode="edge"), k, "valid") for v in (yaw, pitch))
    for b, a in (("spine_03", .22), ("neck_01", .34), ("Head", .44)):
        rotate(c, b, mul(about([0, 1, 0], yaw * a), about([1, 0, 0], pitch * a)))
    return c


def wave(base, seconds=2.8, seated=False):
    """The right hand comes up beside the face, sways from the elbow three times and goes back."""
    c = looped(base, seconds)
    n, T = len(c.T), c.T
    up = np.clip(np.minimum(T / 0.42, (seconds - T) / 0.50), 0, 1)
    up = up * up * (3 - 2 * up)
    P0 = c.places()
    was = P0[:, B["hand_r"]]
    sho = P0[:, B["upperarm_r"]]
    sway = np.sin((T - 0.40) * 2 * np.pi * 1.55) * up
    goal = sho + np.stack([-0.225 - 0.085 * sway, 0.300 - 0.020 * np.abs(sway), np.full(n, 0.165)], 1)
    keep = c.copy()
    path = was + (goal - was) * up[:, None] + np.array([-0.10, 0, 0.09]) * (np.sin(np.pi * up))[:, None]
    reach(c, "r", path, sho + np.array([-0.55, -0.55, -0.05]))
    relax_open(c, "r")
    curl(c, "r", "index", (0.02, 0.10, 0.06)); curl(c, "r", "middle", (0.05, 0.12, 0.08)); curl(c, "r", "ring", (0.09, 0.15, 0.10)); curl(c, "r", "pinky", (0.12, 0.18, 0.10))
    f = unit(np.stack([-0.16 - 0.34 * sway, np.ones(n), np.full(n, 0.02)], 1))
    aim_hand(c, "r", f, np.array([0, 0, 1.0]))
    lk, ln = keep.local(), c.local()  # blended bone by bone, so the arm leaves and rejoins the base pose without a jump
    mixed = slerp(lk, ln, up[:, None, None])
    for i in ORDER:
        c.Q[:, i] = mixed[:, i] if PARENT[i] < 0 else mul(c.Q[:, PARENT[i]], mixed[:, i])
    c.Q = unit(c.Q)
    for b, a in (("Head", 0.10), ("neck_01", 0.05)):
        rotate(c, b, about([0, 0, 1], a * up))
    return c


def cheer(base, seconds=3.0):
    """The right arm straight up, the fist closed round a ribbon, a small bounce through the whole body."""
    c = resample(looped(base, seconds), seconds)
    n, w = len(c.T), 2 * np.pi / seconds
    P = c.places()
    sho = P[:, B["upperarm_r"]]
    goal = sho + np.stack([-0.150 + 0.030 * np.sin(w * c.T), 0.455 + 0.022 * np.sin(2 * w * c.T), np.full(n, 0.120)], 1)
    rotate(c, "clavicle_r", np.broadcast_to(about([0, 0, 1], -0.22), (n, 4)))
    reach(c, "r", goal, sho + np.array([-0.60, 0.10, -0.05]))
    aim_hand(c, "r", unit(np.array([-0.05, 1.0, 0.10])), np.array([0.2, 0, 1.0]))
    relax_open(c, "r")
    for f in ("index", "middle", "ring", "pinky"):
        curl(c, "r", f, (1.15, 1.35, 0.90))
    curl(c, "r", "thumb", (0.35, 0.45, 0.40))
    for b, a in (("spine_03", 0.05), ("neck_01", -0.10), ("Head", -0.12)):
        rotate(c, b, about([1, 0, 0], a + 0.02 * np.sin(w * c.T)))
    for k in ("Q", "hip"):
        v = getattr(c, k); v[-1] = v[0]
    return c


def onto(base, c, share):
    """From `base` to `c` bone by bone, so an arm leaves and rejoins the base pose without a jump. `share` is per frame."""
    mixed = slerp(base.local(), c.local(), share[:, None, None])
    for i in ORDER:
        c.Q[:, i] = mixed[:, i] if PARENT[i] < 0 else mul(c.Q[:, PARENT[i]], mixed[:, i])
    c.Q = unit(c.Q)


def swell(T, seconds, rise, fall):
    up = np.clip(np.minimum(T / rise, (seconds - T) / fall), 0, 1)
    return up * up * (3 - 2 * up)


def refuse(base, seconds=2.3):
    """No, thank you: the head goes from side to side, wide enough to be read from afar, and an open palm says the same in front of the chest."""
    c = looped(base, seconds)
    n, T, keep = len(c.T), c.T, c.copy()
    up, swing = swell(T, seconds, 0.30, 0.40), np.sin((T - 0.12) * 2 * np.pi * 1.45)
    sho = c.places()[:, B["upperarm_r"]]
    was = c.places()[:, B["hand_r"]]
    goal = sho + np.stack([0.035 + 0.130 * swing, np.full(n, -0.105), 0.335 - 0.020 * np.abs(swing)], 1)
    reach(c, "r", was + (goal - was) * up[:, None] + np.array([-0.06, 0, 0.10]) * (np.sin(np.pi * up))[:, None], sho + np.array([-0.62, -0.42, 0.02]))
    relax_open(c, "r")
    for f, a in (("index", (0.02, 0.08, 0.05)), ("middle", (0.03, 0.10, 0.06)), ("ring", (0.06, 0.12, 0.08)), ("pinky", (0.09, 0.15, 0.09))):
        curl(c, "r", f, a)
    aim_hand(c, "r", unit(np.stack([0.18 + 0.30 * swing, np.ones(n), np.full(n, 0.10)], 1)), np.array([0, 0, 1.0]))
    onto(keep, c, up)
    for b, a in (("spine_03", -0.07), ("neck_01", 0.24), ("Head", 0.38)):
        rotate(c, b, about([0, 1, 0], a * swing * up))
    rotate(c, "Head", about([1, 0, 0], 0.07 * up))
    return c


def write_on(base, seconds=3.2):
    """He faces a board and writes on it: small strokes from left to right, then back to the start of the next line."""
    c = looped(base, seconds)
    n, T = len(c.T), c.T
    line = (T / seconds * 2) % 1
    along = np.where(line < 0.86, line / 0.86, 1 - (line - 0.86) / 0.14)
    k = np.exp(-0.5 * (np.arange(-3, 4) / 1.3) ** 2); k /= k.sum()
    along = np.convolve(np.concatenate([along[-4:-1], along, along[1:4]]), k, "valid")
    busy = np.clip((0.90 - line) / 0.08, 0, 1)
    sho = c.places()[:, B["upperarm_r"]]
    w = 2 * np.pi / seconds
    goal = sho + np.stack([0.02 - 0.27 * along + 0.010 * busy * np.sin(w * 13 * T), 0.135 + 0.022 * busy * np.sin(w * 17 * T) - 0.05 * np.sin(w * T), np.full(n, 0.395)], 1)
    rotate(c, "clavicle_r", np.broadcast_to(about([0, 0, 1], -0.14), (n, 4)))
    reach(c, "r", goal, sho + np.array([-0.55, -0.60, 0.05]))
    relax_open(c, "r")
    aim_hand(c, "r", unit(np.array([0.10, 0.42, 1.0])), unit(np.array([0.75, -0.55, 0.10])))
    for f, a in (("index", (0.55, 0.60, 0.25)), ("middle", (0.70, 0.75, 0.35)), ("ring", (0.95, 1.10, 0.60)), ("pinky", (1.05, 1.20, 0.70))):
        curl(c, "r", f, a)
    curl(c, "r", "thumb", (0.25, 0.30, 0.30))
    for b, a in (("spine_03", 0.05), ("neck_01", 0.10), ("Head", 0.12)):
        rotate(c, b, mul(about([0, 1, 0], -a * (0.5 + 1.2 * along)), np.broadcast_to(about([1, 0, 0], -0.4 * a), (n, 4))))
    for key in ("Q", "hip"):
        v = getattr(c, key); v[-1] = v[0]
    return c


def show(base, seconds=3.0):
    """He talks to the hall, and his left arm keeps pointing at what moves on the board beside him."""
    c = resample(looped(base, seconds), seconds)
    n, w = len(c.T), 2 * np.pi / seconds
    sho = c.places()[:, B["upperarm_l"]]
    goal = sho + np.stack([0.395 + 0.020 * np.sin(w * c.T), 0.045 + 0.045 * np.sin(2 * w * c.T), -0.085 + 0.035 * np.sin(w * c.T)], 1)
    reach(c, "l", goal, sho + np.array([0.30, -0.70, 0.05]))
    relax_open(c, "l")
    for f, a in (("middle", (0.10, 0.16, 0.10)), ("ring", (0.18, 0.24, 0.14)), ("pinky", (0.24, 0.30, 0.18))):
        curl(c, "l", f, a)
    aim_hand(c, "l", unit(np.array([1.0, 0.16, -0.18])), unit(np.array([0.05, 0.55, 1.0])))
    for b, a in (("spine_03", 0.05), ("Head", 0.05)):
        rotate(c, b, about([0, 1, 0], a * np.sin(w * c.T)))
    for key in ("Q", "hip"):
        v = getattr(c, key); v[-1] = v[0]
    return c


# His laptop on the desk, counted from where he sits: its middle, how far it is pushed out, and when it starts to turn. As in 08-chip.ts.
LAPTOP, PUSH, WAITS, TURNS = np.array([0.0, 0.7425, 0.185]), 0.25, 0.16, 0.95


def turn_laptop(base, seconds=2.4):
    """At the desk: both hands leave the keys, take the laptop by its sides and swing it round, the left pushing, the right drawing. Then they let go, one rests, the other offers it."""
    c = resample(looped(base, seconds), seconds)
    n, T = len(c.T), c.T
    s = np.clip((T - WAITS) / TURNS, 0, 1)
    k = s * s * (3 - 2 * s)
    a = (np.pi + 0.12) * k
    mid = LAPTOP + np.stack([0.03 * k, np.zeros(n), PUSH * np.minimum(1, k * 1.7)], 1)
    ease = lambda t0, t1: (lambda t: t * t * (3 - 2 * t))(np.clip((T - t0) / (t1 - t0), 0, 1))
    lean = 0.10 + 0.10 * ease(0, 0.4) - 0.12 * ease(0.62, 1.15)
    for b in ("spine_01", "spine_03"):
        rotate(c, b, about([1, 0, 0], lean * 0.5))
    rotate(c, "spine_03", about([0, 1, 0], -0.12 * ease(0.1, 0.5) + 0.16 * ease(0.62, 1.2)))
    hip = c.hip
    for side, sx in (("l", 1), ("r", -1)):
        keys = hip + np.array([sx * 0.120, 0.265, 0.400])
        # The corner it holds goes round with the laptop until the arm has done its part.
        x, z = sx * 0.165, -0.055
        grip = mid + np.stack([x * np.cos(a) - z * np.sin(a) + sx * 0.030, np.full(n, 0.052), x * np.sin(a) + z * np.cos(a) - 0.075], 1)
        rest = np.array([0.315, 0.795, 0.170]) + np.zeros((n, 3))
        offer = np.stack([np.full(n, -0.300), 0.850 + 0.012 * np.sin(2.2 * T), np.full(n, 0.330)], 1)
        off = ease(0.50, 0.95)[:, None] if side == "l" else ease(0.46, 1.05)[:, None]
        on = ease(0.0, WAITS + 0.02)[:, None]
        goal = (keys * (1 - on) + grip * on) * (1 - off) + (rest if side == "l" else offer) * off
        goal[:, 1] += (0.045 if side == "l" else 0.095) * np.sin(np.pi * off[:, 0])
        reach(c, side, goal, hip + np.array([sx * 0.62, 0.02, -0.02]))
        relax_open(c, side)
        o = off
        flat, hold, give = unit(np.array([-sx * 0.02, -0.20, 1.0])), unit(np.array([-sx * 0.45, -0.42, 1.0])), unit(np.array([0.15, 0.10, 1.0]))
        aim_hand(c, side, unit(hold * (1 - o) + (flat if side == "l" else give) * o), unit(np.array([-sx * 0.55, -1.0, 0.0]) * (1 - o) + (np.array([0, -1.0, 0]) if side == "l" else np.array([0.35, 1.0, 0.25])) * o))
        for f, bend in (("index", 0.30), ("middle", 0.34), ("ring", 0.38), ("pinky", 0.42)):
            curl(c, side, f, np.stack([bend * (1 - 0.6 * o[:, 0]), bend * 1.3 * (1 - 0.6 * o[:, 0]), bend * (1 - 0.6 * o[:, 0])], 1))
        curl(c, side, "thumb", (0.10, 0.14, 0.12))
    return c


# ── packing ──────────────────────────────────────────────────────────────────
def pack_turns(L):
    """Smallest three: the largest part is left out, its place kept in the two low bits of the first number."""
    big = np.abs(L).argmax(-1)
    s = np.sign(np.take_along_axis(L, big[..., None], -1))
    L = L * np.where(s == 0, 1, s)
    rest = np.stack([np.delete(L.reshape(-1, 4)[i], b) for i, b in enumerate(big.ravel())])
    v = np.round(rest * np.sqrt(2) * 32764).astype(np.int32)
    v[:, 0] = (v[:, 0] & ~3) | big.ravel()
    return v.astype("<i2")


def stride(c):
    """How fast the ground runs under an in-place gait: the speed of whichever foot is down."""
    P, best = c.places(), []
    for s in ("l", "r"):
        ball = P[:, B[f"ball_{s}"]]
        low = ball[:, 1] < ball[:, 1].min() + 0.020
        v = np.gradient(ball[:, 2], c.T)
        best += list(-v[low & (v < 0)])
    return float(np.median(best)) if best else 0.0


def write(clips):
    blob, index = bytearray(), {}
    for name, (c, fps, loop) in clips.items():
        L = c.local()
        still = [i for i in range(len(BONES)) if np.abs(np.abs((L[:, i] * L[:1, i]).sum(-1)) - 1).max() < 2e-6]
        moving = [i for i in range(len(BONES)) if i not in still]
        entry = dict(frames=len(c.T), fps=fps, loop=loop, at=len(blob), still=still)
        blob += pack_turns(L[:1, still]).tobytes() + pack_turns(L[:, moving].transpose(1, 0, 2)).tobytes()
        blob += np.round(np.clip(c.hip - c.root, -4, 4) * 8191).astype("<i2").tobytes()
        travel = c.root - c.root[:1]
        if np.abs(travel).max() > 0.01:
            entry["travel"] = [round(float(x), 3) for x in travel[-1]]
            entry["root"] = True
            blob += np.round(np.clip(travel, -4, 4) * 8191).astype("<i2").tobytes()
        if loop and name in ("Walk", "Jog", "Sprint"):
            entry["speed"] = round(stride(c), 3)
        index[name] = entry
    open(os.path.join(OUT, "clips.bin"), "wb").write(blob)
    json.dump(dict(bones=BONES, clips=index), open(os.path.join(OUT, "clips.json"), "w"), separators=(",", ":"))
    return len(blob), index


def main():
    a, b = Pack(os.path.join(VENDOR, "AnimationLibrary_Godot_Standard.glb")), Pack(os.path.join(VENDOR, "UAL2_Standard.glb"))
    want = [("Fall", a, "Jump_Loop", 15, 1), ("Land", a, "Jump_Land", 24, 0), ("SitDown", a, "Sitting_Enter", 24, 0), ("StandUp", a, "Sitting_Exit", 24, 0), ("Walk", a, "Walk_Loop", 24, 1), ("Jog", a, "Jog_Fwd_Loop", 30, 1), ("Sprint", a, "Sprint_Loop", 30, 1),
            ("Idle", a, "Idle_Loop", 15, 1), ("Talk", a, "Idle_Talking_Loop", 20, 1), ("Interact", a, "Interact", 24, 0), ("SitIdle", a, "Sitting_Idle_Loop", 15, 1), ("Knock", b, "Hit_Knockback", 30, 0), ("GetUp", b, "LayToIdle", 24, 0),
            ("Hop", b, "NinjaJump_Start", 30, 0), ("Air", b, "NinjaJump_Idle_Loop", 15, 1), ("HopLand", b, "NinjaJump_Land", 24, 0), ("Climb", b, "ClimbUp_1m_RM", 24, 0), ("Yes", b, "Yes", 20, 0)]
    clips = {name: (carry(pack, clip, fps), fps, loop) for name, pack, clip, fps, loop in want}
    for name in ("Idle", "Yes", "Talk"):
        ease_arms(clips[name][0], 0.12 if name == "Talk" else 0.25)
    sit = carry(a, "Sitting_Idle_Loop", 24)
    idle = ease_arms(carry(a, "Idle_Loop", 24), 0.25)
    clips["Type"] = (typing(sit, 3.0, 1.0, 5, (0.115, 0.185, 0.215), 0.06, 0.24), 24, 1)
    clips["TypeFast"] = (typing(sit, 2.0, 1.7, 8, (0.115, 0.185, 0.215), 0.12, 0.28), 24, 1)
    clips["DeskType"] = (typing(sit, 3.0, 1.15, 3, (0.120, 0.265, 0.400), 0.10, 0.12), 24, 1)
    clips["Look"] = (look(idle), 24, 0)
    clips["Wave"] = (wave(idle), 24, 0)
    clips["Cheer"] = (cheer(idle), 20, 1)
    clips["No"] = (refuse(idle), 24, 0)
    clips["TurnLaptop"] = (turn_laptop(sit), 24, 0)
    clips["Write"] = (write_on(idle), 24, 1)
    clips["Show"] = (show(clips["Talk"][0]), 20, 1)
    clips["DeskWave"] = (wave(sit), 24, 0)
    size, index = write(clips)
    print("BYTES", size, os.path.getsize(os.path.join(OUT, "clips.json")))
    for name, (c, fps, loop) in clips.items():
        P = c.places()
        print(f"{name:9s} {c.T[-1]:.2f}s f{len(c.T)} hip {P[0, B['pelvis']].round(2)} -> {P[-1, B['pelvis']].round(2)} feet y {P[:, [B['ball_l'], B['ball_r']], 1].min():.3f} head {P[-1, B['Head']].round(2)}", {k: v for k, v in index[name].items() if k in ("speed", "travel")})
    np.savez(os.path.join(HERE, ".tmp", "clips.npz"), **{f"{n}/{k}": getattr(c, k) for n, (c, _, _) in clips.items() for k in ("T", "Q", "hip", "root")})


if __name__ == "__main__":
    main()
