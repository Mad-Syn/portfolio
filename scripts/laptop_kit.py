"""The HP Victus, shared by the avatar (small, simple) and the portal (large, detailed): slate chassis with chamfered edges, one wide hinge
set in from the back, exhaust louvres behind it, a white-lit keyboard and the chrome V on the lid.

Closed is rotation 0 on the lid pivot. Opening by an angle a is rotation.x = -a, in Blender and in three.js alike.
"""
import math

import bpy
import numpy as np

from sdf_kit import material, paint

BODY, DECK, KEY, BEZEL = "#1e2329", "#1a1f25", "#0f1215", "#050606"


def slab(name, w, d, h, corner, bevel, mat, *, center=(0, 0, 0), corner_seg=8, bevel_seg=3, tone=1.0):
    """Rounded rectangle with rolled edges and exact normals."""
    corner = max(corner, bevel * 1.6)  # otherwise the rolled edge eats the corner up, its points fall together and the flat top is shaded like a pillow
    outline, dirs = [], []
    for cx, cy, a0 in [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]:
        for i in range(corner_seg + 1):
            a = math.radians(a0 + 90 * i / corner_seg)
            dirs.append((math.cos(a), math.sin(a)))
            outline.append((cx * (w / 2 - corner) + corner * math.cos(a), cy * (d / 2 - corner) + corner * math.sin(a)))
    n = len(outline)
    verts, normals, faces = [], [], []
    levels = [math.radians(-90 + 90 * i / bevel_seg) for i in range(bevel_seg + 1)] + [math.radians(90 * i / bevel_seg) for i in range(bevel_seg + 1)]
    for li, t in enumerate(levels):
        z = (-h / 2 + bevel if li <= bevel_seg else h / 2 - bevel) + bevel * math.sin(t)
        inset = bevel * (1 - math.cos(t))
        for (x, y), (dx, dy) in zip(outline, dirs):
            verts.append((x - dx * inset + center[0], y - dy * inset + center[1], z + center[2]))
            normals.append((dx * math.cos(t), dy * math.cos(t), math.sin(t)))
    for li in range(len(levels) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((li * n + i, li * n + j, (li + 1) * n + j, (li + 1) * n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple((len(levels) - 1) * n + i for i in range(n)))
    return mesh_object(name, verts, faces, normals, mat, tone)


def mesh_object(name, verts, faces, normals, mat, tone=1.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    if normals is not None:
        me.normals_split_custom_set_from_vertices(normals)
    paint(me, np.full((len(verts), 3), tone))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def plane(name, w, d, z, mat, center=(0, 0), down=False):
    """Flat quad with a full 0-1 UV. `down` faces -Z and reads upright once the lid is open."""
    x, y = center
    verts = [(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], [(3, 2, 1, 0)] if down else [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    flat = [(0, 1), (1, 1), (1, 0), (0, 0)] if down else [(0, 0), (1, 0), (1, 1), (0, 1)]
    for loop in me.loops:
        uv.data[loop.index].uv = flat[loop.vertex_index]
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def join(name, obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = obs[0].data.name = name
    return obs[0]


def prism(name, outline, z0, z1, chamfer, mat):
    """A flat shape with straight sides and a chamfered upper edge, every face with its own normal, so metal shows its facets. `outline`
    runs counter-clockwise and is convex."""
    p = np.array(outline, dtype=float)
    n = len(p)
    edge = np.roll(p, -1, 0) - p
    out = np.stack([edge[:, 1], -edge[:, 0]], 1) / np.linalg.norm(edge, axis=1)[:, None]
    # Each corner moves in along both of its edges at once.
    inner = []
    for i in range(n):
        a, b = out[i - 1], out[i]
        inner.append(p[i] - (a + b) / (1 + a @ b) * chamfer)
    verts, normals, faces = [], [], []

    def face(pts, normal):
        faces.append(tuple(range(len(verts), len(verts) + len(pts))))
        verts.extend(pts)
        normals.extend([normal] * len(pts))
    k45 = math.sqrt(0.5)
    for i in range(n):
        j = (i + 1) % n
        (ox, oy), a, b, c, d = out[i], p[i], p[j], inner[i], inner[j]
        face([(*a, z0), (*b, z0), (*b, z1 - chamfer), (*a, z1 - chamfer)], (ox, oy, 0))
        face([(*a, z1 - chamfer), (*b, z1 - chamfer), (*d, z1), (*c, z1)], (ox * k45, oy * k45, k45))
    face([(*q, z1) for q in inner], (0, 0, 1))
    return mesh_object(name, verts, faces, normals, mat)


def victus_v(size, z, high, mat, center=(0, 0)):
    """The V of the lid: two leaning blades of polished metal that meet in a point, a hairline apart. The lid opens away from its front
    edge, so the point lies towards the hinge (+Y) and the V stands upright once it is open."""
    x, y = center
    h, top, inner, foot, slit = size, size * 0.60, size * 0.315, size * 0.022, size * 0.012
    blades = []
    for s in (1, -1):
        shape = [(x + s * slit, y + h * 0.5), (x + s * slit, y + h * 0.5 - h * 0.36), (x + s * inner, y - h * 0.5), (x + s * top, y - h * 0.5), (x + s * (slit + foot), y + h * 0.5)]
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(shape, shape[1:] + shape[:1]))
        blades.append(prism("blade", shape if area > 0 else shape[::-1], z, z + high, high * 0.45, mat))
    return blades


def materials():
    return {
        "body": material("LaptopBody", BODY, 0.42, 0.55),
        "deck": material("LaptopDeck", DECK, 0.46, 0.50),
        "key": material("LaptopKey", KEY, 0.62, 0.0),
        # The light under the keys, and the letters it shines through. The page drives both, for the wave that runs over them.
        "glow": material("KeyGlow", "#10151a", 0.6, 0.0, "#e8eef2", 0.55),
        "legend": material("KeyLegend", "#c9d2d8", 0.5, 0.0, "#e8eef2", 1.1),
        "vent": material("LaptopVent", "#07090b", 0.8, 0.2),
        "bezel": material("LaptopBezel", BEZEL, 0.22, 0.0),
        "screen": material("LaptopScreen", "#0b1512", 0.3, 0.0, "#4fbf98", 1.1, vertex_color=False),
        "trim": material("LaptopTrim", "#8b949c", 0.34, 0.80),
        "mark": material("LaptopMark", "#d8dde4", 0.14, 0.94),
    }


def build(w=1.56, names=("Laptop", "Base", "LidPivot", "Lid", "ScreenPlane"), detail=True, tint=None):
    """Returns the root empty. Base thickness, keys and screen all scale from the width."""
    root_n, base_n, pivot_n, lid_n, screen_n = names
    m = materials()
    # The lid turns `shelf` in from the back edge: what lies behind it is the exhaust.
    shelf = w * 0.058
    ld = w * 0.646
    d, t, tl = ld + shelf, w * 0.036, w * 0.0165
    cs, bs = (3, 1) if detail else (2, 1)  # few segments on purpose: chamfers, not curves
    root = bpy.data.objects.new(root_n, None)
    bpy.context.collection.objects.link(root)

    top, hinge_y = t / 2, d / 2 - shelf
    parts = [slab("base", w, d, t, w * 0.024, t * 0.30, m["body"], corner_seg=cs, bevel_seg=bs)]
    # Keyboard well, keys and trackpad. The hinge is at +Y, so rows run from the hinge towards the hands.
    kw, kd = w * 0.900, ld * 0.430
    ky = hinge_y - ld * 0.115 - kd / 2
    parts.append(slab("deck", w * 0.965, ld * 0.945, t * 0.05, w * 0.014, t * 0.02, m["deck"], center=(0, hinge_y - ld * 0.500, top + t * 0.008), corner_seg=cs, bevel_seg=1))
    parts.append(slab("glow", kw + w * 0.008, kd + w * 0.008, t * 0.045, w * 0.008, t * 0.02, m["glow"], center=(0, ky, top + t * 0.030), corner_seg=2, bevel_seg=1))
    # Fourteen units of letters, a slim gap, then the number pad. The function row is half as deep as the others.
    pad_gap, pad = 0.35, 3
    unit = kw / (14 + pad_gap + pad)
    rows = [0.62, 1, 1, 1, 1, 1]
    rh = kd / sum(rows)
    gap, key_h = w * 0.0056, t * 0.20
    letters = [
        [(c, 1) for c in range(14)], [(c, 1) for c in range(13)] + [(13, 1)], [(0, 1.5)] + [(1.5 + c, 1) for c in range(11)] + [(12.5, 1.5)],
        [(0, 1.75)] + [(1.75 + c, 1) for c in range(10)] + [(11.75, 2.25)], [(0, 2.25)] + [(2.25 + c, 1) for c in range(9)] + [(11.25, 1.75), (13, 1)],
        [(0, 1.25), (1.25, 1), (2.25, 1.25), (3.5, 5), (8.5, 1.25), (9.75, 1.25), (11, 1), (12, 1), (13, 1)],
    ]
    y = ky + kd / 2
    for r, share in enumerate(rows):
        y -= rh * share / 2
        for c, span in letters[r] + [(14 + pad_gap + i, 1) for i in range(pad)]:
            x = -kw / 2 + unit * (c + span / 2)
            deep = rh * share - gap
            parts.append(slab("k", unit * span - gap, deep, key_h, w * 0.0036, key_h * 0.30, m["key"], center=(x, y, top + t * 0.045 + key_h / 2), corner_seg=1, bevel_seg=1))
            if detail and span < 3:
                parts.append(plane("legend", unit * 0.19, deep * 0.15, top + t * 0.045 + key_h + t * 0.004, m["legend"], center=(x - (unit * span - gap) * 0.5 + unit * 0.27, y + deep * 0.15)))
        y -= rh * share / 2
    ty = (ky - kd / 2 + hinge_y - ld * 0.972) / 2
    parts.append(slab("padrim", w * 0.312, ld * 0.330, t * 0.03, w * 0.009, t * 0.012, m["vent"], center=(-w * 0.045, ty, top + t * 0.038), corner_seg=2, bevel_seg=1))
    parts.append(slab("pad", w * 0.306, ld * 0.322, t * 0.05, w * 0.007, t * 0.02, m["body"], center=(-w * 0.045, ty, top + t * 0.036), corner_seg=2, bevel_seg=1, tone=0.86))
    # Behind the hinge: a dark tray across the exhaust with leaning louvres, open to the back as well.
    tray = shelf * 0.62
    parts.append(slab("tray", w * 0.800, tray, t * 0.05, w * 0.004, t * 0.02, m["vent"], center=(0, d / 2 - shelf * 0.44, top + t * 0.004), corner_seg=1, bevel_seg=1))
    count = 34 if detail else 16
    pitch = w * 0.785 / count
    for i in range(count):
        x = -w * 0.785 / 2 + pitch * (i + 0.5)
        lean, half, y0, y1 = pitch * 0.42, pitch * 0.19, d / 2 - shelf * 0.44 - tray * 0.46, d / 2 - shelf * 0.44 + tray * 0.46
        parts.append(prism("louvre", [(x - half - lean, y0), (x + half - lean, y0), (x + half + lean, y1), (x - half + lean, y1)], top, top + t * 0.105, t * 0.02, m["body"]))
    for sx in (-1, 1):
        parts.append(slab("exhaust", w * 0.30, t * 0.10, t * 0.42, t * 0.10, t * 0.02, m["vent"], center=(sx * w * 0.265, d / 2 - t * 0.02, 0), corner_seg=1, bevel_seg=1))
    if detail:
        for sx in (-1, 1):
            for i in range(3):
                parts.append(slab("port", t * 0.1, d * (0.05 if i else 0.03), t * 0.22, t * 0.04, t * 0.03, m["bezel"], center=(sx * (w / 2 - t * 0.02), d * (0.24 - i * 0.085), 0), corner_seg=2, bevel_seg=1))
            parts.append(slab("foot", w * 0.05, d * 0.8, t * 0.12, w * 0.012, t * 0.05, m["key"], center=(sx * w * 0.42, 0, -t / 2 - t * 0.03), corner_seg=2, bevel_seg=1))
    base = join(base_n, parts)
    base.parent = root

    pivot = bpy.data.objects.new(pivot_n, None)
    bpy.context.collection.objects.link(pivot)
    pivot.parent = root
    pivot.location = (0, hinge_y, top + tl * 0.95)
    # Lid, modeled closed: it reaches from the hinge back over the keys, screen down. Its foot is cut free of the deck on both sides, so only
    # the one wide pillar in the middle carries it.
    lift = t * 0.20
    cy = -ld / 2 - lift * 0.5
    mark_at = (0, cy)
    lid_parts = [
        slab("lid", w, ld - lift, tl, w * 0.022, tl * 0.34, m["body"], center=(0, cy, tl * 0.25), corner_seg=cs, bevel_seg=bs),
        # A line of mica silver all round the lid: it draws the machine's outline against dark cloth and dark stone.
        slab("rim", w * 1.003, (ld - lift) * 1.004, tl * 0.15, w * 0.022, tl * 0.04, m["trim"], center=(0, cy, -tl * 0.10), corner_seg=cs, bevel_seg=1),
        slab("bezel", w * 0.984, (ld - lift) * 0.980, tl * 0.1, w * 0.018, tl * 0.03, m["bezel"], center=(0, cy, -tl * 0.27), corner_seg=cs, bevel_seg=1),
        slab("pillar", w * 0.560, t * 0.72, t * 0.52, t * 0.16, t * 0.16, m["deck"], center=(0, -t * 0.16, -tl * 0.10), corner_seg=2, bevel_seg=2),
        *(slab("cap", w * 0.006, t * 0.76, t * 0.56, t * 0.16, t * 0.10, m["vent"], center=(sx * w * 0.282, -t * 0.16, -tl * 0.10), corner_seg=2, bevel_seg=1) for sx in (-1, 1)),
        *victus_v(w * 0.128, tl * 0.74, tl * 0.26, m["mark"], mark_at),
    ]
    lid = join(lid_n, lid_parts)
    lid.parent = pivot
    sw = w * 0.962
    sh = sw / 1.6
    screen = plane(screen_n, sw, sh, -tl * 0.345, m["screen"], center=(0, cy - (ld - lift) * 0.49 + sh / 2 + w * 0.012), down=True)
    screen.parent = pivot
    root["screen"] = [sw, sh]
    return root, base, pivot, lid, screen
