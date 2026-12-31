"""Photographs what passes between the scenes: the lid of the box, a strip of bamboo, a cut through the floor and the ground under it. And one piece of floor and laid tiles for the long wall.
Run: blender --background --python scripts/nusantara/patches.py -- OUT TILES"""
import math, sys
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import models as M, things as Q, props as R
V = Q.V; out, folder = sys.argv[sys.argv.index("--") + 1:][:2]; out = Path(out); out.mkdir(parents=True, exist_ok=True)
Q.TONES += ["tanah", "pasir", "akar", "batu"]; Q.T.update({n: i for i, n in enumerate(Q.TONES)}); M.LOOK.update({"tanah": ("5b3a26", .95, "plaster"), "pasir": ("c9a877", .95, "plaster"), "akar": ("8a6a48", .9, "wood"), "batu": ("8d857a", .85, "stone")})
def lid():
    t = Q.Thing(); w, h = 3.2, 2.0; t.box(0, -h / 2, -.06, w, h, .05, "jatitua", "f")
    for i in range(5): t.box(-w / 2 + (i + .5) * w / 5, -h / 2, 0, w / 5 - .008, h, .06, "jatitua", "flr")
    for x, y, a, b in ((0, h / 2 - .10, w, .20), (0, -h / 2 + .10, w, .20)): t.box(x, y - b / 2, .06, a, b, .07, "jatitua")
    for s in (-1, 1): t.box(s * (w / 2 - .10), -h / 2, .06, .20, h, .07, "jatitua")
    for k, (o, d) in enumerate(((.225, .02), (.30, .012))):
        for s in (-1, 1): t.box(0, s * (h / 2 - o) - .012, .08, w - 2 * o, .024 if k == 0 else .010, d + .03, "emas"); t.box(s * (w / 2 - o), -h / 2 + o, .08, .024 if k == 0 else .010, h - 2 * o, d + .03, "emas")
    for i in range(5):
        for j in range(3):
            x, y = (i - 2) * .50, (j - 1) * .46
            for k, tone in ((1, "emas"), (.72, "jatitua"), (.42, "emas"), (.20, "beludru")): t.cut([[(x + k * .20 * math.cos(a), y + k * .185 * math.sin(a)) for a in np.linspace(0, 6.2832, 4, endpoint=False)]], (0, 0, .055 + .014 * (1 - k)), V(1, 0, 0), V(0, 1, 0), .03, tone)
    for sx in (-1, 1):
        for sy in (-1, 1): t.ball(sx * (w / 2 - .10), sy * (h / 2 - .10), .13, .045, "emas", 18)
    return t
def strip():
    t = Q.Thing(); [R.strip(t, [(x, .02, z) for z in np.linspace(-3, 3, 60)], .5, (1, 0, 0), "anyam", .02) for x in (0,)]; [t.box(0, .0, z, .5, .032, .028, "anyam2", "t") for z in (-1.05, 1.15)]; return t
def soil():
    """From above: tiles on their edge, mortar, sand, bricks; then the ground itself (see `ground`), and at last the boards of a ceiling."""
    r = np.random.default_rng(5); t = Q.Thing(); w = 4.8; y = [1.95]
    def layer(h, tone): y[0] -= h; t.box(0, y[0], 0, w, h, .1, tone, "f")
    for i in range(12): t.box(-w / 2 + (i + .5) * w / 12, 1.875, .02, w / 12 - .006, .075, .1, ("merah", "gading")[i % 2], "flrt")
    y[0] = 1.875; layer(.05, "mortar"); top = 1.725
    for j in range(3): t_ = top - .115 * (j + 1); [t.box(-w / 2 + (i + .5 * (j % 2)) * .30, t_ + .006, .02 + r.uniform(-.008, .008), .288, .103, .1, "bata", "flrtu") for i in range(18)]
    t.box(0, top - .345, -.01, w, .345 + .1, .1, "mortar", "f"); hi = top - .345
    for i in range(26):
        a = r.uniform(-w / 2, w / 2); p = [V(a, hi + .02, .10)]; d = V(r.uniform(-.6, .6), -1, 0); n = int(r.integers(9, 24)); thick = r.choice((.022, .012, .007))
        for _ in range(n): d = Q.unit(d + V(r.uniform(-.55, .55), r.uniform(-.25, .12), 0)); p.append(p[-1] + d * .085)
        t.tube(p, lambda v, k=thick: k * (1 - .88 * v), "akar", 8)
    t.box(0, -1.95, -.02, w, .34, .1, "jatitua", "f")
    for i in range(16): t.box(-w / 2 + (i + .5) * .30, -1.95, .02, .294, .30, .1, "jatitua", "flrt")
    t.box(0, -1.65, .08, w, .05, .12, "jatitua", "ft"); return t
