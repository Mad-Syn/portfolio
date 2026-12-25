"""The obsidian ultrabook, shared by the avatar (small, simple) and the portal (large, detailed).

Closed is rotation 0 on the lid pivot. Opening by an angle a is rotation.x = -a, in Blender and in three.js alike.
"""
import math

import bpy
import numpy as np

from sdf_kit import material, paint

BODY, DECK, KEY, BEZEL = "#24272a", "#17191b", "#0f1112", "#050606"


def slab(name, w, d, h, corner, bevel, mat, *, center=(0, 0, 0), corner_seg=8, bevel_seg=3, tone=1.0):
    """Rounded rectangle with rolled edges and exact normals."""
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


def hexagon(name, r, width, z, mat, center=(0, 0), down=False):
    """Hexagonal ring: one MoS2 lattice cell, the maker's mark on the lid."""
    verts, faces = [], []
    for i in range(6):
        a = math.radians(30 + 60 * i)
        for rr in (r, r - width):
            verts.append((center[0] + rr * math.cos(a), center[1] + rr * math.sin(a), z))
    for i in range(6):
        j = (i + 1) % 6
        q = (2 * i, 2 * j, 2 * j + 1, 2 * i + 1)
        faces.append(q[::-1] if down else q)
    return mesh_object(name, verts, faces, [(0, 0, -1 if down else 1)] * len(verts), mat)


def materials():
    return {
        "body": material("LaptopBody", BODY, 0.36, 0.85),
        "deck": material("LaptopDeck", DECK, 0.42, 0.8),
        "key": material("LaptopKey", KEY, 0.62, 0.0),
        "gold": material("KeyGold", "#d4b475", 0.45, 0.2, "#d4b475", 0.9),
        "emerald": material("KeyEmerald", "#1e7a5c", 0.5, 0.0, "#2aa67c", 0.9),
        "glow": material("KeyGlow", "#0a0b0b", 0.6, 0.0, "#b8934f", 0.55),
        "bezel": material("LaptopBezel", BEZEL, 0.22, 0.0),
        "screen": material("LaptopScreen", "#0b1512", 0.3, 0.0, "#4fbf98", 1.1, vertex_color=False),
        "mark": material("LaptopMark", "#d4b475", 0.3, 1.0, "#d4b475", 0.35),
    }


def build(w=1.56, names=("Laptop", "Base", "LidPivot", "Lid", "ScreenPlane"), detail=True, tint=None):
    """Returns the root empty. Base thickness, keys and screen all scale from the width."""
    root_n, base_n, pivot_n, lid_n, screen_n = names
    m = materials()
    d, t, tl = w * 0.66, w * 0.030, w * 0.017
    cs, bs = (10, 4) if detail else (5, 2)
    root = bpy.data.objects.new(root_n, None)
    bpy.context.collection.objects.link(root)

    top = t / 2
    parts = [slab("base", w, d, t, w * 0.032, t * 0.42, m["body"], corner_seg=cs, bevel_seg=bs)]
    # Keyboard well, keys and trackpad. The hinge is at +Y, so rows run from the hinge towards the hands.
    kw, kd, ky = w * 0.86, d * 0.44, d * 0.155
    parts.append(slab("deck", w * 0.955, d * 0.93, t * 0.06, w * 0.022, t * 0.02, m["deck"], center=(0, 0, top + t * 0.01), corner_seg=cs, bevel_seg=1))
    parts.append(slab("glow", kw, kd, t * 0.05, w * 0.010, t * 0.02, m["glow"], center=(0, ky, top + t * 0.035), corner_seg=3, bevel_seg=1))
    rows, cols = 5, 14
    gap = w * 0.0065
    cw, rh = kw / cols, kd / rows
    key_h = t * 0.22
    for r in range(rows):
        y = ky + kd / 2 - rh * (r + 0.5)
        spans = [(c, 1) for c in range(cols)] if r < 4 else [(0, 1), (1, 1), (2, 1), (3, 1.5), (4.5, 5), (9.5, 1.5), (11, 1), (12, 1), (13, 1)]
        for c, span in spans:
            x = -kw / 2 + cw * (c + span / 2)
            accent = "gold" if (r, c) in {(0, 0), (2, 13)} else "emerald" if (r, c) in {(1, 2), (2, 1), (2, 2), (2, 3)} else "key"
            parts.append(slab("k", cw * span - gap, rh - gap, key_h, w * 0.0045, key_h * 0.32, m[accent], center=(x, y, top + t * 0.05 + key_h / 2), corner_seg=2 if detail else 1, bevel_seg=1))
    parts.append(slab("pad", w * 0.36, d * 0.30, t * 0.05, w * 0.012, t * 0.02, m["body"], center=(0, -d * 0.27, top + t * 0.045), corner_seg=4, bevel_seg=1, tone=0.8))
    if detail:
        for sx in (-1, 1):
            for i in range(3):
                parts.append(slab("port", t * 0.1, d * (0.05 if i else 0.03), t * 0.24, t * 0.04, t * 0.03, m["bezel"], center=(sx * (w / 2 - t * 0.02), d * (0.30 - i * 0.085), 0), corner_seg=2, bevel_seg=1))
            parts.append(slab("foot", w * 0.05, d * 0.8, t * 0.12, w * 0.012, t * 0.05, m["key"], center=(sx * w * 0.42, 0, -t / 2 - t * 0.03), corner_seg=3, bevel_seg=1))
    base = join(base_n, parts)
    base.parent = root

    pivot = bpy.data.objects.new(pivot_n, None)
    bpy.context.collection.objects.link(pivot)
    pivot.parent = root
    pivot.location = (0, d / 2 - t * 0.35, top + tl * 0.7)
    # Lid, modeled closed: it reaches from the hinge back over the keys, screen down.
    cy = -d / 2 + t * 0.35
    lid_parts = [
        slab("lid", w, d, tl, w * 0.032, tl * 0.42, m["body"], center=(0, cy, tl * 0.25), corner_seg=cs, bevel_seg=bs),
        slab("bezel", w * 0.978, d * 0.968, tl * 0.1, w * 0.026, tl * 0.03, m["bezel"], center=(0, cy, -tl * 0.27), corner_seg=cs, bevel_seg=1),
        slab("hinge", w * 0.72, t * 0.55, t * 0.42, t * 0.12, t * 0.12, m["deck"], center=(0, 0, 0), corner_seg=3, bevel_seg=2),
        hexagon("mark", w * 0.050, w * 0.010, tl * 0.76, m["mark"], center=(0, cy)),
        hexagon("mark2", w * 0.022, w * 0.006, tl * 0.76, m["mark"], center=(0, cy)),
    ]
    lid = join(lid_n, lid_parts)
    lid.parent = pivot
    sw = w * 0.940
    sh = sw / 1.6
    screen = plane(screen_n, sw, sh, -tl * 0.345, m["screen"], center=(0, cy + d * 0.006), down=True)
    screen.parent = pivot
    root["screen"] = [sw, sh]
    return root, base, pivot, lid, screen
