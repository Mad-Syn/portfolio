"""The things of the sets as fine models, and what they are made of: clay, wood, stone, paper, leaf. sets.py stands them up and photographs them."""
import json, math, sys, time
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import things as Q
import gate as G
import props as R
V, unit = Q.V, Q.unit
Q.TONES += ["blueA", "blueB", "blueC", "blueD", "cream", "paperR", "paperY", "bamboo", "frond", "frondLight"]; Q.TONES += list(G.LOOK) + list(R.LOOK); Q.T.update({n: i for i, n in enumerate(Q.TONES)})
#                 colour      rough  kind
LOOK = {"tile": ("b3322a", .78, "clay"), "tileDark": ("7e2420", .85, "clay"), "lace": ("ece5d6", .5, "paint"), "wood": ("5a3322", .55, "wood"), "woodLight": ("8a5232", .55, "wood"), "gold": ("d9962e", .45, "paint"), "plaster": ("ddd2bd", .88, "plaster"), "shade": ("1c120e", .9, "paint"),
        "leaf": ("2f7d3f", .45, "leaf"), "leafLight": ("86ab3c", .45, "leaf"), "leafDark": ("1f5e3a", .45, "leaf"), "trunk": ("7d6048", .85, "wood"), "brick": ("c1452d", .5, "paint"), "petal": ("a8281c", .46, "flesh"), "petalDark": ("6f1417", .5, "flesh"), "spot": ("f0cfa6", .5, "flesh"), "teal": ("1f5f8a", .45, "paint"), "tealLight": ("59a9b8", .4, "paint"), "sail": ("f1e6cf", .8, "cloth"), "pink": ("d9667a", .5, "leaf"), "stone": ("b9a48c", .9, "plaster"), "white": ("f6f1e6", .6, "paint"), "black": ("201a18", .6, "paint"),
        "blueA": ("17306e", .5, "paint"), "blueB": ("2458a8", .5, "paint"), "blueC": ("4f93cf", .5, "paint"), "blueD": ("a9d3e6", .5, "paint"), "cream": ("f3ead6", .55, "paint"), "paperR": ("c93a26", .8, "cloth"), "paperY": ("eeb23c", .8, "cloth"), "bamboo": ("c79a55", .5, "wood"), "frond": ("3f8f3a", .38, "leaf"), "frondLight": ("9dbb55", .45, "leaf")}
LOOK.update(G.LOOK); LOOK.update(R.LOOK)
lin = lambda h: tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)

