"""Frames the photographs for the wall of the old living room, hangs them, and photographs each from the front with its shadow. Also one piece of floor and of the painted wall, to be laid side by side.
Run: blender --background --python scripts/nusantara/frames.py -- OUT TILES PHOTOS.json      PHOTOS: [{"id", "file", "w", "h", "kind"}] as develop.py wants them."""
import json, math, sys
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import models as M, things as Q
V = Q.V
out, folder, photos = sys.argv[sys.argv.index("--") + 1:]; out = Path(out); out.mkdir(parents=True, exist_ok=True); photos = json.loads(Path(photos).read_text())

def frame(style, w, h, tone):
    """0: teak with a carved crest. 1: dark, with a gold bead inside. 2: green and gold, with leaves at the corners. 3: slim bamboo."""
    t = Q.Thing(); b = (.20, .17, .19, .10)[style]; wood = ("jati", "jatitua", "hijautua", "bamboo")[style]
    if style == 3:
        for s in (-1, 1): t.grain = (0, 1, 2); t.tube([(-w / 2 - .24, s * (h / 2 + .05), .06), (w / 2 + .24, s * (h / 2 + .05), .06)], .058, wood, 16); t.grain = (1, 0, 2); t.tube([(s * (w / 2 + .05), -h / 2 - .22, .10), (s * (w / 2 + .05), h / 2 + .22, .10)], .058, wood, 16); [t.tube([(s * (w / 2 + .05) - .09, q * (h / 2 + .05) - .09, .13), (s * (w / 2 + .05) + .09, q * (h / 2 + .05) + .09, .17)], .022, "rotan", 8) for q in (-1, 1)]
    else:
        for k, (o, z, d) in enumerate(((b, 0, .07), (b * .66, .07, .035), (b * .24, .105, .02))):
            tone_ = (wood, "emas" if style else wood, "emas")[k] if k else wood; i = b * (.70 if k == 1 else .06 if k == 2 else 0) * (1 if k else 0)
            for s in (-1, 1): t.box(0, s * (h / 2 + (o + (0 if k == 0 else -b * .10)) / 2 + (0 if k != 1 else .05)) - (o if k == 0 else o * .5) / 2, z + d / 2, w + 2 * (b if k == 0 else o), o if k == 0 else o * .5, d, tone_, "flrtu"); t.box(s * (w / 2 + (o + (0 if k == 0 else -b * .10)) / 2 + (0 if k != 1 else .05)), -h / 2, z + d / 2, o if k == 0 else o * .5, h, d, tone_, "flrtu")
        if style == 0:
            c = [(-.62, 0), (.62, 0), (.50, .10), (.34, .12), (.24, .25), (0, .36), (-.24, .25), (-.34, .12), (-.50, .10)]; t.cut([c], (0, h / 2 + b * .8, .02), V(1, 0, 0), V(0, 1, 0), .08, wood); t.cut([[(a * .72, e * .70 + .03) for a, e in c]], (0, h / 2 + b * .8, .10), V(1, 0, 0), V(0, 1, 0), .02, "emas")
            for i in range(7): a = math.pi * (i + .5) / 7; f = lambda q, s: (q * math.cos(a) - s * math.sin(a), .05 + q * math.sin(a) + s * math.cos(a)); t.cut([[f(.03, 0), f(.09, -.028), f(.20, 0), f(.09, .028)]], (0, h / 2 + b * .8, .12), V(1, 0, 0), V(0, 1, 0), .015, "jatitua")
        if style == 1: [t.ball(x, s * (h / 2 + b * .20), .10, .017, "emas", 8) for s in (-1, 1) for x in np.arange(-w / 2, w / 2 + .01, .072)]; [t.ball(s * (w / 2 + b * .20), y, .10, .017, "emas", 8) for s in (-1, 1) for y in np.arange(-h / 2, h / 2 + .01, .072)]
        if style == 2:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for k in range(3): a = math.atan2(sy, sx) + (k - 1) * .75; x, y = sx * (w / 2 + b * .30), sy * (h / 2 + b * .30); L = .20 if k == 1 else .27; c, s = math.cos(a + math.pi * (k != 1)), math.sin(a + math.pi * (k != 1)); a2 = (0 if k == 0 else math.pi / 2); c, s = (c, s) if k == 1 else ((-sx, 0) if k == 0 else (0, -sy)); t.cut([[(x + c * u - s * v, y + s * u + c * v) for u, v in ((0, 0), (.08, -.045), (.18, -.035), (L, 0), (.18, .035), (.08, .045))]], (0, 0, .13), V(1, 0, 0), V(0, 1, 0), .02, "emas")
    t.box(0, -h / 2, .015, w, h, .02, "gading", "f"); t.part += 1; z = .032; m = .045 if style != 3 else 0; t.face([(-w / 2 + m, -h / 2 + m, z), (w / 2 - m, -h / 2 + m, z), (w / 2 - m, h / 2 - m, z), (-w / 2 + m, h / 2 - m, z)], tone); return t
