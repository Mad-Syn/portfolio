"""public/models/sets.glb: the two large things of the film. The rectorate of ITS, which he runs to and through, and the box of the silver medal, which he climbs onto.

    blender --background --python scripts/build_sets.py [-- --look DIR]

White like architects' models, with dark glass and the cyan of his jacket. y is up here as in the film, z towards the viewer. What light does not reach is baked
into one grey picture each (public/models/<name>-shade.webp, second set of coordinates), which the page multiplies with the white.
The rectorate follows the official photographs: three storeys, a wide slab over the porch, the emblem on the middle part, a hipped roof in two steps.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import sdf_kit as k  # noqa: E402
from mathutils import Vector  # noqa: E402

OUT = os.path.join(HERE, "..", "public", "models")
k.clear_scene()
MATS = {"white": ("#eef1f2", 0.62, 0.0), "roof": ("#dfe5e8", 0.70, 0.0), "glass": ("#14181b", 0.16, 0.35), "frame": ("#c9d0d3", 0.5, 0.0), "cyan": ("#1f9ab8", 0.55, 0.0), "cloth": ("#1b87a2", 0.95, 0.0)}
MAT = {n: k.material(n.capitalize(), c, r, m, vertex_color=False) for n, (c, r, m) in MATS.items()}


class Model:
    """Boxes and slopes, gathered into one mesh. Axes as in the film."""

    def __init__(self, name):
        self.name, self.bm, self.slots = name, bmesh.new(), []

    def slot(self, m):
        if m not in self.slots:
            self.slots.append(m)
        return self.slots.index(m)

    def face(self, pts, m):
        f = self.bm.faces.new([self.bm.verts.new((x, -z, y)) for x, y, z in pts])
        f.material_index = self.slot(m)
        return f

    def box(self, x, y, z, w, h, d, m, skip=""):
        """Middle in x and z, foot in y."""
        a, b, c, e, g, i = x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2
        v = {n: self.bm.verts.new((p, -r, q)) for n, (p, q, r) in {"lbf": (a, c, i), "rbf": (b, c, i), "rtf": (b, e, i), "ltf": (a, e, i), "lbb": (a, c, g), "rbb": (b, c, g), "rtb": (b, e, g), "ltb": (a, e, g)}.items()}
        for side, q in {"f": "lbf rbf rtf ltf", "b": "rbb lbb ltb rtb", "l": "lbb lbf ltf ltb", "r": "rbf rbb rtb rtf", "t": "ltf rtf rtb ltb", "u": "lbb rbb rbf lbf"}.items():
            if side not in skip:
                self.bm.faces.new([v[n] for n in q.split()]).material_index = self.slot(m)

    def prism(self, outline, x0, x1, m):
        """An outline in y and z, drawn out along x."""
        n = len(outline)
        for i in range(n):
            (y0, z0), (y1, z1) = outline[i], outline[(i + 1) % n]
            self.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], m)

    def done(self, bevel):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for m in self.slots:
            me.materials.append(MAT[m])
        bpy.context.view_layer.objects.active = ob
        b = ob.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = bevel, 1, "ANGLE", math.radians(50), True
        for p in me.polygons:
            p.use_smooth = True
        bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier="b")
        return ob


def rektorat(s=1.3):
    t = Model("Rektorat")
    w, d = 15.2, 6.0
    D = d / 2
    box = lambda x, y, z, a, h, b, m, skip="": t.box(x * s, y * s, z * s, a * s, h * s, b * s, m, skip)
    box(0, 0, 0, w + 1.6, .16, d + 1.8, "white", "u")
    # The ground floor: two halves with a way through the middle, wide enough for him and the camera.
    WAY, H0 = 4.3, 2.30
    side = (w - .5 - WAY) / 2
    for q in (-1, 1):
        box(q * (WAY / 2 + side / 2), .16, -.6, side, H0 - .16, d - 1.3, "white", "u")
    # Everything above it, in one block over the way.
    box(0, H0 - .10, -.6, w - .5, 4.45, d - 1.3, "white")
    for x in np.linspace(-w / 2 + .3, w / 2 - .3, 9):
        if abs(x) > 2.4:
            box(x, .16, D - .10, .26, H0 - .16, .26, "white", "u")
    box(0, H0, .35, w + .1, .50, d - .2, "white"); box(0, H0, D + .30, 5.6, .50, 1.15, "white")
    box(0, 4.20, .30, w + .1, .20, d - .2, "white"); box(0, 4.40, .20, w, 2.30, d - .2, "white"); box(0, 6.70, .20, w + .35, .22, d + .15, "white")
    for q in (-1, 1):
        box(q * 2.42, .16, D + .42, .40, 6.54, .50, "white", "u"); box(q * (w / 2 - .14), .16, D - .02, .34, 6.54, .46, "white", "u")
    box(0, 4.50, D + .28, 4.45, 2.20, .16, "white")

    def glass(x, y, a, h, z, rows=1):
        box(x, y, z, a, h, .04, "glass", "bu")
        n = max(1, round(a / .62))
        for i in range(n + 1):
            box(x - a / 2 + i * a / n, y, z + .03, .05, h, .05, "frame", "bu")
        for j in range(rows + 2):
            box(x, y + h * j / (rows + 1) - .02, z + .03, a, .04, .05, "frame", "b")

    for q in (-1, 1):
        glass(q * 5.02, 2.92, 4.50, 1.16, D - .18); glass(q * 5.02, .32, 4.50, 1.84, D - .62)
        for x in (3.05, 3.95, 6.1, 7.0):
            glass(q * x, 4.95, .62, 1.20, D + .125)
    glass(0, 2.92, 4.10, 1.16, D - .52)
    # A thin line of cyan under the eaves and along the slab: all the colour there is, with the emblem.
    box(0, 6.655, .20, w + .22, .045, d + .05, "cyan"); box(0, 2.255, D + .30, 5.5, .045, 1.10, "cyan")

    # The roof: courses of tiles, each a little over the one below, and a ridge on every hip.
    for y0, a0, b0, y1, a1, b1 in ((6.92, 5.4, 2.85, 7.65, 3.45, 1.55), (7.85, 3.85, 1.95, 9.20, .34, .14)):
        n = round(math.hypot(y1 - y0, b0 - b1) / .17)
        for j in range(n):
            u, v = j / n, (j + 1) / n
            A, B, Y = (lambda e: a0 + (a1 - a0) * e), (lambda e: b0 + (b1 - b0) * e), (lambda e: y0 + (y1 - y0) * e)
            lo = [(-A(u), B(u)), (A(u), B(u)), (A(u), -B(u)), (-A(u), -B(u))]
            hi = [(-A(v), B(v)), (A(v), B(v)), (A(v), -B(v)), (-A(v), -B(v))]
            for i in range(4):
                (p, q), (r, e) = lo[i], lo[(i + 1) % 4]; (p1, q1), (r1, e1) = hi[i], hi[(i + 1) % 4]
                f = lambda x, y, z: (x * s, y * s, z * s)
                t.face([f(p, Y(u) + .05, q), f(r, Y(u) + .05, e), f(r1, Y(v), e1), f(p1, Y(v), q1)], "roof")
                t.face([f(p, Y(u) - .01, q), f(r, Y(u) - .01, e), f(r, Y(u) + .05, e), f(p, Y(u) + .05, q)], "roof")
        for sx in (-1, 1):
            for sz in (-1, 1):
                a, b = Vector((sx * a0, y0 + .07, sz * b0)), Vector((sx * a1, y1 + .05, sz * b1))
                x = (b - a).cross(Vector((0, 1, 0))).normalized() * .07; up = Vector((0, .07, 0))
                q = [a - x, a + up, a + x], [b - x, b + up, b + x]
                for i in range(2):
                    pts = [q[0][i], q[0][i + 1], q[1][i + 1], q[1][i]]
                    t.face([tuple(c * s for c in p) for p in (pts if sx * sz > 0 else pts[::-1])], "roof")
    box(0, 7.62, 0, 6.95, .26, 3.15, "white"); box(0, 9.16, 0, .5, .12, .26, "white"); box(0, 9.28, 0, .07, .75, .07, "frame")
    return t.done(.022)


W, DEEP, HIGH = 6.8, 3.9, 1.9
BACK = -2.75


def medal_box():
    """Its rim is where he stands: y = 0. He stands at z = 0, the lid turns about its rear edge."""
    t = Model("MedalBox")
    mid, e = BACK + DEEP / 2, .20
    t.box(0, -HIGH, mid, W, HIGH - .02, DEEP, "white")
    t.box(0, -HIGH - .16, mid, W + .34, .18, DEEP + .34, "white")
    for q in (-1, 1):
        t.box(q * (W / 2 - e / 2), -.02, mid, e, .04, DEEP, "white", "u"); t.box(0, -.02, mid + q * (DEEP / 2 - e / 2), W - 2 * e, .04, e, "white", "u")
    t.box(0, -.02, mid, W - 2 * e, .022, DEEP - 2 * e, "cloth", "u")
    front = mid + DEEP / 2
    for y in (-.20, -HIGH + .14):
        t.box(0, y, front + .012, W - .5, .045, .03, "cyan", "b")
    # The row of carved diamonds, one in the other.
    for i in range(9):
        x, y = (i - 4) * .68, -HIGH / 2 + .02
        for r, z, m in ((.29, .035, "white"), (.185, .055, "cyan"), (.095, .075, "white")):
            h = r * 1.28
            p = [(x - r, y), (x, y - h), (x + r, y), (x, y + h)]
            t.face([(a, b, front + z) for a, b in p], m)
            for j in range(4):
                (a, b), (c, g) = p[j], p[(j + 1) % 4]
                t.face([(c, g, front), (c, g, front + z), (a, b, front + z), (a, b, front)][::-1], m)
    return t.done(.016)


def lid():
    """Closed it would lie on the box; here it stands up from its hinge, its inside towards the viewer, and the picture comes in the page."""
    t = Model("MedalLid")
    h, e, d = DEEP - .02, .17, .26
    t.box(0, 0, -d + .04, W, h, .08, "white")
    for q in (-1, 1):
        t.box(q * (W / 2 - e / 2), 0, -d / 2 + .02, e, h, d, "white")
    for y in (0, h - e):
        t.box(0, y, -d / 2 + .02, W - 2 * e, e, d, "white")
    t.box(0, e, -d + .09, W - 2 * e, h - 2 * e, .03, "cloth", "b")
    o, a = .10, .035
    for q in (-1, 1):
        t.box(q * (W / 2 - e - o), e + o - a / 2, -d + .115, a, h - 2 * e - 2 * o + a, .04, "cyan", "b")
    for y in (e + o, h - e - o):
        t.box(0, y - a / 2, -d + .115, W - 2 * e - 2 * o, a, .04, "cyan", "b")
    return t.done(.016)


def bake(obs, name, size, floor=None):
    """How much of the sky every spot sees, for several things in one picture."""
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "OPTIX"; prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        s.cycles.device = "GPU"
    except TypeError:
        pass
    s.cycles.samples = 128
    s.world = s.world or bpy.data.worlds.new("w")
    s.world.light_settings.distance = 4.0
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name="shade")
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0022, area_weight=0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new(name, size, size); img.colorspace_settings.name = "Non-Color"
    for m in {m for o in obs for m in o.data.materials}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n; n.select = True
    s.render.bake.margin = 5
    bpy.ops.object.bake(type="AO", use_clear=True)
    a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[..., 0]
    for m in {m for o in obs for m in o.data.materials}:
        for n in [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE"]:
            m.node_tree.nodes.remove(n)
    # White paint throws light back into its own corners, so they never go as dark as the open sky alone would say. Nor may a hidden face next to a seen one leave a black corner.
    a = np.clip(a, 0, 1); a = a / (1 - .72 * (1 - a)); a = np.maximum(a, .46); g = bpy.data.images.new(name + "g", size, size); g.colorspace_settings.name = "Non-Color"
    px = np.ones((size, size, 4), np.float32); px[..., :3] = a[..., None]; g.pixels.foreach_set(px.ravel())
    s.render.image_settings.file_format = "WEBP"; s.render.image_settings.quality = 84; s.render.image_settings.color_mode = "BW"
    g.file_format = "WEBP"; path = os.path.join(OUT, f"{name}-shade.webp"); g.filepath_raw = path; g.save(quality=78)
    return path


house = rektorat()
chest, top = medal_box(), lid()
if "--fast" not in sys.argv:
    bake([house], "rektorat", 1536)
    # The lid is baked as it stands over the box.
    top.location = (0, -BACK + 1e-3, 0); top.rotation_euler.x = math.radians(-12); bpy.context.view_layer.update()
    bake([chest, top], "medal", 1024)
    top.location = (0, 0, 0); top.rotation_euler.x = 0
before, after = k.export_glb(os.path.join(OUT, "sets.glb"), [house, chest, top])
print("SETS", before, "->", after, "bytes", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (house, chest, top)}, {n: os.path.getsize(os.path.join(OUT, n)) for n in os.listdir(OUT) if "shade" in n})

if "--look" in sys.argv:
    at = sys.argv[sys.argv.index("--look") + 1]
    for o, pic in ((house, "rektorat"), (chest, "medal"), (top, "medal")):
        for m in o.data.materials:
            b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); im = m.node_tree.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(os.path.join(OUT, f"{pic}-shade.webp"))
            mix = m.node_tree.nodes.new("ShaderNodeMixRGB"); mix.blend_type = "MULTIPLY"; mix.inputs[0].default_value = 1; mix.inputs[1].default_value = b.inputs["Base Color"].default_value; m.node_tree.links.new(im.outputs[0], mix.inputs[2]); m.node_tree.links.new(mix.outputs[0], b.inputs["Base Color"])
    i_ = bpy.context.scene.render.image_settings; i_.file_format, i_.color_mode = "PNG", "RGB"
    chest.hide_render = top.hide_render = True
    k.studio(1100, 24, "#ffffff"); k.shoot(os.path.join(at, "set-house.png"), (-9, -30, 5.5), (0, 0, 5.0), 42); k.shoot(os.path.join(at, "set-way.png"), (0, -13, 2.0), (0, 0, 2.6), 30)
    house.hide_render = True; chest.hide_render = top.hide_render = False; top.location = (0, -BACK, 0); top.rotation_euler.x = math.radians(-12)
    k.shoot(os.path.join(at, "set-box.png"), (-4, -13, 2.8), (0, 0, .8), 42)