ARC = np.linspace(-1, 1, 7)
def tiles(t):
    """The roof again, tile by tile: every one is a curved piece of clay that lies on the course below."""
    prof = np.array([(7.3, 5.3, 4.05), (5.6, 4.05, 4.62), (4.1, 2.95, 5.28), (3.05, 2.05, 6.25), (2.35, 1.25, 7.6), (1.72, .42, 9.25)]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; at = lambda u: V(*(np.interp(min(1, max(0, u)) * d[-1], d, prof[:, a]) for a in range(3))); smooth = lambda u: sum(at(u + o) * w for o, w in ((-.10, .15), (-.05, .22), (0, .26), (.05, .22), (.10, .15)))
    r = np.random.default_rng(3); rows = 30; wide = .27
    def tile(a, b, n):
        """a: middle of the lower edge, b: of the upper one, n: out of the roof."""
        t.part += 1; up = b - a; side = unit(np.cross(up, n)); a, b = a + n * .055 + n * r.uniform(-.008, .016) + side * r.uniform(-.006, .006), b + n * .012; k, o = len(t.p), t.part * 7.31 % 97
        for q, e, w in ((a, 0, wide * .53), (b, 1, wide * .53), (a - n * .032, 0, wide * .53)):
            for c in ARC: s, h = math.sin(c * 1.5708), math.cos(c * 1.5708); t.p.append(q + side * c * w + n * .058 * (h - .25)); t.n.append(unit(n * h + side * s * .9)); t.c.append(0); t.k.append(t.part); t.g.append((c * w + o, e * .3 + o * .37, 0))
        for i in range(6): t.f += [(k + i, k + i + 1, k + i + 8), (k + i, k + i + 8, k + i + 7), (k + i + 14, k + i + 15, k + i + 1), (k + i + 14, k + i + 1, k + i)]
    for j in range(rows):
        (w, q, y), (W2, Q2, Y2) = smooth(j / rows), smooth((j + 1.18) / rows)
        for front in (1, -1):
            if front < 0 and True: pass
            n = unit(V(0, (q - Q2), (Y2 - y) * front)); k = max(1, round(2 * w / wide))
            for i in range(k + j % 2): x = -w + 2 * w * (i + (.5 if j % 2 == 0 else 0)) / k; tile(V(np.clip(x, -w + .04, w - .04), y, q * front), V(np.clip(x, -W2, W2), Y2, Q2 * front), n)
        for a in (-1, 1):
            n = unit(V(a * (Y2 - y), (w - W2), 0)); k = max(1, round(2 * q / wide))
            for i in range(k + j % 2): z = -q + 2 * q * (i + (.5 if j % 2 == 0 else 0)) / k; tile(V(a * w, y, np.clip(z, -q + .04, q - .04)), V(a * W2, Y2, np.clip(z, -Q2, Q2)), n)
    z0, z1, top, low, half = 3.2, 7.1, 5.78, 4.12, 3.8; slope = lambda u: low + (top - low) * u - .16 * math.sin(math.pi * u); rows = 15
    for a in (-1, 1):
        for j in range(rows):
            u, v = j / rows, min(1, (j + 1.18) / rows); p, s = V(a * half * (1 - u), slope(u), 0), V(a * half * (1 - v), slope(v), 0); n = unit(np.cross(s - p, V(0, 0, 1)) * -a); k = round((z1 - z0) / wide)
            for i in range(k + j % 2): z = V(0, 0, z0 + (z1 - z0) * (i + (.5 if j % 2 == 0 else 0)) / k); tile(p + z, s + z, n if n[1] > 0 else -n)

def grid(t, P, tone, blend=None, flip=False):
    """A fine smooth surface from a sheet of points (rows, columns, 3). `blend`: how much of the pale blotches there is at each point."""
    a, b = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(a, b); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12; N = -N if flip else N; h, w = P.shape[:2]; k = len(t.p); t.part += 1; n = h * w; q = P.reshape(-1, 3)
    t.p += list(q); t.n += list(N.reshape(-1, 3)); t.c += [Q.T[tone]] * n; t.k += [t.part] * n; t.g += [tuple(x) for x in q]; t.blend = getattr(t, "blend", {}); t.blend[k] = np.zeros(n) if blend is None else blend.ravel()
    for r in range(h - 1):
        for c in range(w - 1): e = k + r * w + c; f = (e, e + 1, e + w + 1, e + w); f = f[::-1] if flip else f; t.f += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]