def ground():
    """Earth as it is when it is cut: lumps, darker above and red below, with stones that were never round."""
    r = np.random.default_rng(11); w, lo, hi = 4.8, -1.66, 1.42; nx, ny = 1000, 640; x, y = np.meshgrid(np.linspace(-w / 2, w / 2, nx), np.linspace(lo, hi, ny))
    fy, fx = np.meshgrid(np.fft.fftfreq(ny, (hi - lo) / ny), np.fft.rfftfreq(nx, w / nx), indexing='ij'); k = np.hypot(fx, fy); s_ = np.fft.irfft2(np.fft.rfft2(r.normal(size=(ny, nx))) * np.maximum(k, .8) ** -1.75, s=(ny, nx)); f = s_ / s_.std() * .024
    me = bpy.data.meshes.new("ground"); i = np.arange(nx * ny).reshape(ny, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); me.from_pydata(np.stack([x, y, f + .03], -1).reshape(-1, 3).tolist(), [], q.tolist()); me.shade_smooth()
    m = bpy.data.materials.new("earth"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; s_ = n["Principled BSDF"]; s_.inputs["Roughness"].default_value = 1; s_.inputs["Specular IOR Level"].default_value = .12; g, sep, ramp, noise, add, mix = (n.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB", "ShaderNodeTexNoise", "ShaderNodeMath", "ShaderNodeMixRGB"))
    noise.inputs["Scale"].default_value = 3.2; noise.inputs["Detail"].default_value = 9; l.new(g.outputs["Object"], sep.inputs[0]); l.new(g.outputs["Object"], noise.inputs["Vector"]); add.operation = "MULTIPLY_ADD"; l.new(noise.outputs[0], add.inputs[0]); add.inputs[1].default_value = 1.5; l.new(sep.outputs[1], add.inputs[2]); scale = n.new("ShaderNodeMapRange"); scale.inputs[1].default_value = -.9; scale.inputs[2].default_value = 2.2; l.new(add.outputs[0], scale.inputs[0]); l.new(scale.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].position, e[0].color = 0, (.150, .052, .024, 1); e[1].position, e[1].color = 1, (.026, .015, .010, 1)
    for at, c_ in ((.33, (.118, .046, .022, 1)), (.62, (.062, .030, .017, 1))): k = e.new(at); k.color = c_
    fine = n.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 70; fine.inputs["Detail"].default_value = 6; l.new(g.outputs["Object"], fine.inputs["Vector"]); mix.blend_type = "OVERLAY"; mix.inputs[0].default_value = .55; l.new(ramp.outputs[0], mix.inputs[1]); l.new(fine.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], s_.inputs["Base Color"]); bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .55; bump.inputs["Distance"].default_value = .02; l.new(fine.outputs[0], bump.inputs["Height"]); l.new(bump.outputs[0], s_.inputs["Normal"]); me.materials.append(m)
    o = bpy.data.objects.new("ground", me); s.collection.objects.link(o); o.matrix_world = TO; made = [o]; tones = [bpy.data.materials.new(f"rock{j}") for j in range(4)]
    for j, (mt, c_) in enumerate(zip(tones, ((.16, .145, .125), (.085, .078, .070), (.22, .17, .115), (.12, .065, .042)))): mt.use_nodes = True; b_ = mt.node_tree.nodes["Principled BSDF"]; b_.inputs["Roughness"].default_value = .9; nz, rp, bp = (mt.node_tree.nodes.new(k) for k in ("ShaderNodeTexNoise", "ShaderNodeValToRGB", "ShaderNodeBump")); nz.inputs["Scale"].default_value = 24; nz.inputs["Detail"].default_value = 9; rp.color_ramp.elements[0].color = (*[v * .55 for v in c_], 1); rp.color_ramp.elements[1].color = (*[v * 1.5 for v in c_], 1); bp.inputs["Strength"].default_value = .5; bp.inputs["Distance"].default_value = .01; k = mt.node_tree.links.new; k(nz.outputs[0], rp.inputs[0]); k(rp.outputs[0], b_.inputs["Base Color"]); k(nz.outputs[0], bp.inputs["Height"]); k(bp.outputs[0], b_.inputs["Normal"])
    for j in range(230):
        a, b, size = r.uniform(-w / 2, w / 2), r.uniform(lo + .17, hi - .06), float(r.choice((.010, .020, .038, .075, .12), p=(.38, .30, .19, .09, .04))); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4 if size > .03 else 2, radius=1); k = bpy.context.object; v = np.array([p.co for p in k.data.vertices]); d = np.ones(len(v))
        for _ in range(14): u = r.normal(size=3); u /= np.linalg.norm(u); d = np.minimum(d, r.uniform(.70, .96) / np.maximum(v @ u, .05))
        k.data.vertices.foreach_set("co", (v * d[:, None] * size * r.uniform(.7, 1.15, 3)).reshape(-1)); k.data.shade_smooth(); k.data.materials.append(tones[int(r.integers(4))]); k.matrix_world = TO @ Matrix.Translation((a, b, .035 + size * .1)) @ Matrix.Rotation(r.uniform(0, 6.28), 4, "Z"); made.append(k)
    return made
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r, c = s.render, s.cycles; r.engine = "CYCLES"; prefs = bpy.context.preferences.addons["cycles"].preferences
try: prefs.compute_device_type = "OPTIX"; prefs.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in prefs.devices]; c.device = "GPU"; c.denoiser = "OPTIX"
except TypeError: pass
c.use_denoising = True; c.samples = 96; r.image_settings.file_format = "PNG"; s.view_settings.view_transform = "Khronos PBR Neutral"; s.view_settings.exposure = -.05; world = bpy.data.worlds.new("w"); s.world = world; world.use_nodes = True; world.node_tree.nodes["Background"].inputs[0].default_value = (.97, .94, .89, 1); world.node_tree.nodes["Background"].inputs[1].default_value = .8
sun = bpy.data.lights.new("s", "SUN"); sun.energy = 2.6; sun.angle = .07; sun.color = (1, .93, .82); lamp = bpy.data.objects.new("s", sun); s.collection.objects.link(lamp); lamp.rotation_euler = Vector((.5, 1.2, -.85)).to_track_quat("-Z", "Y").to_euler(); cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; eye = bpy.data.objects.new("c", cam); s.collection.objects.link(eye); s.camera = eye; TO = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def shoot(name, make, w, h, px, flat=False):
    M.FINE[name] = make; o = bpy.data.objects.new(name, M.mesh(name)); s.collection.objects.link(o); o.matrix_world = TO; cam.ortho_scale = max(w, h); r.resolution_x, r.resolution_y = round(px * w / max(w, h)), round(px * h / max(w, h))
    if flat: eye.location = (0, 0, 6); eye.rotation_euler = (0, 0, 0)
    else: eye.location = (0, -6, 0); eye.rotation_euler = (math.pi / 2, 0, 0)
    r.filepath = str(out / f"{name}.png"); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o); print("done", name)
