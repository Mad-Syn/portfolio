"""Signed-distance modeling kit for the headless Blender generators.

Shapes are plain functions f(points: (N,3) float32) -> (N,) distance. Smooth unions give the soft vinyl blends,
surface nets turn the field into quads, and because the field is still at hand after decimation, normals, occlusion
and skin weights are evaluated exactly instead of being guessed from the reduced mesh.
"""
import os
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np

F = np.float32


def v3(*a):
    return np.array(a, dtype=F)


def length(v):
    return np.sqrt(np.einsum("ij,ij->i", v, v))


def srgb(hex_color):
    """#rrggbb -> linear rgb"""
    c = np.array([int(hex_color[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float64) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ── combinators ──────────────────────────────────────────────────────────────
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def union(ds, k=0.0):
    out = ds[0]
    for d in ds[1:]:
        out = smin(out, d, k) if k else np.minimum(out, d)
    return out


# ── primitives ───────────────────────────────────────────────────────────────
def ellipsoid(p, c, r):
    q, r = p - v3(*c), v3(*r)
    k0, k1 = length(q / r), length(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def capsule(p, a, b, ra, rb, n=None, flat=1.0):
    """Tapered capsule. `n` + `flat` squash it along one direction, for hair locks and flat straps."""
    a, b = v3(*a), v3(*b)
    ab, ap = b - a, p - a
    t = np.clip(ap @ ab / max(float(ab @ ab), 1e-9), 0, 1)
    w = ap - t[:, None] * ab
    r = ra + (rb - ra) * t
    if n is not None:
        n = v3(*n)
        w = w + (w @ n)[:, None] * n * (flat - 1)
    return length(w) - r


def round_box(p, c, half, r):
    q = np.abs(p - v3(*c)) - (v3(*half) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(axis=1), 0) - r


def chain(p, pts, radii, normals=None, flat=1.0):
    """Tube through points with per-point radius."""
    d = None
    for i in range(len(pts) - 1):
        n = None if normals is None else normals[i]
        s = capsule(p, pts[i], pts[i + 1], radii[i], radii[i + 1], n, flat)
        d = s if d is None else np.minimum(d, s)
    return d


def ribbon(p, pts, radii, normals, flat=2.2, groove=0.0, ridges=3.0):
    """A lock of hair: one flattened, tapered sweep. The frame is interpolated along the curve, so there are no seams
    between segments, and `groove` presses shallow strand lines along its length."""
    best, out = np.full(len(p), 1e9, dtype=F), np.full(len(p), 1e9, dtype=F)
    pts, normals = np.asarray(pts, dtype=F), np.asarray(normals, dtype=F)
    flat = np.broadcast_to(np.asarray(flat, dtype=F), len(pts))
    for i in range(len(pts) - 1):
        a, ab = pts[i], pts[i + 1] - pts[i]
        ap = p - a
        t = np.clip(ap @ ab / max(float(ab @ ab), 1e-9), 0, 1)
        w = ap - t[:, None] * ab
        dist = np.einsum("ij,ij->i", w, w)
        take = dist < best
        if not take.any():
            continue
        t, w = t[take], w[take]
        n = normals[i] + (normals[i + 1] - normals[i]) * t[:, None]
        n = n / length(n)[:, None]
        r = radii[i] + (radii[i + 1] - radii[i]) * t
        press = flat[i] + (flat[i + 1] - flat[i]) * t
        side = np.cross(n, ab / max(np.linalg.norm(ab), 1e-6))
        s = np.einsum("ij,ij->i", w, side) / np.maximum(r, 1e-4)
        d = length(w + np.einsum("ij,ij->i", w, n)[:, None] * n * (press - 1)[:, None]) - r
        out[take] = d / 1.35 + groove * np.cos(s * np.pi * ridges) * np.minimum(r / 0.07, 1)
        best[take] = dist[take]
    return out


def bezier(ctrl, n):
    """Samples a Bezier curve of any degree (de Casteljau)."""
    t = np.linspace(0, 1, n)[:, None]
    pts = [np.repeat(np.asarray(c, dtype=np.float64)[None], n, 0) for c in ctrl]
    while len(pts) > 1:
        pts = [pts[i] * (1 - t) + pts[i + 1] * t for i in range(len(pts) - 1)]
    return pts[0]


# ── noise ────────────────────────────────────────────────────────────────────
def value_noise(p, seed=0):
    i = np.floor(p).astype(np.int64)
    f = (p - i).astype(np.float64)
    f = f * f * (3 - 2 * f)
    out = 0
    for c in range(8):
        o = np.array([c & 1, (c >> 1) & 1, (c >> 2) & 1])
        q = i + o
        h = (q[:, 0] * 374761393 + q[:, 1] * 668265263 + q[:, 2] * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        h = (h ^ (h >> 16)) & 0xFFFFFF
        w = np.prod(np.where(o, f, 1 - f), axis=1)
        out = out + w * (h / 0xFFFFFF)
    return out


def fbm(p, octaves=4, seed=0):
    amp, total, norm = 0.5, 0, 0
    for o in range(octaves):
        total = total + amp * value_noise(p * (2 ** o), seed + o)
        norm += amp
        amp *= 0.5
    return total / norm


# ── field -> mesh ────────────────────────────────────────────────────────────
_pool = ThreadPoolExecutor(8)


def _eval(f, p):
    """Samples a field, in slices on a shared pool once there are enough points to be worth it."""
    size = 30_000
    if len(p) <= size:
        return f(p).astype(F)
    return np.concatenate(list(_pool.map(f, [p[i:i + size] for i in range(0, len(p), size)]))).astype(F)


def gradient(f, p, e=2e-3):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], dtype=F)
    g = sum(ki * _eval(f, p + ki * e)[:, None] for ki in k)
    return g / (4 * e)


def surface_nets(f, lo, hi, h):
    lo, hi = np.array(lo, dtype=F), np.array(hi, dtype=F)
    c = 4  # coarse pass first, so only a shell around the surface is evaluated at full resolution
    nc = np.ceil((hi - lo) / (h * c)).astype(int) + 1
    n = nc * c
    ax = [lo[i] + h * c * np.arange(nc[i] + 1, dtype=F) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    coarse = _eval(f, G).reshape(nc + 1)
    near = np.abs(coarse) < h * c * 2.6
    pad = np.pad(near, 1)
    grown = np.zeros_like(near)
    for dx in (0, 1, 2):
        for dy in (0, 1, 2):
            for dz in (0, 1, 2):
                grown |= pad[dx:dx + near.shape[0], dy:dy + near.shape[1], dz:dz + near.shape[2]]
    up = lambda a: a.repeat(c, 0).repeat(c, 1).repeat(c, 2)[: n[0] + 1, : n[1] + 1, : n[2] + 1]
    V = up(coarse).copy()
    idx = np.argwhere(up(grown))
    V[tuple(idx.T)] = _eval(f, lo + idx.astype(F) * h)

    inside = V < 0
    corner = lambda a, o: a[o[0]: a.shape[0] - 1 + o[0], o[1]: a.shape[1] - 1 + o[1], o[2]: a.shape[2] - 1 + o[2]]
    offs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    count = sum(corner(inside, o).astype(np.int8) for o in offs)
    active = (count > 0) & (count < 8)
    cells = np.argwhere(active)
    acc, hits = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a in offs:
        for axis in range(3):
            if a[axis]:
                continue
            b = list(a); b[axis] = 1
            va, vb = V[tuple((cells + a).T)], V[tuple((cells + b).T)]
            cross = (va < 0) != (vb < 0)
            t = np.where(cross, va / np.where(cross, va - vb, 1), 0)
            pos = np.tile(np.array(a, dtype=np.float64), (len(cells), 1))
            pos[:, axis] += t
            acc += pos * cross[:, None]
            hits += cross
    verts = lo + (cells + acc / hits[:, None]) * h
    ids = np.full(active.shape, -1, dtype=np.int64)
    ids[tuple(cells.T)] = np.arange(len(cells))

    quads = []
    for axis in range(3):
        u, w = (axis + 1) % 3, (axis + 2) % 3
        sl0, sl1 = [slice(None)] * 3, [slice(None)] * 3
        sl0[axis], sl1[axis] = slice(0, -1), slice(1, None)
        s0, s1 = inside[tuple(sl0)], inside[tuple(sl1)]
        e = np.argwhere(s0 != s1)
        e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < inside.shape[u] - 1) & (e[:, w] < inside.shape[w] - 1)]
        du, dw = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        q = np.stack([ids[tuple((e - du - dw).T)], ids[tuple((e - dw).T)], ids[tuple(e.T)], ids[tuple((e - du).T)]], 1)
        flip = ~s0[tuple(e.T)]
        q[flip] = q[flip][:, ::-1]
        quads.append(q[(q >= 0).all(1)])
    return verts.astype(F), np.concatenate(quads)


def drop_islands(verts, quads, smallest=260):
    """Removes specks: anything not connected to a body of at least `smallest` quads."""
    label = np.arange(len(verts))
    while True:
        low = label[quads].min(1)
        new = label.copy()
        np.minimum.at(new, quads.ravel(), np.repeat(low, 4))
        new = new[new]
        if (new == label).all():
            break
        label = new
    root = label[quads[:, 0]]
    size = np.bincount(root, minlength=len(verts))
    quads = quads[size[root] >= smallest]
    used = np.unique(quads)
    remap = np.full(len(verts), -1)
    remap[used] = np.arange(len(used))
    return verts[used], remap[quads]


def occlusion(scene, p, n, reach=0.42, floor=0.0):
    """Classic distance-field AO against the whole figure, 1 = open, 0 = buried."""
    occ, w = 0, 1.0
    for i in range(1, 6):
        h = reach * (i / 5) ** 1.6
        occ = occ + w * np.maximum(h - _eval(scene, p + n * h), 0) / reach
        w *= 0.72
    return np.clip(1 - 1.15 * occ, floor, 1)


class Part:
    """One mesh to generate. `scene` is the field used for its occlusion, `color` maps (points, normals, ao) to linear rgb."""

    def __init__(self, name, f, lo, hi, h, target, mat, *, scene=None, color=None, weights=None, reach=0.42):
        self.name, self.f, self.lo, self.hi, self.h, self.target, self.mat = name, f, lo, hi, h, target, mat
        self.scene, self.color, self.weights, self.reach = scene, color, weights, reach


def fingerprint(*roots):
    """Hash of everything the given functions reach: their bytecode, their constants and the module data they name.
    A part is only taken from the cache while all of that is byte for byte the same."""
    import hashlib
    import types

    h, seen = hashlib.sha256(), set()

    def code(c):
        h.update(c.co_code)
        for x in c.co_consts:
            code(x) if isinstance(x, types.CodeType) else h.update(repr(x).encode())
        return [n for n in c.co_names] + [n for x in c.co_consts if isinstance(x, types.CodeType) for n in code(x)]

    def add(x):
        if isinstance(x, np.ndarray):
            h.update(str(x.shape).encode() + x.tobytes())
        elif isinstance(x, (list, tuple)):
            [add(i) for i in x]
        elif isinstance(x, dict):
            [(add(i), add(j)) for i, j in x.items()]
        elif isinstance(x, types.FunctionType):
            if id(x) in seen:
                return
            seen.add(id(x))
            names = code(x.__code__)
            add([c.cell_contents for c in x.__closure__ or ()])
            add(list(x.__defaults__ or ()))
            for n in sorted(set(names)):
                if n in x.__globals__ and not isinstance(x.__globals__[n], types.ModuleType):
                    h.update(n.encode())
                    add(x.__globals__[n])
        elif x is None or isinstance(x, (str, bytes, int, float, np.generic)):
            h.update(repr(x).encode())

    add(list(roots))
    return h.hexdigest()[:24]


def build_parts(parts, scale=1.0, workers=8, cache=None):
    """Numpy releases the GIL, so the fields are sampled on threads; everything that touches bpy stays on this one."""
    import os
    import time

    def surface(q, p):
        for _ in range(3):
            g = gradient(q.f, p)
            gg = np.maximum(np.einsum("ij,ij->i", g, g), 0.04)
            p = p - np.clip(_eval(q.f, p) / gg, -q.h, q.h)[:, None] * g
        g = gradient(q.f, p, 4e-3)
        n = g / np.maximum(length(g), 1e-6)[:, None]
        ao = occlusion(q.scene, p, n, q.reach) if q.scene else np.ones(len(p))
        return dict(p=p, n=n, rgb=q.color(p, n, ao) if q.color else np.repeat(ao[:, None], 3, 1), **{f"w_{k}": w for k, w in (q.weights(p) if q.weights else {}).items()})

    def timed(fn, *a):
        t = time.time()
        return fn(*a), time.time() - t

    data, todo, clock = {}, [], {}
    for q in parts:
        q.key = fingerprint(q.f, q.lo, q.hi, q.h, q.target, q.scene, q.color, q.weights, q.reach, surface_nets, occlusion, gradient, drop_islands)
        path = cache and os.path.join(cache, f"{q.name}-{q.key}.npz")
        if path and os.path.exists(path):
            with np.load(path) as z:
                data[q.name] = {k: z[k] for k in z.files}
        else:
            todo.append(q)

    with ThreadPoolExecutor(workers) as pool:
        raw = {q.name: pool.submit(timed, surface_nets, q.f, q.lo, q.hi, q.h) for q in todo}
        jobs = {}
        for q in todo:
            (verts, quads), clock[q.name] = raw[q.name].result()
            verts, quads = drop_islands(verts, quads)
            me = bpy.data.meshes.new(q.name)
            me.from_pydata(verts.tolist(), [], quads.tolist())
            if len(quads) * 2 > q.target:
                ob = bpy.data.objects.new(q.name, me)
                bpy.context.collection.objects.link(ob)
                ob.modifiers.new("reduce", "DECIMATE").ratio = q.target / (len(quads) * 2)
                reduced = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
                bpy.data.objects.remove(ob)
                bpy.data.meshes.remove(me)
                me = reduced
            p = np.empty(len(me.vertices) * 3, dtype=F)
            me.vertices.foreach_get("co", p)
            loops, sizes = np.empty(len(me.loops), dtype=np.int32), np.empty(len(me.polygons), dtype=np.int32)
            me.loops.foreach_get("vertex_index", loops)
            me.polygons.foreach_get("loop_total", sizes)
            bpy.data.meshes.remove(me)
            jobs[q.name] = (pool.submit(timed, surface, q, p.reshape(-1, 3)), loops, sizes)
        for q in todo:
            job, loops, sizes = jobs[q.name]
            result, t = job.result()
            clock[q.name] = f"{clock[q.name]:.1f}+{t:.1f}s"
            data[q.name] = dict(result, loops=loops, sizes=sizes)
            if cache:
                os.makedirs(cache, exist_ok=True)
                np.savez(os.path.join(cache, f"{q.name}-{q.key}.npz"), **data[q.name])

    out = {}
    for q in parts:
        z = data[q.name]
        me = bpy.data.meshes.new(q.name)
        ends = np.cumsum(z["sizes"])
        me.from_pydata(z["p"].tolist(), [], [f.tolist() for f in np.split(z["loops"], ends[:-1])])
        ob = out[q.name] = bpy.data.objects.new(q.name, me)
        bpy.context.collection.objects.link(ob)
        dress(ob, z["p"] * scale, z["n"], z["rgb"], q.mat, {k[2:]: w for k, w in z.items() if k.startswith("w_")})
    print("MESHED", clock or "all from cache")
    return out


def dress(ob, co, n, rgb, mat, weights=None):
    me = ob.data
    me.vertices.foreach_set("co", co.astype(F).ravel())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    me.normals_split_custom_set_from_vertices(n.astype(np.float64).tolist())
    paint(me, rgb)
    for bone, w in (weights or {}).items():
        group = ob.vertex_groups.new(name=bone)
        for i in np.nonzero(w > 0.004)[0]:
            group.add([int(i)], float(w[i]), "REPLACE")
    me.materials.clear()
    me.materials.append(mat)
    me.update()


def paint(me, rgb):
    """Vertex color in linear space. It multiplies the material color in Cycles and in glTF alike."""
    attr = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    rgba = np.ones((len(me.vertices), 4), dtype=F)
    rgba[:, :3] = np.clip(rgb, 0, 1)
    attr.data.foreach_set("color", rgba.ravel())
    me.color_attributes.active_color = attr


def soft_weights(dists, tau):
    """Bone weights from the distance to each bone's own volume."""
    names = list(dists)
    d = np.stack([dists[k] for k in names], 1)
    w = np.exp(-(d - d.min(1, keepdims=True)) / tau)
    # glTF keeps four influences per vertex
    if w.shape[1] > 4:
        w[w < np.sort(w, 1)[:, -4][:, None]] = 0
    w /= w.sum(1, keepdims=True)
    return {k: w[:, i] for i, k in enumerate(names)}


# ── materials, studio, export ────────────────────────────────────────────────
def material(name, hex_color, roughness, metallic=0.0, emission=None, strength=0.0, vertex_color=True):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    base = (*srgb(hex_color), 1)
    bsdf.inputs["Base Color"].default_value = base
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emission), 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    if vertex_color:
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Color"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1
        rgba = [s for s in mix.inputs if s.type == "RGBA"]
        rgba[0].default_value = base
        nt.links.new(attr.outputs["Color"], rgba[1])
        nt.links.new(next(s for s in mix.outputs if s.type == "RGBA"), bsdf.inputs["Base Color"])
    return m


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def studio(res=960, samples=32, backdrop="#d9d6cf"):
    """Three-point lighting on a plain backdrop, Cycles with the denoiser, on the GPU when there is one."""
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        s.cycles.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
    except Exception:
        s.cycles.device = "CPU"
    s.render.resolution_x = s.render.resolution_y = res
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*srgb(backdrop), 1)
    bg.inputs[1].default_value = 0.75
    s.world = world
    for name, loc, energy, size, color in [
        ("key", (-2.6, -3.4, 3.6), 210, 2.2, (1, 0.95, 0.88)),
        ("fill", (3.6, -2.4, 1.6), 70, 3.0, (0.84, 0.91, 1)),
        ("rim", (1.8, 3.4, 3.2), 230, 1.6, (1, 0.93, 0.82)),
    ]:
        light = bpy.data.lights.new(name, "AREA")
        light.energy, light.size, light.color = energy, size, color
        ob = bpy.data.objects.new(name, light)
        ob.location = loc
        bpy.context.collection.objects.link(ob)
        aim(ob, (0, 0, 0.5))