def bloom():
    """Rafflesia arnoldii, turned a little towards whoever looks: thick lobes that lie down on the floor in front, pale raised blotches, a rim round the bowl, spines on the disc."""
    r = np.random.default_rng(8); t = Q.Thing(); R0, R1, lean = .46, 1.84, .60
    def settle(P):
        """Leans the flower towards the front; whatever would go through the floor lies on it."""
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; c, s = math.cos(lean), math.sin(lean); y, z = y * c - z * s + .46, y * s + z * c; k = 11.0; return np.stack([x, .035 + np.logaddexp(0, (y - .035) * k) / k, z], -1)
    u, v = np.meshgrid(np.linspace(-1, 1, 150), np.linspace(0, 1, 150))
    for k in range(5):
        A = k / 5 * 2 * math.pi + math.pi / 2 + (.06, -.05, .04, -.06, .03)[k]; o, side = V(math.cos(A), 0, math.sin(A)), V(-math.sin(A), 0, math.cos(A)); long = (1.0, .96, 1.03, .98, 1.02)[k]
        wide = (.33 + .47 * np.sin(np.pi * np.clip(.04 + v * .74, 0, 1)) ** 1.0) * np.where(v < .55, 1, np.sqrt(np.clip(1 - ((v - .55) / .452) ** 2, 0, 1))) * (1 + .030 * np.sin(v * 13 + k * 2) + .02 * np.sin(v * 29 + k)); mark = np.zeros_like(u)
        for _ in range(95):
            x, y, q, s, a = r.uniform(-.93, .93), r.uniform(.0, .97), r.choice((.022, .034, .05, .07, .095), p=(.34, .30, .21, .11, .04)) * r.uniform(.85, 1.2), r.uniform(.65, 1.5), r.uniform(0, 3.1); dx, dy = (u - x) * np.maximum(wide, .05), (v - y) * (R1 - R0); d = 1 - ((dx * math.cos(a) + dy * math.sin(a)) ** 2 * s + (dy * math.cos(a) - dx * math.sin(a)) ** 2 / s) / (q * q) * (1 + .25 * math.sin(3 * a)); mark = np.maximum(mark, d)
        lift = .30 + .17 * np.sin(np.pi * np.clip(v * .95, 0, 1)) - (.20, .10, .26, .14, .22)[k] * v ** 2.4 - .13 * u * u * (1 - .5 * v) + .035 * np.sin(u * 3.1 + v * 4.4 + k * 1.7) + .014 * np.sin(u * 8 + k * 2.2 + v * 6) * v; edge = np.clip(1 - np.abs(u) ** 7, 0, 1) * np.clip(1 - v ** 26, 0, 1)
        mid = o * ((R0 + (R1 * long - R0) * v)[..., None]) + side * ((u * wide)[..., None]); rise = lift + .030 * np.sqrt(np.clip(mark, 0, 1)) + .055 * np.sqrt(edge); grid(t, settle(mid + np.array((0, 1, 0)) * rise[..., None]), "petal", np.clip(mark * 3.2, 0, 1), True); grid(t, settle(mid + np.array((0, 1, 0)) * (lift - .045 * np.sqrt(edge))[..., None]), "petalDark")
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 260), np.linspace(-.9, 3.5, 90)); mark = np.zeros_like(a)
    for _ in range(120): x, y, q = r.uniform(0, 6.28), r.uniform(-.6, 1.9), r.choice((.016, .024, .034)); d = np.abs((a - x + math.pi) % (2 * math.pi) - math.pi) * .72; mark = np.maximum(mark, 1 - (d ** 2 + ((b - y) * .15) ** 2) / (q * q))
    rr = .150 + .010 * np.sqrt(np.clip(mark, 0, 1)); grid(t, settle(np.stack([(.58 + rr * np.cos(b)) * np.cos(-a), .46 + rr * 1.35 * np.sin(b), (.58 + rr * np.cos(b)) * np.sin(-a)], -1)), "petal", np.clip(mark * 3, 0, 1) * (b < 1.9))
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 120), np.linspace(0, 1, 40)); grid(t, settle(np.stack([.50 * (1 - b) ** .8 * np.cos(-a), .44 - .36 * np.sin(b * 1.5), .50 * (1 - b) ** .8 * np.sin(-a)], -1)), "petalDark")
    for i in range(36): e = i * 2.39996; R = .03 + .29 * math.sqrt(i / 36); h = r.uniform(.13, .19); t.tube(list(settle(np.array([(R * math.cos(e), .14, R * math.sin(e)), (R * math.cos(e) * 1.05, .14 + h * .6, R * math.sin(e) * 1.05), (R * math.cos(e) * 1.13, .14 + h, R * math.sin(e) * 1.13)]))), lambda v: .021 * (1 - .72 * v), "gold", 10)
    return t

