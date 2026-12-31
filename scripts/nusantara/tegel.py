"""Draws the cement tiles of the floors, as they lie in old Indonesian houses. Each file is one tile, drawn so that four of them make the figure.
Run: python scripts/nusantara/tegel.py OUT [--sheet out.png]"""
import math, sys
from pathlib import Path
import cairo
N = 1024
def col(h): return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
INK = {"merah": "8e2f28", "tua": "2b2826", "krem": "e9dcc0", "kuning": "d3993f", "abu": "a9a194", "hijau": "3f6a55", "hijaumuda": "a9bfa0", "biru": "33557c", "langit": "a9c0cc", "bata": "b0563b", "putih": "f2ead8"}

class Tile:
    def __init__(self, ground): self.s = cairo.ImageSurface(cairo.FORMAT_RGB24, N, N); self.g = g = cairo.Context(self.s); g.scale(N, N); g.set_source_rgb(*col(INK[ground])); g.paint()
    def path(self, pts, ink): g = self.g; g.move_to(*pts[0]); [g.line_to(*p) for p in pts[1:]]; g.close_path(); g.set_source_rgb(*col(INK[ink])); g.fill()
    def disc(self, x, y, r, ink): g = self.g; g.new_path(); g.arc(x, y, r, 0, 7); g.set_source_rgb(*col(INK[ink])); g.fill()
    def ring(self, x, y, r, w, ink): g = self.g; g.new_path(); g.arc(x, y, r, 0, 7); g.set_line_width(w); g.set_source_rgb(*col(INK[ink])); g.stroke()
    def star(self, x, y, R, r, n, ink, turn=0.0): self.path([(x + (R if i % 2 == 0 else r) * math.cos(turn + i * math.pi / n), y + (R if i % 2 == 0 else r) * math.sin(turn + i * math.pi / n)) for i in range(2 * n)], ink)
    def petal(self, x, y, a, L, w, ink):
        g = self.g; c, s = math.cos(a), math.sin(a); f = lambda u, v: (x + c * u - s * v, y + s * u + c * v); g.new_path(); g.move_to(*f(0, 0)); g.curve_to(*f(L * .3, w), *f(L * .7, w), *f(L, 0)); g.curve_to(*f(L * .7, -w), *f(L * .3, -w), *f(0, 0)); g.set_source_rgb(*col(INK[ink])); g.fill()
CORNERS = [(0, 0), (1, 0), (0, 1), (1, 1)]
def bintang():
    """An eight-pointed star in every tile, quarter flowers where four of them meet."""
    t = Tile("krem"); [t.disc(x, y, .36, "merah") for x, y in CORNERS]; [t.disc(x, y, .285, "krem") for x, y in CORNERS]
    for x, y in CORNERS: [t.petal(x, y, k * math.pi / 4 + math.pi / 8, .26, .055, "tua" if k % 2 else "kuning") for k in range(8)]; t.disc(x, y, .06, "merah")
    t.star(.5, .5, .39, .215, 8, "tua"); t.star(.5, .5, .335, .185, 8, "krem"); t.star(.5, .5, .285, .150, 8, "merah"); [t.petal(.5, .5, k * math.pi / 4, .185, .036, "krem") for k in range(8)]; t.disc(.5, .5, .045, "kuning"); return t
def kawung():
    """Kawung in cement: four leaves to a cross, a small square between them."""
    t = Tile("hijau"); 
    for x, y in CORNERS + [(.5, .5)]:
        for k in range(4): t.petal(x, y, k * math.pi / 2 + math.pi / 4, .345, .125, "krem"); t.petal(x, y, k * math.pi / 2 + math.pi / 4, .345, .078, "hijaumuda"); t.petal(x, y, k * math.pi / 2 + math.pi / 4, .30, .022, "hijau")
    for x, y in ((.5, 0), (0, .5), (1, .5), (.5, 1)): t.path([(x - .075, y), (x, y - .075), (x + .075, y), (x, y + .075)], "kuning")
    return t
def kubus():
    """Cubes that are none: three greys and an ochre."""
    t = Tile("abu"); t.path([(0, 0), (.5, .0), (.5, .5), (0, .5)], "krem"); t.path([(.5, .5), (1, .5), (1, 1), (.5, 1)], "krem"); 
    for x, y in ((.25, .25), (.75, .75)): t.star(x, y, .22, .10, 4, "tua"); t.star(x, y, .13, .06, 4, "kuning")
    for x, y in ((.75, .25), (.25, .75)): t.path([(x - .20, y), (x, y - .20), (x + .20, y), (x, y + .20)], "tua"); t.path([(x - .13, y), (x, y - .13), (x + .13, y), (x, y + .13)], "krem"); t.disc(x, y, .05, "merah")
    return t
def sulur():
    """Vines in blue that run from tile to tile."""
    t = Tile("putih"); g = t.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    for x, y in CORNERS:
        t.ring(x, y, .5, .055, "biru"); t.ring(x, y, .40, .018, "langit")
        for k in range(8): t.petal(x, y, k * math.pi / 4, .33, .062, "biru" if k % 2 else "langit")
        t.disc(x, y, .085, "kuning"); t.disc(x, y, .045, "merah")
    for k in range(4): t.petal(.5, .5, k * math.pi / 2, .20, .052, "biru")
    for k in range(4): t.petal(.5, .5, k * math.pi / 2 + math.pi / 4, .125, .036, "merah")
    t.disc(.5, .5, .032, "kuning"); return t
def tepi():
    """The border: tumpal, rows of tall triangles as on the hem of a cloth."""
    t = Tile("merah"); n = 4
    for i in range(n): x = (i + .5) / n; t.path([(x - .5 / n, .86), (x, .24), (x + .5 / n, .86)], "krem"); t.path([(x - .31 / n, .86), (x, .47), (x + .31 / n, .86)], "tua"); t.path([(x - .13 / n, .86), (x, .69), (x + .13 / n, .86)], "kuning")
    t.path([(0, .88), (1, .88), (1, .94), (0, .94)], "tua"); t.path([(0, .06), (1, .06), (1, .10), (0, .10)], "krem"); return t
def polos(ink):
    t = Tile(ink); return t
ALL = {"bintang": bintang, "kawung": kawung, "kubus": kubus, "sulur": sulur, "tepi": tepi, **{f"polos-{k}": (lambda k=k: polos(k)) for k in ("merah", "krem", "tua", "hijau", "abu", "kuning", "biru")}}
if __name__ == "__main__":
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for n, f in ALL.items(): f().s.write_to_png(str(out / f"{n}.png"))
    if "--sheet" in sys.argv:
        S = cairo.ImageSurface(cairo.FORMAT_RGB24, 1500, 620); g = cairo.Context(S); g.set_source_rgb(1, 1, 1); g.paint()
        for k, n in enumerate(("bintang", "kawung", "kubus", "sulur", "tepi")):
            im = cairo.ImageSurface.create_from_png(str(out / f"{n}.png"))
            for i in range(3):
                for j in range(3 if n != "tepi" else 1): g.save(); g.translate(k * 300 + i * 97, 10 + j * 97); g.scale(97 / N, 97 / N); g.set_source_surface(im); g.paint(); g.restore()
        S.write_to_png(sys.argv[sys.argv.index("--sheet") + 1])
