"""Draws the gunungan of the opening: painted leather, cut through between its figures. One half is drawn and mirrored, as they are cut.
Writes public/media/nusantara/film/kayon.webp. Run: python scripts/nusantara/gunungan.py"""
import math, sys
from pathlib import Path
import cairo, numpy as np

W, H, S = 1000, 1800, 1.0
ROOT = Path(__file__).resolve().parents[2]
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
g = cairo.Context(surf)
g.set_line_cap(cairo.LINE_CAP_ROUND); g.set_line_join(cairo.LINE_JOIN_ROUND)
INK, CUT = cairo.OPERATOR_OVER, cairo.OPERATOR_CLEAR
PAINT = {"emas": "d9a13b", "emastua": "a8721f", "merah": "b3282b", "hijau": "2f7a55", "biru": "24528c", "cokelat": "5b2f1c", "krem": "f1e2bf", "hitam": "2a1a16", "jingga": "d2612a"}
def ink(name): h = PAINT[name]; g.set_source_rgb(*(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))

def outline(inset=0.0):
    """Right half of the silhouette, from the tip to the middle of the base."""
    k = inset
    g.move_to(0, 10 + k * 2.3)
    g.curve_to(22 - k * .3, 116 + k * 1.3, 66 - k * .6, 240 + k, 114 - k * .85, 356 + k * .45)
    g.curve_to(196 - k * .95, 560 + k * .35, 312 - k * .95, 820 + k * .2, 396 - k, 1004)
    g.curve_to(442 - k, 1104, 484 - k, 1176, 484 - k, 1258)
    g.curve_to(484 - k, 1352, 404 - k, 1392, 396 - k, 1478)
    g.line_to(396 - k, 1712 - k * .4)
    g.curve_to(396 - k, 1752 - k, 376 - k, 1766 - k, 346 - k, 1766 - k)
    g.line_to(0, 1766 - k)

def fill(): g.set_operator(INK); g.fill()
def cut(): g.set_operator(CUT); g.fill(); g.set_operator(INK)
def stroke(w, op=INK): g.set_operator(op); g.set_line_width(w); g.stroke(); g.set_operator(INK)
def dot(x, y, r, op=INK): g.new_path(); g.arc(x, y, r, 0, 2 * math.pi); g.set_operator(op); g.fill(); g.set_operator(INK)