def coconut(high, lean, seed, fronds):
    """A coconut palm: a ringed, slightly bent trunk, and fronds of folded leaflets that hang by their own weight."""
    r = np.random.default_rng(seed); t = Q.Thing(); u = np.linspace(0, 1, 150); line = np.stack([lean * u ** 1.7, high * u, .25 * np.sin(u * 2.2) * lean], 1); t.grain = (1, 0, 2); t.tube(line, lambda v: .24 * (1 - v) ** 4 + .140 - .045 * v + .010 * ((v * high * 5.2) % 1) ** 3, "trunk", 28); c = line[-1]; t.grain = None
    for i in range(9): a = i * .7 + .2; q = c + V(.25 * math.cos(a), -.20 - .10 * (i % 2), .25 * math.sin(a)); t.ball(*q, .135, "leafLight" if i % 3 else "gold", 20, 1.18)
    for i in range(fronds):
        a = i / fronds * 2 * math.pi + r.uniform(-.16, .16); lift = r.uniform(-.05, .85) if i % 3 else r.uniform(.95, 1.35); L = r.uniform(2.7, 3.4); o, side = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a)); f = lambda v: c + o * (L * v * (1 - .17 * v)) * math.cos(lift * .7) + V(0, 1, 0) * L * (math.sin(lift * .8) * v - (.60 + .38 * math.cos(lift)) * v ** 2.15)
        t.tube([f(v) for v in np.linspace(0, 1, 20)], lambda v: .040 * (1 - .85 * v), "leafLight", 8, False); tone = ("leaf", "leafDark", "leaf")[i % 3]; k = 46
        for j in range(2, k + 1):
            w = j / k; q = f(w); along = unit(f(min(1, w + .01)) - f(w - .01)); long = 1.02 * math.sin(math.pi * min(1, w * .83 + .15)) ** .75 * r.uniform(.9, 1.06); out = unit(np.cross(along, side) * np.sign(np.cross(along, side)[1] or 1))
            for b in (-1, 1):
                t.part += 1; t.grain = None; d = unit(side * b * .80 + along * .62 + out * .10); sag = r.uniform(.40, .62); g = lambda s: q + d * long * s - V(0, sag * long * s ** 2.2, 0); spine = [g(s) for s in (0, .22, .5, .78, 1)]; half = [.010, .030, .032, .022, .002]
                for m in range(4):
                    e = unit(spine[m + 1] - spine[m]); x = unit(np.cross(e, out)); x0, x1 = x * half[m], x * half[m + 1]; fold = -out * .35
                    for z in (-1, 1): P = [spine[m], spine[m + 1], spine[m + 1] + z * x1 + fold * half[m + 1], spine[m] + z * x0 + fold * half[m]]; n = unit(np.cross(P[1] - P[0], P[2] - P[0])); n = n * (np.sign(n @ out) or 1); t.face(P, tone, n)
    return t

def perahu():
    """A small sailing boat: planked hull, ribs and thwarts, a mast with stays, a sail that has been out in the weather."""
    t = Q.Thing(); L = 5.2; rows = 9; w = lambda x, v: .74 * (.30 + .70 * math.sin(v * 1.45) ** .8) * (1 - abs(x) ** 2.7); hull = lambda x, v, s, o=0.0: V(x * L / 2 * (.76 + .24 * v), .34 + v * .74 + .62 * abs(x) ** 3 * v, s * (w(x, v) + o))
    for s in (1, -1):
        for j in range(rows):
            a, b = j / rows, (j + 1.12) / rows; tone = "lace" if j == rows - 1 else "teal" if j >= rows - 3 else "woodLight"; t.grain = (0, 1, 2); lap = .022 * (rows - j) / rows
            t.sheet(lambda u, v, a=a, b=b, s=s: hull(2 * u - 1, min(1, a + (b - a) * v), s, .020 * (1 - v)), 60, 3, tone, flip=s < 0); t.grain = (0, 1, 2); t.sheet(lambda u, v, a=a, b=b, s=s: hull(2 * u - 1, min(1, a + (b - a) * v), s, -.035), 60, 2, "wood", flip=s > 0)
        t.tube([hull(x, 1, s, .0) + V(0, .02, 0) for x in np.linspace(-1, 1, 50)], .040, "woodLight", 10)
    t.tube([V(x * L / 2 * .76, .32, 0) for x in np.linspace(-1, 1, 12)], .06, "wood", 10)
    for x in (-.55, -.05, .42): y = .34 + .52; t.box(x * L / 2 * .9, y, 0, .26, .05, 2 * w(x, .72), "woodLight")
    mast = V(.30, 0, 0); t.grain = (1, 0, 2); t.tube([mast + V(0, y, 0) for y in np.linspace(.45, 5.9, 14)], lambda v: .062 * (1 - .45 * v), "woodLight", 14); t.ball(.30, 5.93, 0, .07, "gold", 16)
    A, B, C = V(-2.35, 1.42, 0), V(2.0, 1.30, 0), V(.38, 5.60, 0); sail = lambda u, v: (A * (1 - u) + B * u) * (1 - v) + C * v + V(0, 0, .62 * math.sin(math.pi * u) * (1 - v) ** .55 * (1 - .25 * v) + .05 + .018 * math.sin(u * 38) * (1 - v) * math.sin(math.pi * u)) - V(0, .16 * math.sin(math.pi * u) * (1 - v) ** 3, 0)
    t.grain = (0, 1, 2); t.sheet(sail, 70, 70, lambda u, v: "brick" if .24 < v < .36 or .50 < v < .56 else "sail"); t.tube([sail(0, v) for v in np.linspace(0, 1, 26)], .016, "stone", 8); t.tube([sail(1, v) for v in np.linspace(0, 1, 26)], .016, "stone", 8); t.grain = (0, 1, 2); t.tube([A + V(-.2, -.04, 0), B + V(.25, -.04, 0)], .040, "woodLight", 12)
    for a, b in ((V(.31, 5.75, 0), hull(-.93, 1, 0) + V(0, .1, 0)), (V(.31, 5.75, 0), hull(.95, 1, 0) + V(0, .1, 0)), (V(.31, 4.6, 0), hull(.05, 1, 1)), (V(.31, 4.6, 0), hull(.05, 1, -1))): t.tube([a, (a + b) / 2 - V(0, .04, 0), b], .010, "stone", 6)
    return t