Q.TONES += ["hijautua"]; Q.T["hijautua"] = len(Q.TONES) - 1; M.LOOK["hijautua"] = ("2f5443", .5, "paint")

bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r, c = s.render, s.cycles; r.engine = "CYCLES"; prefs = bpy.context.preferences.addons["cycles"].preferences
try: prefs.compute_device_type = "OPTIX"; prefs.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in prefs.devices]; c.device = "GPU"; c.denoiser = "OPTIX"
except TypeError: pass
c.use_denoising = True; c.samples = 64; r.film_transparent = True; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; s.view_settings.view_transform = "Khronos PBR Neutral"; s.view_settings.exposure = -.05; world = bpy.data.worlds.new("w"); s.world = world; world.use_nodes = True; world.node_tree.nodes["Background"].inputs[0].default_value = (.97, .95, .91, 1); world.node_tree.nodes["Background"].inputs[1].default_value = .95
sun = bpy.data.lights.new("s", "SUN"); sun.energy = 2.3; sun.angle = .09; sun.color = (1, .93, .82); lamp = bpy.data.objects.new("s", sun); s.collection.objects.link(lamp); TO = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
from mathutils import Vector
lamp.rotation_euler = Vector((.42, 1.35, -.95)).to_track_quat("-Z", "Y").to_euler(); cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; eye = bpy.data.objects.new("c", cam); s.collection.objects.link(eye); s.camera = eye
g = bpy.data.meshes.new("w"); g.from_pydata([(-6, 0, -6), (6, 0, -6), (6, 0, 6), (-6, 0, 6)], [], [(0, 1, 2, 3)]); wall = bpy.data.objects.new("w", g); s.collection.objects.link(wall); wall.is_shadow_catcher = True; book = {}
for i, p in enumerate(photos):
    tone = f"gambar:{p['id']}"; Q.TONES.append(tone); Q.T[tone] = len(Q.TONES) - 1; M.LOOK[tone] = (p["file"], .55, "gambar"); style = p["style"]; W_, H_ = p["wide"], p["wide"] * p["h"] / p["w"]; M.FINE[p["id"]] = lambda style=style, W_=W_, H_=H_, tone=tone: frame(style, W_, H_, tone); o = bpy.data.objects.new("f", M.mesh(p["id"])); s.collection.objects.link(o); o.matrix_world = TO; mx, up, dn = .62, .72, .66; bw, bh = W_ + 2 * mx, H_ + up + dn; cam.ortho_scale = max(bw, bh); eye.location = (0, -8, (up - dn) / 2); eye.rotation_euler = (math.pi / 2, 0, 0); k = 230; r.resolution_x, r.resolution_y = round(bw * k), round(bh * k); r.filepath = str(out / f"frame-{p['id']}.png"); bpy.ops.render.render(write_still=True); book[p["id"]] = [bw, bh, (up - dn) / 2]; bpy.data.objects.remove(o)
(out / "frames.json").write_text(json.dumps(book)); bpy.data.objects.remove(wall); print("frames", len(book))
