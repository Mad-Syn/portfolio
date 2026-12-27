"""Photographs of the finished actor in real clips, for the eye only.

    blender --background --python scripts/actor_views.py -- <out.png> <pack clip, frame share 0..1 or TPose> <camera: wide|face|three|side|back> [expression]
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import sdf_kit as k  # noqa: E402

out, clip, cam, *mood = sys.argv[sys.argv.index("--") + 1:]
TMP = os.path.join(HERE, ".tmp")
bpy.ops.wm.open_mainfile(filepath=os.path.join(TMP, "actor.blend"))
rig = bpy.data.objects["Rig"]
if clip != "TPose":
    name, at = clip.split(":")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(TMP, "vendor", "UAL2_Standard.glb"))
    for o in set(bpy.data.objects) - before:
        o.hide_render = True
    act = next(a for a in bpy.data.actions if a.name.startswith(name))
    rig.animation_data_create()
    rig.animation_data.action = act
    rig.animation_data.action_slot = act.slots[0]
    a, b = act.frame_range
    bpy.context.scene.frame_set(int(a + (b - a) * float(at)))
for m in mood:
    for ob in (bpy.data.objects["Features"], bpy.data.objects["Brows"], bpy.data.objects["Eyes"]):
        if m in ob.data.shape_keys.key_blocks:
            ob.data.shape_keys.key_blocks[m].value = 1
bpy.context.view_layer.update()
head = rig.matrix_world @ rig.pose.bones["Head"].head + Vector((0, 0, 0.13))
hips = rig.matrix_world @ rig.pose.bones["pelvis"].head
views = {"wide": (hips + Vector((1.2, -4.6, 0.35)), hips + Vector((0, 0, -0.03)), 62), "three": (hips + Vector((-1.15, -2.5, 0.75)), hips + Vector((0, 0, 0.36)), 60), "face": (head + Vector((0.04, -1.15, 0.02)), head, 90), "facel": (head + Vector((0.62, -0.95, 0.05)), head, 90), "side": (head + Vector((1.15, 0.02, 0.0)), head, 85), "back": (hips + Vector((0.9, 3.6, 0.6)), hips + Vector((0, 0, 0.2)), 60)}
k.studio(560, 24, "#ffffff")
loc, target, lens = views[cam]
k.shoot(out, tuple(loc), tuple(target), lens)
