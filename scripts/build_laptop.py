"""public/models/laptop-portal.glb: the laptop the camera flies through, on a monolith of dark basalt with a gold inlay.

    blender --background --python scripts/build_laptop.py
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import laptop_kit  # noqa: E402
import numpy as np  # noqa: E402
import sdf_kit as k  # noqa: E402
from plinth_kit import loft, materials, tier  # noqa: E402

OUT = os.path.join(HERE, "..", "public", "models", "laptop-portal.glb")
W = 1.6
k.clear_scene()
root, base, pivot, lid, screen = laptop_kit.build(W, ("LaptopPortal", "Base", "LidPivot", "Lid", "ScreenPlane"), detail=True)

# ── plinth: three octagonal tiers, cut to the millimetre ─────────────────────
TOP = -W * 0.0205


def under_laptop(x, y):
    """Baked shade on the top face: dark where the machine rests, clear a hand's width away."""
    dx, dy = max(abs(x) - W / 2, 0), max(abs(y) - W * 0.352, 0)
    return 0.30 + 0.70 * float(k.smoothstep(0.0, 0.20, np.array(math.hypot(dx, dy))))


stone, gold, dark = materials()
A, B, C = 1.10, 0.82, 0.30
parts = [
    tier("t1", A, B, C, TOP, 0.090, 0.022, stone, face=under_laptop),
    # The inlay sits a few millimetres inside the stone, between the lip and the body of the upper slab.
    loft("inlay", A, B, C, [(0.010, TOP - 0.112, 0, 0.92), (0.010, TOP - 0.088, 0, 1.0)], gold),
    tier("t1b", A, B, C, TOP - 0.110, 0.150, 0.006, stone),
    loft("gap1", A, B, C, [(0.060, TOP - 0.300, 0, 0.7), (0.060, TOP - 0.255, 0, 0.5)], dark),
    tier("t2", A + 0.14, B + 0.14, C + 0.05, TOP - 0.290, 0.150, 0.026, stone, shade=0.94),
    loft("gap2", A + 0.14, B + 0.14, C + 0.05, [(0.060, TOP - 0.480, 0, 0.7), (0.060, TOP - 0.435, 0, 0.5)], dark),
    tier("t3", A + 0.30, B + 0.30, C + 0.11, TOP - 0.470, 0.220, 0.034, stone, shade=0.88),
]
plinth = laptop_kit.join("Plinth", parts)
plinth.parent = root
before, after = k.export_glb(OUT, [root, base, pivot, lid, screen, plinth])
print("LAPTOP", before, "->", after, "bytes,", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (base, lid, screen, plinth)), "tris")

# Preview only: the page adds the same grain from the engine's noise texture.
nt = stone.node_tree
noise, bump = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump")
noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 90, 6
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.16, 0.01
nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["Object"], noise.inputs["Vector"])
nt.links.new(noise.outputs[0], bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"], next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED").inputs["Normal"])
k.studio(960, 32)
floor = laptop_kit.plane("floor", 12, 12, TOP - 0.690, k.material("Floor", "#e9e6df", 0.9, vertex_color=False))
pivot.rotation_euler.x = -math.radians(112)
# One look per process, side by side: the open machine, the V on the lid with the hinge and the exhaust, the keys, and an edge of the plinth.
SHOTS = {
    "laptop-open": ((-2.6, -4.6, 2.1), (0, 0, 0.04), 56), "laptop-lid": ((2.3, 4.5, 1.7), (0, 0.10, 0.18), 62),
    "laptop-keys": ((-0.9, -1.9, 1.35), (0, -0.05, 0.0), 58), "laptop-edge": ((-1.9, -2.1, 0.42), (-0.86, -0.72, -0.24), 80),
}
for name, shot in SHOTS.items():
    k.shoot(os.path.join(HERE, ".tmp", f"{name}.png"), *shot)