def ribbon(pts, w0, w1, op=INK, belly=1.0):
    """A stroke that swells and tapers along a list of points."""
    p = np.array(pts, float); d = np.gradient(p, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    t = np.linspace(0, 1, len(p)); w = (w0 + (w1 - w0) * t) * (1 + (belly - 1) * np.sin(math.pi * t)); a, b = p + n * w[:, None] / 2, p - n * w[:, None] / 2
    g.new_path(); g.move_to(*a[0]); [g.line_to(*q) for q in a[1:]]; [g.line_to(*q) for q in b[::-1]]; g.close_path(); g.set_operator(op); g.fill(); g.set_operator(INK)

def bez(p0, p1, p2, p3, n=40):
    t = np.linspace(0, 1, n)[:, None]; p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3

def ukel(cx, cy, r, start, turns=1.55, way=1, w=20, leaves=5, stem=None):
    """The curl of Javanese carving: a spiral that runs in, a bud in its eye, and leaves that break away on the outside."""
    n = 90; t = np.linspace(0, 1, n); a = start + way * t * turns * 2 * math.pi; rr = r * (1 - 0.80 * t ** 0.86)
    p = np.stack([cx + rr * np.cos(a), cy + rr * np.sin(a)], 1)
    if stem is not None:
        tan = (p[1] - p[0]) / np.linalg.norm(p[1] - p[0]); L = np.linalg.norm(p[0] - np.array(stem[0])); s = bez(stem[0], np.array(stem[0]) + np.array(stem[1]) * L * .45, p[0] - tan * L * .45, p[0], 44)
        ribbon(np.vstack([s, p[1:]]), w * .62, w * .5, belly=1.5)
    else: ribbon(p, w * .8, w * .5, belly=1.35)
    dot(*p[-1], w * .62)
    for i in range(leaves):
        k = int(n * (0.03 + 0.40 * i / max(1, leaves - 1))); b = p[k]; out = (b - (cx, cy)) / np.linalg.norm(b - (cx, cy)); tan = p[k + 1] - p[k]; tan /= np.linalg.norm(tan)
        L = r * (0.60 - 0.055 * i); q1 = b + out * L * .30 + tan * L * .06; q2 = b + out * L * .56 + tan * L * .50; tip = b + out * L * .34 + tan * L * .98
        ribbon(bez(b, q1, q2, tip, 24), w * .55, w * .10, belly=2.1)

def leaf(x, y, ang, L, w, vein=True):
    c, s = math.cos(ang), math.sin(ang); f = lambda u, v: (x + c * u - s * v, y + s * u + c * v)
    g.new_path(); g.move_to(*f(0, 0)); g.curve_to(*f(L * .25, -w), *f(L * .7, -w * .8), *f(L, 0)); g.curve_to(*f(L * .7, w * .8), *f(L * .25, w), *f(0, 0)); fill()
    if vein: g.move_to(*f(L * .22, 0)); g.line_to(*f(L * .74, 0)); stroke(max(7, w * .26), CUT)

def half():
    g.rectangle(0, 0, 600, H); g.clip()
    # border: a heavy line, and a row of beads inside it
    ink("emas")
    outline(12); g.line_to(0, 1764); stroke(20)
    outline(44); path = g.copy_path_flat(); g.new_path()
    pts = np.array([q for k, q in path if k != cairo.PATH_CLOSE_PATH]); seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    ink("merah")
    for s in np.arange(120, seg[-1] - 250, 26.0): x, y = np.interp(s, seg, pts[:, 0]), np.interp(s, seg, pts[:, 1]); dot(x, y, 7.4)
    outline(58); g.line_to(0, 10); g.clip()

    ink("cokelat")
    # the tree
    ribbon([(0, y) for y in np.linspace(120, 1225, 60)], 10, 58)
    for y in np.arange(330, 1180, 62): g.rectangle(-60, y, 120, 9); cut()
    ink("hijau")
    ink("hijau"); leaf(0, 168, -math.pi / 2, 96, 26); leaf(4, 190, -math.pi / 2 + .62, 70, 17, False); leaf(6, 232, -math.pi / 2 + .95, 70, 16, False)

    ink("emas")
    # branches, larger the further down they leave it
    ink("emas"); ukel(46, 318, 20, math.radians(160), way=1, w=12, leaves=3, turns=1.2, stem=((4, 392), (.4, -1)))
    ink("emas"); ukel(74, 428, 36, math.radians(165), way=1, w=15, leaves=4, turns=1.4, stem=((5, 520), (.4, -1)))
    ink("emas"); ukel(118, 556, 48, math.radians(165), way=1, w=18, leaves=5, stem=((6, 668), (.4, -1)))
    ink("hijau"); leaf(26, 560, -.9, 44, 12, False); leaf(20, 470, -1.0, 34, 10, False)
    ink("emas"); ukel(196, 690, 50, math.radians(170), way=1, w=18, leaves=5, stem=((96, 742), (.7, -.7)))
    ink("hijau"); leaf(66, 668, -.5, 62, 15); leaf(120, 742, .1, 60, 14); leaf(140, 632, 1.2, 48, 12, False)
    ink("emas"); ukel(232, 836, 52, math.radians(175), way=1, w=19, leaves=5, stem=((120, 896), (.8, -.5)))
    ink("hijau"); leaf(150, 838, -.8, 50, 13, False); leaf(290, 770, 1.1, 52, 13, False); leaf(176, 890, .35, 60, 14)
    ink("emas"); ukel(96, 1094, 42, math.radians(-150), way=-1, w=17, leaves=4, turns=1.4, stem=((24, 1010), (.6, .8)))
    ink("emas"); ukel(206, 1106, 44, math.radians(-160), way=-1, w=17, leaves=4, turns=1.4, stem=((128, 1034), (.9, .3)))
    ink("emas"); ukel(318, 1072, 40, math.radians(-160), way=-1, w=16, leaves=4, turns=1.35, stem=((236, 1024), (.9, .3)))
    ink("hijau"); leaf(150, 1160, .5, 50, 13, False); leaf(268, 1146, .6, 46, 12, False); leaf(372, 1104, 1.3, 58, 14, False); leaf(46, 1156, .9, 44, 12, False)

    ink("merah")
    # the face in the crown of the tree: brow, eye, nose, fangs, mane
    fy = 800
    for i, a in enumerate(np.linspace(-1.62, .55, 8)): leaf(20 + 78 * math.cos(a), fy + 80 * math.sin(a), a, 56 - 2 * i, 15, False)
    ink("jingga")
    g.new_path(); g.save(); g.translate(0, fy); g.scale(92, 96); g.arc(0, 0, 1, 0, 2 * math.pi); g.restore(); fill()
    g.new_path(); g.arc(42, fy - 16, 30, 0, 2 * math.pi); cut(); dot(42, fy - 14, 16)
    ribbon(bez((10, fy - 44), (30, fy - 74), (66, fy - 70), (88, fy - 40)), 9, 7, CUT, 1.5)
    ribbon(bez((14, fy - 6), (12, fy + 14), (34, fy + 22), (34, fy + 8)), 8, 7, CUT)
    g.new_path(); g.move_to(0, fy + 36); g.curve_to(30, fy + 36, 58, fy + 30, 74, fy + 12); g.curve_to(70, fy + 52, 34, fy + 78, 0, fy + 78); g.close_path(); cut()
    for x, L in ((12, 19), (33, 32), (53, 20)): g.new_path(); g.move_to(x - 9, fy + 33 - x * .14); g.line_to(x, fy + 33 + L); g.line_to(x + 9, fy + 32 - x * .14); g.close_path(); fill()

    ink("cokelat")
    # a peacock on the lowest branch, looking at the tree
    ribbon(bez((14, 1010), (90, 1040), (160, 1040), (318, 1014)), 17, 11)
    ink("biru"); bx, by = 186, 972
    for i, a in enumerate(np.linspace(-.92, .34, 5)):
        L = 122 - 6 * abs(i - 2); tip = (bx + 26 + L * math.cos(a), by + 6 + L * math.sin(a) * .92); ribbon(bez((bx + 14, by + 4), (bx + 60, by - 6 + 18 * i), (tip[0] - 40, tip[1] - 16), tip), 8, 9); dot(*tip, 15); dot(*tip, 6.5, CUT)
    g.new_path(); g.move_to(bx - 88, by - 66); g.curve_to(bx - 72, by - 92, bx - 40, by - 88, bx - 38, by - 58); g.curve_to(bx - 38, by - 28, bx - 14, by - 26, bx + 22, by - 8); g.curve_to(bx + 34, by + 22, bx - 2, by + 42, bx - 34, by + 32); g.curve_to(bx - 74, by + 16, bx - 72, by - 22, bx - 64, by - 52); g.close_path(); fill()
    dot(bx - 58, by - 68, 6, CUT); ribbon(bez((bx - 24, by + 4), (bx - 8, by + 18), (bx + 8, by + 12), (bx + 14, by - 2)), 8, 6, CUT)
    for i in range(3): ribbon(bez((bx - 54, by - 82), (bx - 52 + 6 * i, by - 100), (bx - 46 + 12 * i, by - 112), (bx - 48 + 18 * i, by - 122 + 5 * i)), 5, 6); 
    for x in (bx - 22, bx - 2): ribbon([(x, by + 30), (x + 2, by + 52)], 7, 7)

    ink("emas")
    # the wing that carries the gate
    for i in range(8):
        ribbon(bez((150, 1212 + i * 23), (196 + i * 20, 1240 + i * 25), (268 + i * 25, 1236 + i * 18), (262 + i * 23.5, 1158 + i * 9.5)), 15, 13, belly=1.32); dot(262 + i * 23.5, 1158 + i * 9.5, 9.5)

    ink("merah")
    # the gate: two roofs, doors, steps
    for (y0, y1, w0, w1) in ((1196, 1258, 34, 92), (1270, 1344, 74, 156)):
        g.new_path(); g.move_to(0, y0); g.line_to(w0, y0); g.curve_to(w0 + 14, y0 + 40, w1 - 34, y1 - 12, w1, y1 - 14); g.line_to(w1 + 6, y1); g.line_to(0, y1); g.close_path(); fill()
        for j, y in enumerate(np.arange(y0 + 16, y1 - 8, 20)):
            for x in np.arange(10 * (j % 2), w1, 20): g.new_path(); g.arc(x, y, 6.2, 0, math.pi); stroke(4.5, CUT)
    for x in (18, 60, 102, 140): dot(x, 1356, 7)
    ink("emas")
    g.rectangle(0, 1372, 122, 176); fill(); g.rectangle(0, 1386, 96, 162); cut(); g.rectangle(8, 1394, 76, 154); fill()
    for y in (1430, 1508): g.new_path(); g.move_to(46, y - 30); g.line_to(74, y); g.line_to(46, y + 30); g.line_to(18, y); g.close_path(); stroke(7, CUT); dot(46, y, 7, CUT)
    ink("krem")
    for i in range(7): g.rectangle(0, 1562 + i * 27, 96 + i * 6, 16); fill()

    ink("emas")
    # its keeper, as the leather figures stand: in profile towards the gate, hair curled up, one arm with the club
    x, y = 268, 1712
    def shape(pts, op=INK):
        g.new_path(); g.move_to(x + pts[0][0], y + pts[0][1])
        for q in pts[1:]: g.line_to(x + q[0], y + q[1]) if len(q) == 2 else g.curve_to(*[c + (x, y)[i % 2] for i, c in enumerate(q)])
        g.close_path(); g.set_operator(op); g.fill(); g.set_operator(INK)
    shape([(-52, 0), (-46, -12), (-30, -14), (-22, -62), (-4, -72), (18, -66), (44, -16), (62, -12), (66, 0), (30, 0), (4, -44), (-8, -6), (-10, 0)])
    shape([(-34, -58), (-44, -84, -40, -96, -26, -104), (24, -104), (42, -92, 44, -70, 34, -54), (10, -44, -14, -44, -34, -58)])
    dot(x + 2, y - 78, 10, CUT)
    shape([(-24, -108), (-46, -150), (-20, -164), (22, -160), (50, -146), (26, -108)])
    ribbon(bez((x - 42, y - 146), (x - 70, y - 138), (x - 82, y - 118), (x - 92, y - 104)), 15, 11); ribbon(bez((x + 44, y - 142), (x + 74, y - 128), (x + 70, y - 96), (x + 48, y - 88)), 15, 11)
    shape([(-8, -160), (-12, -176), (-34, -178), (-58, -186), (-44, -198), (-34, -218), (-8, -232), (22, -226), (34, -200), (22, -176), (10, -160)])
    dot(x - 18, y - 204, 7, CUT); ribbon(bez((x - 46, y - 184), (x - 34, y - 188), (x - 26, y - 184), (x - 20, y - 180)), 4, 6, CUT)
    ink("emas"); ukel(x + 36, y - 236, 25, math.radians(120), turns=1.15, way=1, w=15, leaves=0)
    shape([(-30, -222), (-22, -250), (-6, -238), (2, -262), (14, -238), (18, -222)])
    ribbon([(x - 92, y - 46), (x - 92, y - 110), (x - 92, y - 150)], 9, 18); ribbon([(x - 92, y - 142), (x - 92, y - 182)], 27, 23, belly=1.15); dot(x - 92, y - 194, 8)
    ink("emas"); ukel(x + 86, y - 34, 24, math.radians(200), turns=1.2, way=1, w=12, leaves=3); leaf(x + 82, y - 70, -1.5, 60, 13, False)

for side in (1, -1):
    g.save(); g.translate(W / 2, 0); g.scale(side, 1); g.new_path(); half(); g.restore()

# paint is not even: it is laid on by hand and rubbed off along the edges
from PIL import Image
from scipy import ndimage as nd
A = np.ndarray((H, surf.get_stride() // 4, 4), np.uint8, surf.get_data())[:, :W].astype(np.float32) / 255; al = A[..., 3]; rgb = A[..., 2::-1] / np.maximum(al[..., None], 1e-3); r = np.random.default_rng(2); no = sum(nd.gaussian_filter(r.standard_normal((H, W)), s) * s for s in (3, 14, 50)); no /= no.std(); deep = nd.distance_transform_edt(al > .5); rgb = rgb * (1 + .045 * no[..., None]) * (.74 + .26 * np.clip(deep / 9, 0, 1))[..., None]; light = nd.gaussian_filter(al, 2.2); gy, gx = np.gradient(light); rgb = np.clip(rgb + (.55 * (-gx * .7 - gy))[..., None], 0, 1)
# the hide itself: dark, and pierced in rows of small holes wherever the carving leaves it bare
body = cairo.ImageSurface(cairo.FORMAT_A8, W, H); g = cairo.Context(body)
for side in (1, -1): g.save(); g.translate(W / 2, 0); g.scale(side, 1); g.new_path(); outline(2); g.line_to(0, 10); g.set_operator(INK); g.fill(); g.restore()
hide = np.ndarray((H, body.get_stride()), np.uint8, body.get_data())[:, :W].astype(np.float32) / 255; bare = (hide > .5) & (al < .3); room = nd.distance_transform_edt(bare); holes = np.zeros((H, W), np.float32); yy, xx = np.mgrid[-6:7, -6:7]; spot = np.clip(5.4 - np.hypot(yy, xx), 0, 1)
for j, y in enumerate(range(14, H - 14, 15)):
    for x in range(12 + (8 if j % 2 else 0), W - 12, 17):
        if room[y, x] > 8: holes[y - 6:y + 7, x - 6:x + 7] = np.maximum(holes[y - 6:y + 7, x - 6:x + 7], spot)
shade = nd.gaussian_filter(al, 7); hide_rgb = np.array((.165, .085, .066)) * (1 + .10 * no[..., None]) * (1 - .45 * shade[..., None]); rgb = rgb * al[..., None] + hide_rgb * (1 - al[..., None]); al = np.maximum(al, hide * (1 - holes))
im = Image.fromarray(np.round(np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8)).resize((800, 1440), Image.LANCZOS); path = ROOT / "public/media/nusantara/film"; path.mkdir(parents=True, exist_ok=True); im.save(path / "kayon.webp", quality=84, method=6); print((path / "kayon.webp").stat().st_size)