only = sys.argv[sys.argv.index("--") + 3:]
if not only or "lid" in only: shoot("lid", lid, 3.2, 2.0, 1920)
if not only or "soil" in only: lamp.rotation_euler = Vector((.55, .55, -.62)).to_track_quat("-Z", "Y").to_euler(); earth = ground(); shoot("soil", soil, 4.6, 3.9, 2208); [bpy.data.objects.remove(o) for o in earth]
if only: sys.exit()
lamp.rotation_euler = Vector((.5, .6, -1.0)).to_track_quat("-Z", "Y").to_euler(); shoot("strip", strip, .47, 2.38, 1024, True)
# the long wall: eight by eight tiles seen from straight above, and three metres of the painted dado
import sets as S
lamp.rotation_euler = Vector((.3, .5, -1.0)).to_track_quat("-Z", "Y").to_euler(); f = S.plane("floor", -3, 3, -3, 3, S.tiles("kubus", folder, .75), .75); cam.ortho_scale = 6; r.resolution_x = r.resolution_y = 1536; eye.location = (0, 0, 6); eye.rotation_euler = (0, 0, 0); r.filepath = str(out / "floor.png"); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(f)
def dado():
    t = Q.Thing(); t.box(0, 0, -.05, 3.2, 1.35, .05, "hijau_", "f")
    for i in range(-5, 5): t.box(i / 3 + 1 / 6, .0, -.0, .3255, .30, .035, "polostua", "flrt")
    t.box(0, 1.20, 0, 3.2, .035, .05, "gading", "ftu"); t.box(0, 1.235, 0, 3.2, .06, .085, "jatitua", "ftu"); t.box(0, 1.295, 0, 3.2, .02, .06, "gading", "ftu"); t.box(0, .30, 0, 3.2, .025, .02, "gading", "ft"); return t
Q.TONES += ["hijau_", "polostua"]; Q.T.update({n: i for i, n in enumerate(Q.TONES)}); M.LOOK.update({"hijau_": ("4d7360", .8, "plaster"), "polostua": ("2b2826", .3, "paint")}); lamp.rotation_euler = Vector((.25, 1.2, -.95)).to_track_quat("-Z", "Y").to_euler()
M.FINE["dado"] = dado; o = bpy.data.objects.new("dado", M.mesh("dado")); s.collection.objects.link(o); o.matrix_world = TO; cam.ortho_scale = 3; r.film_transparent = True; r.resolution_x, r.resolution_y = 1152, 518; eye.location = (0, -6, .675); eye.rotation_euler = (math.pi / 2, 0, 0); r.filepath = str(out / "dado.png"); bpy.ops.render.render(write_still=True); print("done floor and dado")