FINE = {**G.FINE, **R.FINE, "rafflesia": bloom, "palmA": lambda: coconut(7.4, .9, 1, 17), "palmB": lambda: coconut(9.2, -1.3, 4, 16), "boat": perahu}
def letters(text, size, deep, tone):
    """Letters cut out of a board."""
    c = bpy.data.curves.new("text", "FONT"); c.body = text; c.size = size; c.extrude = deep / 2; c.align_x = "CENTER"; c.align_y = "CENTER"; c.space_character = 1.25; o = bpy.data.objects.new("text", c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    for k, v in (("part", 0.0), ("blotch", 0.0)): m.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.full(len(m.vertices), v, np.float32))
    co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", co); m.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", co); m.materials.clear(); m.materials.append(paint(tone)); return m
def mesh(name):
    if name.startswith("text:"): return letters(*[f(x) for f, x in zip((str, float, float, str), name[5:].split("|"))])
    t = (FINE.get(name) or Q.THINGS[name])()
    if name == "house": tiles(t)
    P, N, C, K, G = np.array(t.p), np.array(t.n), np.array(t.c), np.array(t.k, float), np.array(t.g, float)
    for c in {int(c) for c in C if Q.TONES[int(c)].startswith("gambar")}: at = np.flatnonzero(C == c); G[at] = np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)])[np.arange(len(at)) % 4]
    m = bpy.data.meshes.new(name); seen, once = set(), []
    if name in FINE: once = [tuple(map(int, f)) for f in t.f]
    else:
        for f in t.f:
            q = frozenset(tuple(np.round(P[i], 3)) for i in f)
            if q not in seen and len(q) > 2: seen.add(q); once.append(tuple(map(int, f)))
    m.from_pydata(P.tolist(), [], once); m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool)); m.normals_split_custom_set_from_vertices(N.tolist())
    m.attributes.new("part", "FLOAT", "POINT").data.foreach_set("value", K.astype(np.float32)); m.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", G.astype(np.float32).ravel())
    mix = np.zeros(len(P), np.float32); [mix.__setitem__(slice(k, k + len(v)), v) for k, v in getattr(t, "blend", {}).items()]; m.attributes.new("blotch", "FLOAT", "POINT").data.foreach_set("value", mix)
    used = sorted(set(C[[f[0] for f in once]].tolist())); [m.materials.append(paint(Q.TONES[c])) for c in used]; m.polygons.foreach_set("material_index", np.array([used.index(C[f[0]]) for f in once], np.int32)); return m