def aim(ob, target):
    from mathutils import Vector
    ob.rotation_euler = (Vector(target) - Vector(ob.location)).to_track_quat("-Z", "Y").to_euler()


def shoot(path, loc, target, lens=70):
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = lens
    cam.location = loc
    bpy.context.collection.objects.link(cam)
    aim(cam, target)
    s = bpy.context.scene
    s.camera = cam
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


def export_glb(path, objects, **more):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    wanted = dict(
        filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
        export_normals=True, export_tangents=False, export_skins=True, export_influence_nb=4, export_def_bones=False,
        export_cameras=False, export_lights=False, export_extras=False, export_morph=False, export_rest_position_armature=True,
    )
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})
    return slim_glb(path, **more)


def slim_glb(path, clips=None, morphs=None, extras=None, half=False):
    """Repacks a GLB with KHR_mesh_quantization: normals and skin weights go from 32-bit floats to bytes, colours from
    shorts to bytes. Returns (before, after).

    `morphs` maps a mesh to {target: (moves, normal changes, touched)} in Blender's axes; only touched vertices are stored.
    `clips` maps a pose to {"rows": {node: (translation or None, quaternion)}, "extras": ...} and becomes a one-frame animation.
    `extras` maps a node to extra data.
    `half` stores positions as 16-bit fractions of two metres; the bones' inverse bind matrices double them again, so only for skinned
    files. Texture coordinates of meshes without a picture are dropped."""
    import json
    import struct
    raw = open(path, "rb").read()
    size = struct.unpack("<I", raw[12:16])[0]
    doc, blob = json.loads(raw[20:20 + size]), raw[28 + size:]
    acc, views = doc["accessors"], doc["bufferViews"]
    read = lambda i, kind, width: np.frombuffer(blob, dtype=kind, count=acc[i]["count"] * width, offset=views[acc[i]["bufferView"]].get("byteOffset", 0) + acc[i].get("byteOffset", 0)).reshape(-1, width)
    small = {}
    for mesh in doc["meshes"]:
        for prim in mesh["primitives"]:
            for key, i in prim["attributes"].items():
                if key in ("NORMAL", "WEIGHTS_0") and acc[i]["componentType"] == 5126 or key == "COLOR_0" and acc[i]["componentType"] == 5123:
                    small[i] = key

    pictured = {i for i, m in enumerate(doc["materials"]) if "baseColorTexture" in m.get("pbrMetallicRoughness", {})}
    dropped = set()
    if half:
        for mesh in doc["meshes"]:
            for prim in mesh["primitives"]:
                for key in [k for k in prim["attributes"] if k.startswith("TEXCOORD_") and (k != "TEXCOORD_0" or prim.get("material") not in pictured)]:
                    dropped.add(acc[prim["attributes"].pop(key)]["bufferView"])
                small[prim["attributes"]["POSITION"]] = "POSITION"
        for skin in doc["skins"]:
            small[skin["inverseBindMatrices"]] = "BIND"
    # Which exported vertex is which: the exporter may reorder them, their rest positions say who is who.
    fresh = []  # (bytes, view extras, function that files the view's index)
    for mesh in doc["meshes"]:
        keys = (morphs or {}).get(mesh["name"])
        if not keys:
            continue
        assert len(mesh["primitives"]) == 1, mesh["name"]
        prim = mesh["primitives"][0]
        co = read(prim["attributes"]["POSITION"], np.float32, 3)
        import bpy
        me = bpy.data.objects[mesh["name"]].data
        mine = np.empty(len(me.vertices) * 3, dtype=F)
        me.vertices.foreach_get("co", mine)
        mine = mine.reshape(-1, 3)[:, [0, 2, 1]] * F([1, 1, -1])
        order = np.empty(len(co), dtype=np.int64)
        for i in range(0, len(co), 512):
            gap = np.abs(co[i:i + 512, None] - mine[None]).sum(2)
            order[i:i + 512] = gap.argmin(1)
            assert gap.min(1).max() < 1e-5, f"{mesh['name']}: vertices do not match"
        prim["targets"], names = [], []
        for name, (dp, dn, touched) in keys.items():
            at = np.nonzero(touched[order])[0]
            axes = lambda v: np.asarray(v)[order[at]][:, [0, 2, 1]] * np.array([1, 1, -1])
            move, bend = np.round(np.clip(axes(dp) * (0.5 if half else 1), -1, 1) * 32767).astype("<i2"), np.round(np.clip(axes(dn) / 2, -1, 1) * 32767).astype("<i2")
            entry = {}
            index = dict(count=len(at), indices=dict(componentType=5123))
            fresh.append((at.astype("<u2").tobytes(), index["indices"]))
            for key, v in (("POSITION", move), ("NORMAL", bend)):
                values = {}
                fresh.append((v.tobytes(), values))
                entry[key] = len(acc)
                acc.append(dict(componentType=5122, normalized=True, count=len(co), type="VEC3", sparse=dict(count=len(at), indices=index["indices"], values=values)))
                if key == "POSITION":
                    full = np.concatenate([move, np.zeros((1, 3), dtype=move.dtype)]) if len(at) < len(co) else move
                    acc[-1].update(min=full.min(0).tolist(), max=full.max(0).tolist())
            prim["targets"].append(entry)
            names.append(name)
        mesh["weights"], mesh["extras"] = [0] * len(names), {**mesh.get("extras", {}), "targetNames": names}

    if clips:
        node = {n["name"]: i for i, n in enumerate(doc["nodes"])}
        zero = {}
        fresh.append((np.zeros(1, "<f4").tobytes(), zero))
        acc.append(dict(componentType=5126, count=1, type="SCALAR", min=[0], max=[0], _view=zero))
        start, doc["animations"] = len(acc) - 1, []
        for name, clip in clips.items():
            anim = dict(name=name, channels=[], samplers=[], extras=clip["extras"])
            table, first = {}, []
            for bone, (move, turn) in clip["rows"].items():
                for kind, v in (("translation", move), ("rotation", turn)):
                    if v is None:
                        continue
                    acc.append(dict(componentType=5126, count=1, type="VEC3" if kind == "translation" else "VEC4", _view=table, byteOffset=4 * len(first)))
                    first += v
                    anim["channels"].append(dict(sampler=len(anim["samplers"]), target=dict(node=node[bone], path=kind)))
                    anim["samplers"].append(dict(input=start, output=len(acc) - 1, interpolation="STEP"))
            fresh.append((np.array(first, "<f4").tobytes(), table))
            doc["animations"].append(anim)
    for name, data in (extras or {}).items():
        next(n for n in doc["nodes"] if n.get("name") == name)["extras"] = data

    out, packed = bytearray(), []
    by_view = {a["bufferView"]: i for i, a in enumerate(acc) if "bufferView" in a}
    for vi, view in enumerate(views):
        start = view.get("byteOffset", 0)
        data = blob[start:start + view["byteLength"]]
        if vi in dropped:
            data = b""
        i, extra = by_view.get(vi), {k: v for k, v in view.items() if k in ("target", "byteStride")}
        if i in small:
            n = acc[i]["count"]
            if small[i] == "NORMAL":
                v = np.frombuffer(data, dtype=np.float32).reshape(n, 3)
                v = v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
                q = np.zeros((n, 4), dtype=np.int8)
                q[:, :3] = np.round(v * 127)
                acc[i].update(componentType=5120, normalized=True)
                extra["byteStride"] = 4
            elif small[i] == "BIND":
                q = np.frombuffer(data, dtype=np.float32).reshape(n, 4, 4).copy()  # column-major: the first three rows are the axes
                q[:, :3] *= 2
            elif small[i] == "POSITION":
                v = np.frombuffer(data, dtype=np.float32).reshape(n, 3) / 2
                assert np.abs(v).max() <= 1
                q = np.zeros((n, 4), dtype=np.int16)
                q[:, :3] = np.round(v * 32767)
                acc[i].update(componentType=5122, normalized=True)
                extra["byteStride"] = 8
                bounds = dict(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist())
            elif small[i] == "COLOR_0":
                q = np.round(np.frombuffer(data, dtype=np.uint16).reshape(n, 4) / 257).astype(np.uint8)
                acc[i].update(componentType=5121, normalized=True)
            else:
                v = np.frombuffer(data, dtype=np.float32).reshape(n, 4)
                q = np.floor(v * 255 + 0.5).astype(np.int32)
                # The four must still add up to one, so the strongest bone absorbs the rounding.
                q[np.arange(n), q.argmax(1)] += 255 - q.sum(1)
                q = q.astype(np.uint8)
                acc[i].update(componentType=5121, normalized=True)
            for k in ("min", "max"):
                acc[i].pop(k, None)
            if small[i] == "POSITION":
                acc[i].update(bounds)
            data = q.tobytes()
        while len(out) % 4:
            out.append(0)
        packed.append(dict(buffer=0, byteOffset=len(out), byteLength=len(data), **extra))
        out += data
    for data, home in fresh:
        while len(out) % 4:
            out.append(0)
        home["bufferView"] = len(packed)
        packed.append(dict(buffer=0, byteOffset=len(out), byteLength=len(data)))
        out += data
    for a in acc:
        if "_view" in a:
            a["bufferView"] = a.pop("_view")["bufferView"]
    while len(out) % 4:
        out.append(0)
    doc["bufferViews"], doc["buffers"] = packed, [{"byteLength": len(out)}]
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = sorted({*doc.get(key, []), "KHR_mesh_quantization"})
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(out)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(out), b"BIN\0") + out)
    return len(raw), os.path.getsize(path)
