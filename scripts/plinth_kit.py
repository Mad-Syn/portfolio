"""The stepped octagonal plinth of dark basalt with a recessed gold inlay. The figure and the laptop both stand on it."""
import math

import numpy as np

import laptop_kit
import sdf_kit as k

GRAIN = 3.6  # tiles of stone grain per unit


def materials(basalt="#1c2022"):
    return k.material("PlinthBasalt", basalt, 0.72, 0.0), k.material("PlinthGold", "#d4b475", 0.28, 0.85), k.material("PlinthShadow", "#0a0c0d", 0.9, 0.0)


def outline(a, b, cut, seg=3, r=0.010):
    """Octagon with half sizes a, b and 45 degree corners. Every arris is eased by a tiny arc, so it catches a line of light."""
    corners = [(a, -b + cut), (a, b - cut), (a - cut, b), (-a + cut, b), (-a, b - cut), (-a, -b + cut), (-a + cut, -b), (a - cut, -b)]
    pts, nrm = [], []
    for i, c in enumerate(corners):
        p, q = np.array(corners[i - 1]), np.array(corners[(i + 1) % 8])
        c = np.array(c)
        u, v = (c - p) / np.linalg.norm(c - p), (q - c) / np.linalg.norm(q - c)
        n0, n1 = np.array([u[1], -u[0]]), np.array([v[1], -v[0]])
        mid = c - (n0 + n1) / np.linalg.norm(n0 + n1) * r / math.cos(math.radians(22.5))
        for j in range(seg + 1):
            t = math.radians(45 * j / seg)
            n = n0 * math.sin(math.radians(45) - t) / math.sin(math.radians(45)) + n1 * math.sin(t) / math.sin(math.radians(45))
            pts.append(mid + n * r)
            nrm.append(n)
    return np.array(pts), np.array(nrm)


def loft(name, a, b, cut, profile, mat, cap=False, at=(0, 0)):
    """Sweeps (inset, z, slope, tone) round the octagon. slope is the normal's angle above the horizon, so edges stay crisp."""
    verts, normals, uvs, tones, faces = [], [], [], [], []
    rows = len(profile)
    n = 0
    for s, z, slope, tone in profile:
        pts, nrm = outline(a - s, b - s, cut - s * (2 - math.sqrt(2)))
        pts = pts + np.array(at)
        n = len(pts)
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        cs, sn = math.cos(math.radians(slope)), math.sin(math.radians(slope))
        for (x, y), (nx, ny), u in zip(pts, nrm, run):
            verts.append((x, y, z))
            normals.append((nx * cs, ny * cs, sn))
            # Along a slope the grain has to run on: an upper arris goes in as it goes up, a foot goes out.
            uvs.append((x * GRAIN, y * GRAIN) if slope > 80 else (u * GRAIN, (z + math.copysign(s, slope)) * GRAIN))
            tones.append(tone(x, y) if callable(tone) else tone)
    for i in range(rows - 1):
        if profile[i][:2] == profile[i + 1][:2]:
            continue  # a hard edge: same ring twice with two normals
        for j in range(n):
            j2 = (j + 1) % n
            faces.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
    if cap:
        faces.append(tuple((rows - 1) * n + j for j in range(n)))
    return finish(name, verts, faces, normals, uvs, tones, mat)


def finish(name, verts, faces, normals, uvs, tones, mat):
    ob = laptop_kit.mesh_object(name, verts, faces, normals, mat)
    ob.data.color_attributes.remove(ob.data.color_attributes["Color"])
    k.paint(ob.data, np.repeat(np.array(tones, dtype=float)[:, None], 3, 1))
    layer = ob.data.uv_layers.new(name="UVMap")
    for loop in ob.data.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    return ob


def table(name, a, b, cut, z, mat, shade, cells=(36, 36), at=(0, 0)):
    """The top face as a grid, so contact shadows can be baked into it. `shade` maps (N,3) points to 0..1."""
    nx, ny = cells
    gx, gy = np.meshgrid(np.linspace(-a, a, nx + 1), np.linspace(-b, b, ny + 1), indexing="ij")
    x, y = gx.ravel().copy(), gy.ravel().copy()
    # Whatever falls outside a cut corner slides back onto it along the diagonal.
    over = np.maximum((np.abs(x) - a) + (np.abs(y) - b) + cut, 0) / 2
    x, y = x - np.sign(x) * over, y - np.sign(y) * over
    faces = []
    for i in range(nx):
        for j in range(ny):
            q = [i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1]
            px, py = x[q], y[q]
            if abs(np.dot(px, np.roll(py, -1)) - np.dot(py, np.roll(px, -1))) > 1e-7:
                faces.append(tuple(q))
    x, y = x + at[0], y + at[1]
    p = np.stack([x, y, np.full(len(x), z)], 1)
    return finish(name, p.tolist(), faces, [(0, 0, 1)] * len(p), np.stack([x * GRAIN, y * GRAIN], 1).tolist(), shade(p.astype(np.float32)), mat)


def tier(name, a, b, cut, top, height, chamfer, mat, face=None, shade=1.0, at=(0, 0), cap=None):
    """One slab: chamfered upper arris, straight side that darkens towards the shadow gap, eased foot."""
    low = top - height
    p = [(0.014, low, -90, 0.30), (0.014, low, -45, 0.30), (0.0, low + 0.014, -45, 0.38), (0.0, low + 0.014, 0, 0.38), (0.0, low + height * 0.45, 0, 0.86), (0.0, top - chamfer, 0, 1.0),
         (0.0, top - chamfer, 45, 1.12), (chamfer, top, 45, 1.12), (chamfer, top, 90, face or 1.0)]
    if face:
        p += [(chamfer + s, top, 90, face) for s in (0.05, 0.10, 0.15, 0.20, 0.26, 0.34, 0.46, 0.60)]
    elif cap is None:
        p.append((0.30, top, 90, 0.35))
    p = [(s, z, sl, (lambda x, y, t=t: t(x, y) * shade) if callable(t) else t * shade) for s, z, sl, t in p]
    return loft(name, a, b, cut, p, mat, cap=bool(face), at=at)
