"""Where everything stands, set by set, and from where it is seen. Things: (name, place, turn, size). He stands on y = 0 unless a set says otherwise."""
import math
P2 = math.pi / 2
def cabinet():
    """The five smaller projects in their compartments; the lower right one stays free."""
    w, W, base, up = 2.35, 3 * 2.35 + .5, .46, 2.40; x = lambda i: -W / 2 + .06 + (i + .5) * (W - .12) / 3; Z = .05
    return [("surat", (x(0) - .28, base + up, Z - .25), (0, .10, 0), 1.18), ("bola", (x(1), base + up, Z), (0, 0, 0), 1.08), ("sangkar", (x(2), base + up, Z), (0, .4, 0), 1.16), ("layar", (x(0), base, Z), (0, .06, 0), 1.12), ("tabung", (x(1) - .05, base, Z - .15), (0, -.12, 0), 1.26)]
SETS = {
    # The house in the middle of the picture, the headline on the wall behind its roof.
    "awal": {
        "wide": {"from": (0, 1.55, 11.5), "at": (0, 3.35, 0), "mm": 34}, "tall": {"from": (0, 1.7, 13.5), "at": (0, 4.6, 0), "mm": 31},
        "floor": {"tile": "bintang", "plain": "polos-merah", "carpet": (-7.5, 7.5, -9.5, 6.5), "size": .75, "wall": -21, "near": 12},
        "parts": {"palms": [("palmA", (9.4, 0, -12.5), (0, 2.5, 0), 1.0)], "house": [("house", (0, 0, -13.4), (0, 0, 0), .92)], "flower": [("rafflesia", (4.15, 0, -1.6), (0, -.25, 0), .86)]},
    },
    # Seen from low down: the gate stands over him.
    "sandi": {
        "wide": {"from": (3.1, .50, .9), "at": (.62, 4.25, -7.6), "mm": 20.5}, "tall": {"from": (.6, .6, 4.6), "at": (-1.85, 7.0, -7), "mm": 21},
        "light": {"from": (.75, 1, .65), "fill": .66, "sun": 3.3},
        "floor": {"tile": "kubus", "plain": "polos-tua", "carpet": (-6.75, 5.25, -4.5, 9), "size": .75, "wall": -26, "near": 14, "wide": 44},
        "parts": {"gate": [("gapura", (-2.3, 0, -8.6), (0, .16, 0), 1.0)], "keepers": [("keeper", (-5.1, 0, -5.3), (0, .34, 0), 1.0), ("keeper", (.95, 0, -5.9), (0, .10, 0), (-1, 1, 1))], "lanterns": [("lanterns", (-2.3, 0, -8.2), (0, .16, 0), 1.0)]},
    },
    # From above: a city on a tray, he beside it.
    "kota": {
        "wide": {"from": (.05, 9.4, 6.3), "at": (.05, 0, -.25), "mm": 41}, "tall": {"from": (1.75, 14.2, 9.0), "at": (1.75, 0, -1.55), "mm": 34},
        "light": {"from": (-.6, 1, .35), "fill": .72, "sun": 3.1},
        "floor": {"tile": "kawung", "plain": "polos-hijau", "carpet": (-1.5, 5.25, -3.75, 3), "size": .75, "wall": -14, "near": 9, "plinth": False},
        "parts": {"tray": [("kota", (1.9, .0, -.4), (0, .35, 0), 1.0)]},
    },
    # The cabinet fills the picture; one compartment is free for him.
    "rak": {
        "wide": {"from": (-1.1, 2.9, 12.6), "at": (-.10, 2.95, 0), "mm": 36}, "tall": {"from": (1.6, 3.2, 23.5), "at": (1.6, 6.1, 0), "mm": 37},
        "light": {"from": (-.30, .72, 1.25), "fill": 1.0, "sun": 2.9},
        "floor": {"tile": "bintang", "plain": "polos-krem", "carpet": (-3.75, 6.75, .75, 6), "size": .75, "wall": -1.6, "near": 25, "skirt": "polos-merah"},
        "parts": {"rak": [("rak", (1.6, 0, 0), (0, 0, 0), 1.0)], "isi": [(n, (x + 1.6, y, z), r, s) for n, (x, y, z), r, s in cabinet()]},
    },
    # Very near: he walks on the weave.
    "mos2": {
        "wide": {"from": (-2.4, 2.35, 5.4), "at": (.55, 1.12, -2.2), "mm": 30}, "tall": {"from": (-1.2, 4.2, 8.2), "at": (.2, 2.35, -1.5), "mm": 30},
        "light": {"from": (.9, 1, -.35), "fill": .55, "sun": 3.6},
        "floor": {"tile": "sulur", "plain": "polos-biru", "carpet": (-12, 12, -18, 9), "size": .75, "wall": -26, "near": 9.6, "wide": 90},
        "parts": {"weave": [("anyaman", (0, 0, 0), (0, 0, 0), 1.0)], "atoms": [("atoms", (0, 0, 0), (0, 0, 0), 1.0)]},
    },
    # The instrument lies across the picture.
    "brin": {
        "wide": {"from": (1.4, 3.1, 7.6), "at": (-.35, 1.42, -.5), "mm": 34}, "tall": {"from": (-6.3, 4.9, 5.0), "at": (-.35, 1.45, -.15), "mm": 32},
        "light": {"from": (-.45, 1, 1.0), "fill": .80, "sun": 3.0},
        "floor": {"tile": "kubus", "plain": "polos-abu", "carpet": (-6, 6, -3, 3), "size": .75, "wall": -9, "near": 9, "plinth": False},
        "parts": {"siter": [("siter", (0, 0, 0), (0, .42, 0), 1.0)]},
    },
    # The open box in the middle.
    "pimnas": {
        "wide": {"from": (0, 2.6, 9.4), "at": (0, 2.1, 0), "mm": 38}, "tall": {"from": (0, 3.6, 11.4), "at": (0, 2.75, 0), "mm": 36},
        "light": {"from": (.55, 1, .85), "fill": .74, "sun": 2.9},
        "floor": {"tile": "bintang", "plain": "polos-merah", "carpet": (-4.5, 4.5, -3, 3.75), "size": .75, "wall": -8, "near": 9, "skirt": "polos-hijau"},
        "parts": {"kotak": [("kotak", (0, 0, -.4), (0, 0, 0), 1.0), ("text:37|.62|.07|perak", (0, .868 + .891 * .135, .150 + .454 * .135), (-1.099, 0, 0), 1.0)]},
    },
    # Over the long pool to the rectorate.
    "rektorat": {
        "wide": {"from": (0, 2.7, 18.4), "at": (0, 2.95, 0), "mm": 28}, "tall": {"from": (0, 3.2, 25.5), "at": (0, 5.3, 0), "mm": 26},
        "light": {"from": (.62, 1, .7), "fill": .85, "sun": 3.0},
        "floor": {"tile": "sulur", "plain": "polos-krem", "carpet": (-9.75, 9.75, -3, 17.25), "size": .75, "wall": -13, "near": 30, "skirt": "polos-biru"},
        "parts": {"rektorat": [("rektorat", (0, 0, -5.5), (0, 0, 0), 1.0), ("text:REKTORAT|.40|.05|besi", (0, 2.34, -1.60), (0, 0, 0), 1.0)], "taman": [(f"kamboja{'AB'[i % 2]}", (s * x, 0, z), (0, i * 1.7 + s, 0), q) for i, (x, z, q) in enumerate(((6.9, 1.2, 1.15), (7.6, 5.6, 1.25), (7.1, 9.6, 1.2))) for s in (-1, 1)], "kolam": [("kolam", (0, 0, -2.4), (0, 0, 0), 1.0), ("air", (0, 0, -2.4), (0, 0, 0), 1.0)]},
    },
    # Home again, from the other side: he sits on the steps.
    "temu": {
        "wide": {"from": (-7.4, 1.75, 4.5), "at": (-5.4, 2.6, -5.3), "mm": 28}, "tall": {"from": (-5.2, 1.8, 10.5), "at": (-1.0, 6.8, -9), "mm": 28},
        "light": {"from": (-.75, 1, .75), "fill": .72, "sun": 3.0, "colour": [1, .88, .72]},
        "floor": {"tile": "bintang", "plain": "polos-merah", "carpet": (-7.5, 7.5, -9.5, 6.5), "size": .75, "wall": -21, "near": 12, "wide": 44},
        "parts": {"palms": [("palmA", (9.4, 0, -12.5), (0, 2.5, 0), 1.0)], "house": [("house", (0, 0, -13.4), (0, 0, 0), .92)]},
    },
}
# On the way to the gate, where the keepers go by.
SETS["dekat"] = {**SETS["sandi"], "wide": {"from": (.30, 1.03, -1.615), "at": (-1.24, 3.285, -8.46), "mm": 17}}
# The gate once more, from in front of its open door: the camera changes to this picture on its way in, or the far side of the door would tear.
SETS["masuk"] = {**SETS["sandi"], **{k: {"from": (-1.599, 1.55, -4.256), "at": (-2.459, 2.35, -9.587), "mm": 16} for k in ("wide", "tall")}}