made = {}
def paint(tone):
    if tone in made: return made[tone]
    hex_, rough, kind = LOOK[tone]; m = made[tone] = bpy.data.materials.new(tone); m.use_nodes = True; T = m.node_tree; n, l = T.nodes, T.links; b = n["Principled BSDF"]
    def node(k, **v):
        x = n.new(k)
        for a, w in v.items():
            if a in x.inputs: x.inputs[a].default_value = w
            else: setattr(x, a, w)
        return x
    if kind == "gambar": # a real photograph, a screen or an emblem
        im = node("ShaderNodeTexImage", image=bpy.data.images.load(hex_, check_existing=True), extension="CLIP"); g_ = node("ShaderNodeAttribute", attribute_name="grain"); l.new(g_.outputs["Vector"], im.inputs[0]); l.new(im.outputs[0], b.inputs["Base Color"]); l.new(im.outputs["Alpha"], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = rough
        if tone.endswith("desktop"): l.new(im.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = .55
        return m
    if kind in ("gelas", "gelastipis", "logam", "glasir", "cair", "nyala", "air"):
        b.inputs["Base Color"].default_value = lin(hex_); b.inputs["Roughness"].default_value = rough
        if kind == "gelas": b.inputs["Transmission Weight"].default_value = 1; b.inputs["IOR"].default_value = 1.30
        if kind == "gelastipis": b.inputs["Transmission Weight"].default_value = 1; b.inputs["IOR"].default_value = 1.08; b.inputs["Coat Weight"].default_value = .6
        if kind in ("gelas", "gelastipis"): # light goes through glass; without this its shadow would be black
            lp, tr, mx = node("ShaderNodeLightPath"), node("ShaderNodeBsdfTransparent"), node("ShaderNodeMixShader"); l.new(lp.outputs["Is Shadow Ray"], mx.inputs[0]); l.new(b.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n["Material Output"].inputs["Surface"])
        if kind == "logam": b.inputs["Metallic"].default_value = 1; nz = node("ShaderNodeTexNoise", Scale=18.0, Detail=6.0); g_ = node("ShaderNodeAttribute", attribute_name="grain"); l.new(g_.outputs["Vector"], nz.inputs["Vector"]); mr = node("ShaderNodeMapRange"); l.new(nz.outputs["Fac"], mr.inputs[0]); [setattr(mr.inputs[i], "default_value", w) for i, w in zip((1, 2, 3, 4), (.3, .7, rough * .75, rough * 1.45))]; l.new(mr.outputs[0], b.inputs["Roughness"])
        if kind == "glasir": b.inputs["Coat Weight"].default_value = .7; b.inputs["Coat Roughness"].default_value = .06
        if kind == "cair": b.inputs["Subsurface Weight"].default_value = .4; b.inputs["Coat Weight"].default_value = .8
        if kind == "nyala": b.inputs["Emission Color"].default_value = lin(hex_); b.inputs["Emission Strength"].default_value = 1.6
        if kind == "air": wv = node("ShaderNodeTexNoise", Scale=1.1, Detail=5.0); g_ = node("ShaderNodeNewGeometry"); l.new(g_.outputs["Position"], wv.inputs["Vector"]); bp = node("ShaderNodeBump", Strength=.10, Distance=.05); l.new(wv.outputs["Fac"], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"]); b.inputs["Specular IOR Level"].default_value = .8
        return m
    part = node("ShaderNodeAttribute", attribute_name="part"); grain = node("ShaderNodeAttribute", attribute_name="grain"); rnd = node("ShaderNodeTexWhiteNoise", noise_dimensions="1D"); l.new(part.outputs["Fac"], rnd.inputs["W"])
    def tex(scale, stretch=(1, 1, 1), detail=6, rough=.6): mp = node("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; l.new(grain.outputs["Vector"], mp.inputs[0]); x = node("ShaderNodeTexNoise", Scale=scale, Detail=detail, Roughness=rough); l.new(mp.outputs[0], x.inputs["Vector"]); return x.outputs["Fac"]
    def ramp(v, a, c, b_, d): x = node("ShaderNodeMapRange"); [setattr(x.inputs[i], "default_value", w) for i, w in zip((1, 2, 3, 4), (a, c, b_, d))]; l.new(v, x.inputs[0]); return x.outputs[0]
    def mul(a, c): x = node("ShaderNodeMath", operation="MULTIPLY"); l.new(a, x.inputs[0]); l.new(c, x.inputs[1]); return x.outputs[0]
    each, amount, bump, strength, deep = {"clay": (.42, None, tex(26, detail=8), .25, .006), "wood": (.22, tex(5.5, (.16, 3.4, 3.4), 9, .62), tex(9, (.10, 5, 5), 8, .6), .55, .006), "plaster": (.02, tex(1.6, detail=8), tex(14, detail=10), .22, .006), "paint": (.05, tex(3, (.25, 2, 2)), tex(12, (.12, 4, 4), 6), .16, .004), "leaf": (.26, tex(4), tex(20, (.5, 3, 3)), .15, .004), "flesh": (.05, tex(5, detail=9), tex(30, detail=8), .35, .006), "cloth": (.03, tex(2), tex(60), .12, .003), "stone": (.10, tex(2.2, detail=9), tex(34, detail=10, rough=.7), .75, .008), "poleng": (.0, tex(2), tex(60), .12, .003), "lamp": (.03, tex(2), tex(40), .1, .003), "bambu": (.20, tex(7, (.10, 3.5, 3.5), 9), tex(11, (.06, 6, 6), 8), .5, .004), "beludru": (.02, tex(3), tex(90), .3, .003), "bulu": (.03, tex(3), tex(26, (.2, 5, 5)), .25, .003)}[kind]
    # no two pieces have quite the same colour, and none has one colour all over
    value = ramp(rnd.outputs["Value"], 0, 1, 1 - each, 1 + each)
    if amount: lo, hi = {"wood": (.55, 1.35), "plaster": (.74, 1.06), "paint": (.93, 1.04), "leaf": (.82, 1.15), "flesh": (.70, 1.18), "cloth": (.92, 1.04), "stone": (.62, 1.22), "poleng": (.96, 1.02), "lamp": (.97, 1.02), "bambu": (.72, 1.22), "beludru": (.85, 1.1), "bulu": (.95, 1.03)}[kind]; value = mul(value, ramp(amount, .30, .70, lo, hi))
    hsv = node("ShaderNodeHueSaturation", Color=lin(hex_)); l.new(value, hsv.inputs["Value"]); hue = ramp(rnd.outputs["Color"], 0, 1, .5 - each * .035, .5 + each * .035); l.new(hue, hsv.inputs["Hue"]); colour = hsv.outputs[0]
    if tone == "petal":
        bl = node("ShaderNodeAttribute", attribute_name="blotch"); mx_ = node("ShaderNodeMix", data_type="RGBA"); l.new(bl.outputs["Fac"], mx_.inputs[0]); l.new(colour, mx_.inputs[6]); mx_.inputs[7].default_value = lin("e9c39a"); colour = mx_.outputs[2]
    if kind == "stone": # moss where water stays
        ao = node("ShaderNodeAmbientOcclusion", samples=8, Distance=.10); l.new(colour, ao.inputs["Color"]); dk = node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); dk.inputs[0].default_value = 1; l.new(colour, dk.inputs[6]); cr_ = node("ShaderNodeCombineColor"); av = ramp(ao.outputs["AO"], .25, .9, .30, 1.08); [l.new(av, cr_.inputs[i]) for i in range(3)]; l.new(cr_.outputs[0], dk.inputs[7]); colour = dk.outputs[2]
        g_ = node("ShaderNodeNewGeometry"); sx = node("ShaderNodeSeparateXYZ"); l.new(g_.outputs["Normal"], sx.inputs[0]); mo = mul(ramp(sx.outputs[2], .35, .95, 0, .75), ramp(tex(3.2, detail=9), .48, .62, 0, 1)); mx_ = node("ShaderNodeMix", data_type="RGBA"); l.new(mo, mx_.inputs[0]); l.new(colour, mx_.inputs[6]); mx_.inputs[7].default_value = lin("5f6b3a"); colour = mx_.outputs[2]
    if kind == "poleng": ck = node("ShaderNodeTexChecker", Scale=11.0); l.new(grain.outputs["Vector"], ck.inputs["Vector"]); ck.inputs["Color1"].default_value = lin("f2ede2"); ck.inputs["Color2"].default_value = lin("1c1a1a"); colour = ck.outputs["Color"]
    if kind == "lamp": b.inputs["Emission Color"].default_value = lin("ff9a2e"); b.inputs["Emission Strength"].default_value = 1.15
    l.new(colour, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .35
    # an edge that has been handled is never sharp
    bev = node("ShaderNodeBevel", samples=4, Radius={"clay": .008, "leaf": .002, "flesh": .02}.get(kind, .014)); bp = node("ShaderNodeBump", Strength=strength, Distance=deep * 4); l.new(bump, bp.inputs["Height"]); l.new(bev.outputs[0], bp.inputs["Normal"]); l.new(bp.outputs[0], b.inputs["Normal"])
    if kind == "flesh": b.inputs["Subsurface Weight"].default_value = .25; b.inputs["Subsurface Radius"].default_value = (.12, .03, .02)
    if kind == "beludru": b.inputs["Sheen Weight"].default_value = .8; b.inputs["Sheen Roughness"].default_value = .4
    if kind in ("leaf", "cloth", "bulu"):
        tr = node("ShaderNodeBsdfTranslucent"); l.new(hsv.outputs[0], tr.inputs["Color"]); mx = node("ShaderNodeMixShader", Fac=.32 if kind in ("leaf", "bulu") else .22); l.new(b.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n["Material Output"].inputs["Surface"])
    return m
