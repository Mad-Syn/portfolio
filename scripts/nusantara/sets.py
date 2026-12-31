"""Stands every set of the film up and photographs it, once for wide windows and once for tall ones.

Each part is a picture of its own, without what stands in front of it, but lit, shaded and reflected as if all were there. The floor is one more part: it carries
the shadows and the reflections. With every picture comes how far away each point of it is, so the page can move its camera a little and things shift as they would.
Metres, three.js axes: y up, z towards the camera. The ground is y = 0.
Run: blender --background --python scripts/nusantara/sets.py -- OUT TILES [--draft] [--only part,part] [--shot wide|tall] set [set ...]    then: develop.py
"""
import json, math, sys, time
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import models as M
from scenes import SETS
TO = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
turn = lambda p: Vector((p[0], -p[2], p[1]))
FRAME = {"wide": (1440, 900, 1.18, 1.16), "tall": (390, 780, 1.30, 1.14)}

def tiles(name, folder, size, gloss=.24):
    """Cement tiles: the drawing, a joint round each, no two quite the same colour, polished by feet."""
    key = f"tiles-{name}-{size}"; old = bpy.data.materials.get(key)
    if old: return old
    m = bpy.data.materials.new(key); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    def node(k, **v):
        x = n.new(k)
        for a, w in v.items():
            if a in x.inputs: x.inputs[a].default_value = w
            else: setattr(x, a, w)
        return x
    def math_(op, a, c=None): x = node("ShaderNodeMath", operation=op); l.new(a, x.inputs[0]); (l.new(c, x.inputs[1]) if hasattr(c, "links") else setattr(x.inputs[1], "default_value", c)) if c is not None else None; return x.outputs[0]
    uv = node("ShaderNodeUVMap"); im = node("ShaderNodeTexImage", image=bpy.data.images.load(str(Path(folder) / f"{name}.png"), check_existing=True)); l.new(uv.outputs[0], im.inputs[0]); s = node("ShaderNodeSeparateXYZ"); l.new(uv.outputs[0], s.inputs[0]); fl = [math_("FLOOR", s.outputs[i]) for i in (0, 1)]; fr = [math_("FRACT", s.outputs[i]) for i in (0, 1)]; cell = node("ShaderNodeCombineXYZ"); [l.new(fl[i], cell.inputs[i]) for i in (0, 1)]; wn = node("ShaderNodeTexWhiteNoise", noise_dimensions="2D"); l.new(cell.outputs[0], wn.inputs["Vector"])
    noise = node("ShaderNodeTexNoise", Scale=2.6, Detail=9.0, Roughness=.65); l.new(uv.outputs[0], noise.inputs["Vector"]); val = node("ShaderNodeMapRange"); l.new(math_("ADD", math_("MULTIPLY", wn.outputs["Value"], .45), math_("MULTIPLY", noise.outputs["Fac"], .55)), val.inputs[0]); [setattr(val.inputs[i], "default_value", v) for i, v in zip((1, 2, 3, 4), (.2, .8, .82, 1.13))]
    hsv = node("ShaderNodeHueSaturation"); l.new(im.outputs[0], hsv.inputs["Color"]); l.new(val.outputs[0], hsv.inputs["Value"]); edge = math_("MINIMUM", math_("MINIMUM", fr[0], math_("SUBTRACT", fr[0], 1.0)), 9.0)
    near = math_("MINIMUM", math_("MINIMUM", fr[0], math_("SUBTRACT", math_("MULTIPLY", fr[0], 1.0), 0)), 9.0); inv = [node("ShaderNodeMath", operation="SUBTRACT") for _ in range(2)]
    for i in (0, 1): inv[i].inputs[0].default_value = 1.0; l.new(fr[i], inv[i].inputs[1])
    d = math_("MINIMUM", math_("MINIMUM", fr[0], inv[0].outputs[0]), math_("MINIMUM", fr[1], inv[1].outputs[0])); joint = node("ShaderNodeMapRange"); l.new(d, joint.inputs[0]); [setattr(joint.inputs[i], "default_value", v) for i, v in zip((1, 2, 3, 4), (.006, .014, 1, 0))]
    mix = node("ShaderNodeMix", data_type="RGBA"); l.new(joint.outputs[0], mix.inputs[0]); l.new(hsv.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = M.lin("6f665a"); l.new(mix.outputs[2], b.inputs["Base Color"])
    ro = node("ShaderNodeMapRange"); l.new(noise.outputs["Fac"], ro.inputs[0]); [setattr(ro.inputs[i], "default_value", v) for i, v in zip((1, 2, 3, 4), (.3, .75, gloss * .75, gloss * 1.7))]; l.new(ro.outputs[0], b.inputs["Roughness"]); b.inputs["Specular IOR Level"].default_value = .42; bump = node("ShaderNodeBump", Strength=.6, Distance=.010 * size); bump.invert = True; l.new(joint.outputs[0], bump.inputs["Height"]); l.new(bump.outputs[0], b.inputs["Normal"]); return m

def plane(name, x0, x1, z0, z1, mat, size, y=0.0, turned=False):
    m = bpy.data.meshes.new(name); m.from_pydata([(x0, -z0, y), (x1, -z0, y), (x1, -z1, y), (x0, -z1, y)], [], [(0, 1, 2, 3)]); u = m.uv_layers.new(); f = (lambda x, z: (z / size, x / size)) if turned else (lambda x, z: (x / size, -z / size))
    for i, (x, z) in enumerate(((x0, z0), (x1, z0), (x1, z1), (x0, z1))): u.data[i].uv = f(x, z)
    m.materials.append(mat); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def floor(spec, folder):
    """`plain` tiles everywhere, a carpet of patterned ones in the middle with a border of tumpal round it, and a black plinth where the floor meets the wall."""
    T = spec.get("size", .5); far, near, wide = spec.get("wall", -24), spec.get("near", 9), spec.get("wide", 34); x0, x1, z0, z1 = [round(v / T) * T for v in spec["carpet"]]; o = [plane("plain", -wide, wide, near, far, tiles(spec["plain"], folder, T), T, -.004), plane("carpet", x0, x1, z1, z0, tiles(spec["tile"], folder, T), T)]
    e = tiles("tepi", folder, T)
    for (a, b, c, d, side) in ((x0 - T, x1 + T, z1 + T, z1, 0), (x0 - T, x1 + T, z0, z0 - T, 2), (x0 - T, x0, z1, z0, 3), (x1, x1 + T, z1, z0, 1)):
        q = plane("hem", a, b, c, d, e, T, .001); u = q.data.uv_layers[0]; w, h = (b - a) / T, (c - d) / T; uv = {0: ((0, 0), (w, 0), (w, 1), (0, 1)), 2: ((w, 1), (0, 1), (0, 0), (w, 0)), 1: ((0, 0), (0, 1), (h, 1), (h, 0)), 3: ((h, 1), (h, 0), (0, 0), (0, 1))}[side]
        for i in range(4): u.data[i].uv = uv[i]
        o.append(q)
    if spec.get("plinth", True):
        k = bpy.data.meshes.new("plinth"); h, t = .42, .10; z = far; k.from_pydata([(-wide, -z - t, 0), (wide, -z - t, 0), (wide, -z - t, h), (-wide, -z - t, h), (-wide, -z, h + .03), (wide, -z, h + .03)], [], [(0, 1, 2, 3), (3, 2, 5, 4)]); u = k.uv_layers.new(); L = 2 * wide / h
        for i, v in enumerate(((0, 0), (L, 0), (L, .98), (0, .98), (0, .98), (L, .98), (L, .99), (0, .99))): u.data[i].uv = v
        k.materials.append(tiles(spec.get("skirt", "polos-tua"), folder, .42)); q = bpy.data.objects.new("plinth", k); bpy.context.scene.collection.objects.link(q); o.append(q)
    return o

def main():
    args = sys.argv[sys.argv.index("--") + 1:]; take = lambda f: args.pop(args.index(f) + 1) if f in args else None; only, one = take("--only"), take("--shot"); draft = "--draft" in args; args = [a for a in args if not a.startswith("--")]; out, folder, *names = args; out = Path(out); out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r, c = s.render, s.cycles; r.engine = "CYCLES"; prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try: prefs.compute_device_type = kind; prefs.get_devices(); [setattr(d, "use", d.type == kind) for d in prefs.devices]; c.device = "GPU"; break
        except TypeError: continue
    c.use_denoising = True; c.denoiser = "OPTIX" if c.device == "GPU" else "OPENIMAGEDENOISE"; c.denoising_use_gpu = True; r.use_persistent_data = True; c.max_bounces = 6; c.caustics_reflective = c.caustics_refractive = False; r.film_transparent = True; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; r.use_border = r.use_crop_to_border = True; s.view_settings.view_transform = "Khronos PBR Neutral"
    world = bpy.data.worlds.new("w"); s.world = world; world.use_nodes = True; bg = world.node_tree.nodes["Background"]; sun = bpy.data.lights.new("s", "SUN"); lamp = bpy.data.objects.new("s", sun); s.collection.objects.link(lamp); cam = bpy.data.cameras.new("c"); cam.sensor_fit = "VERTICAL"; cam.clip_end = 400; eye = bpy.data.objects.new("c", cam); s.collection.objects.link(eye); s.camera = eye
    far_ = bpy.data.materials.new("far"); far_.use_nodes = True; n, l = far_.node_tree.nodes, far_.node_tree.links; n.clear(); d = n.new("ShaderNodeCameraData"); k = n.new("ShaderNodeMath"); k.operation = "DIVIDE"; k.inputs[1].default_value = 65.535; e = n.new("ShaderNodeEmission"); q = n.new("ShaderNodeOutputMaterial"); l.new(d.outputs["View Distance"], k.inputs[0]); l.new(k.outputs[0], e.inputs[0]); l.new(e.outputs[0], q.inputs[0])
    for name in names:
        t0 = time.time(); spec = SETS[name]; light = spec.get("light", {}); sun.energy = light.get("sun", 2.9); sun.angle = math.radians(light.get("soft", 3.2)); sun.color = light.get("colour", (1, .93, .82)); lamp.rotation_euler = (-turn(light.get("from", (.52, 1, .72)))).to_track_quat("-Z", "Y").to_euler(); bg.inputs[0].default_value = (*light.get("sky", (.95, .93, .89)), 1); bg.inputs[1].default_value = light.get("fill", .78); s.view_settings.exposure = light.get("exposure", -.12)
        parts = {}; 
        for part, stuff in spec["parts"].items():
            parts[part] = []
            for thing, at, rot, size in stuff:
                o = bpy.data.objects.new(thing, M.mesh(thing)); s.collection.objects.link(o); parts[part].append(o); o.matrix_world = TO @ Matrix.Translation(at) @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[2], 4, "Z") @ (Matrix.Diagonal((*size, 1)) if isinstance(size, tuple) else Matrix.Scale(size, 4))
        ground = floor(spec["floor"], folder); wall = bpy.data.meshes.new("wall"); z = spec["floor"].get("wall", -24); wall.from_pydata([(-60, -z, 0), (60, -z, 0), (60, -z, 40), (-60, -z, 40)], [], [(0, 1, 2, 3)]); wm = bpy.data.materials.new("wall"); wm.use_nodes = True; wm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = M.lin(spec.get("wall", "f0e4cc")); wm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1; wall.materials.append(wm); back = bpy.data.objects.new("wall", wall); s.collection.objects.link(back); back.visible_camera = False; bpy.context.view_layer.update(); print(f"{name}: stood up in {time.time() - t0:.1f} s")
        parts["floor"] = ground; every = [o for p in parts.values() for o in p]
        for shot in ("wide", "tall"):
            if (one and shot != one) or shot not in spec: continue
            w, h, fx, fy = FRAME[shot]; view = spec[shot]; cam.sensor_height = 24 * fy; cam.lens = view["mm"]; eye.location = turn(view["from"]); eye.rotation_euler = (turn(view["at"]) - turn(view["from"])).to_track_quat("-Z", "Y").to_euler(); bpy.context.view_layer.update(); inv = eye.matrix_world.inverted(); k_ = 12 * fy / view["mm"]; ratio = w * fx / (h * fy); book = {"from": view["from"], "at": view["at"], "mm": view["mm"], "size": [w, h], "parts": {}}
            for part, objs in parts.items():
                if only and part not in only.split(","): continue
                lo, hi = np.full(2, 9.0), np.full(2, -9.0)
                if part == "floor": lo, hi = np.array((0.0, 0.0)), np.array((1.0, spec.get("horizon", {}).get(shot, 1.0)))
                else:
                    for o in objs:
                        co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", co); q = np.c_[co.reshape(-1, 3), np.ones(len(co) // 3)] @ np.array(inv @ o.matrix_world).T; q = q[q[:, 2] < -.05]; p = np.stack([q[:, 0] / (-q[:, 2] * k_ * ratio), q[:, 1] / (-q[:, 2] * k_)], 1) * .5 + .5; lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
                lo, hi = np.maximum(lo - .006, 0), np.minimum(hi + .006, 1)
                if (hi - lo).min() < .004: print("not in the picture:", name, shot, part); continue
                for o in every: o.visible_camera = o in objs
                scale = (2.0 if shot == "wide" else 3.0) * (.80 if part == "floor" else 1) * (.5 if draft else 1); r.resolution_x, r.resolution_y = round(w * fx * scale), round(h * fy * scale); r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = lo[0], lo[1], hi[0], hi[1]; c.samples = 32 if draft else 96; c.use_denoising = True; c.filter_width = 1.5; r.image_settings.color_depth = "8"; r.filepath = str(out / f"{name}-{shot}-{part}.png"); t1 = time.time(); bpy.ops.render.render(write_still=True)
                if part != "floor":
                    vt = s.view_settings.view_transform, s.view_settings.exposure; s.view_settings.view_transform = "Raw"; s.view_settings.exposure = 0; bpy.context.view_layer.material_override = far_; c.samples = 1; c.use_denoising = False; c.filter_width = .01; r.resolution_x, r.resolution_y = round(w * fx * .5), round(h * fy * .5); r.image_settings.color_depth = "16"; r.filepath = str(out / f"{name}-{shot}-{part}-far.png"); bpy.ops.render.render(write_still=True); bpy.context.view_layer.material_override = None; s.view_settings.view_transform, s.view_settings.exposure = vt
                book["parts"][part] = [float((lo[0] - .5) * fx + .5), float((.5 - hi[1]) * fy + .5), float((hi[0] - .5) * fx + .5), float((.5 - lo[1]) * fy + .5)]; print(f"  {shot} {part}: {time.time() - t1:.1f} s")
            path = out / f"{name}-{shot}.json"; old = json.loads(path.read_text())["parts"] if only and path.exists() else {}; book["parts"] = {**old, **book["parts"]}; path.write_text(json.dumps(book))
        for o in every + [back]: bpy.data.objects.remove(o)
if __name__ == "__main__": main()
