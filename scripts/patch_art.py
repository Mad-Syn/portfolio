"""The two embroidered patches of the HIMASIKA ITS jacket, drawn from scratch: one 1024 x 512 atlas.

    python3 scripts/patch_art.py [out.png]

Left half: the chest patch, a white field with an emblem of horizontal bars over the words HIMASIKA ITS.
Right half: the round ITS crest of the right sleeve. No photograph goes in, only shapes and letters. Needs Pillow.
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

SS = 4  # drawn four times larger and shrunk once, so every edge is smooth
N = 512 * SS
TRIM, CLOTH, THREAD = "#16181c", "#0f1114", "#f4f3ee"
NAVY, BLUE, GOLD, AMBER = "#132743", "#2a7fc4", "#e9b23c", "#c98a1f"
FONTS = ["/usr/share/fonts/liberation/LiberationSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf", "DejaVuSans-Bold.ttf", "Arial Bold.ttf"]


def font(size):
    for f in FONTS:
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def fitted(d, text, width, size):
    while size > 8 and d.textlength(text, font=font(size)) > width:
        size -= 2
    return font(size)


def chest():
    im = Image.new("RGB", (N, N), TRIM)
    d = ImageDraw.Draw(im)
    u = N / 100
    # A stitched rim, then the white field and the name below it.
    d.rounded_rectangle((2 * u, 2 * u, 98 * u, 98 * u), 3 * u, outline="#6b727a", width=int(1.1 * u))
    field = (7 * u, 7 * u, 93 * u, 70 * u)
    d.rectangle(field, fill=THREAD)

    # Two leaning towers and an oval, all woven from dark bars that swell in the middle, as threads do.
    def bars(inside):
        y = 11.0
        while y < 67:
            spans = inside(y)
            for a, b in spans:
                if b - a > 1.5:
                    d.rounded_rectangle((a * u, (y - 0.95) * u, b * u, (y + 0.95) * u), 0.95 * u, fill=TRIM)
            y += 3.55

    def tower(x0, x1, roof, wave):
        def f(y):
            lean = (67 - y) * 0.055
            top = roof + (x1 - x0) * 0.10
            if y < top:
                return []
            w = wave * math.sin(y * 0.42)
            return [(x0 + lean + w, x1 + lean + w)]
        return f

    def oval(y):
        cx, cy, a, b = 73.5, 38.5, 14.8, 28.5
        k = 1 - ((y - cy) / b) ** 2
        if k <= 0:
            return []
        half, w = a * math.sqrt(k), 0.9 * math.sin(y * 0.42)
        hole = 1 - ((y - cy) / 17.5) ** 2
        if hole <= 0:
            return [(cx - half + w, cx + half + w)]
        gap = 3.6 * math.sqrt(hole)
        return [(cx - half + w, cx - gap + w), (cx + gap + w, cx + half + w)]

    bars(tower(11.5, 28.5, 20, 0.9))
    bars(tower(33.0, 50.5, 10, 0.9))
    bars(oval)
    name = "HIMASIKA ITS"
    f = fitted(d, name, 84 * u, int(17 * u))
    d.text((50 * u, 84 * u), name, font=f, fill=THREAD, anchor="mm", stroke_width=int(0.25 * u), stroke_fill=THREAD)
    return im


def ring_text(im, text, radius, size, start, sweep, fill, upright=False):
    """Letters set round a circle, each one turned to stand on it, or, along the bottom, to stand upright inside it."""
    f, n = font(size), len(text)
    for i, ch in enumerate(text):
        a = start + sweep * (i + 0.5) / n
        tile = Image.new("RGBA", (size * 2, size * 2), (0, 0, 0, 0))
        ImageDraw.Draw(tile).text((size, size), ch, font=f, fill=fill, anchor="mm")
        tile = tile.rotate(-math.degrees(a) + 180 * upright, resample=Image.BICUBIC)
        x, y = N / 2 + radius * math.sin(a), N / 2 - radius * math.cos(a)
        im.paste(tile, (int(x - size), int(y - size)), tile)


def crest():
    im = Image.new("RGB", (N, N), NAVY)
    d = ImageDraw.Draw(im)
    c, u = N / 2, N / 100
    disc = lambda r, fill: d.ellipse((c - r * u, c - r * u, c + r * u, c + r * u), fill=fill)
    disc(50, THREAD), disc(47.5, NAVY)
    ring_text(im, "INSTITUT TEKNOLOGI SEPULUH NOPEMBER", 40.6 * u, int(8.8 * u), math.radians(-142), math.radians(284), THREAD)
    ring_text(im, "I·T·S"[::-1], 40.6 * u, int(8.8 * u), math.radians(156), math.radians(48), GOLD, upright=True)
    disc(33.5, THREAD)
    # A blue gear and, inside it, a golden bud of five petals.
    pts = []
    for i in range(14):
        for off, r in ((-0.30, 25.4), (-0.21, 30.6), (0.21, 30.6), (0.30, 25.4)):
            a = 2 * math.pi * (i + off * 0.92) / 14
            pts.append((c + r * u * math.sin(a), c - r * u * math.cos(a)))
    d.polygon(pts, fill=BLUE)
    disc(20.5, THREAD)

    def petal(angle, length, width, fill):
        base = (c, c + 13.5 * u)
        out = []
        for i in range(41):
            t = i / 40
            for_side = 1 if i <= 20 else -1
            s = t * 2 if i <= 20 else 2 - t * 2
            x, y = for_side * width * math.sin(math.pi * min(1, s) ** 0.8), -length * s
            out.append((base[0] + (x * math.cos(angle) - y * math.sin(angle)) * u, base[1] + (x * math.sin(angle) + y * math.cos(angle)) * u))
        d.polygon(out, fill=fill)

    for a, l, w, col in ((-1.02, 20, 4.2, AMBER), (1.02, 20, 4.2, AMBER), (-0.52, 25, 4.8, GOLD), (0.52, 25, 4.8, GOLD), (0, 29, 5.0, "#f3c95e")):
        petal(a, l, w, col)
    d.line([(c - 13 * u, c + 14.5 * u), (c + 13 * u, c + 14.5 * u)], fill=NAVY, width=int(2.0 * u))
    return im


def atlas(path):
    im = Image.new("RGB", (2 * N, N))
    im.paste(chest(), (0, 0))
    im.paste(crest(), (N, 0))
    im = im.resize((1024, 512), Image.LANCZOS)
    # Threads: every fourth row a breath darker. Sixty-four colours are plenty for flat embroidery and keep the file small.
    px = im.load()
    for y in range(0, 512, 4):
        for x in range(1024):
            px[x, y] = tuple(int(v * 0.90) for v in px[x, y])
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    im.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(path, optimize=True)


if __name__ == "__main__":
    atlas(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".tmp", "patches.png"))
