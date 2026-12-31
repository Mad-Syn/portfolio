"""Draws the cloth of the opening, printed with a stamp as batik cap is: kawung, a cell of MoS₂, the lines round two charges, a small star. The same on all sides.
Run: python scripts/nusantara/cloth.py OUT"""
import math, sys
from pathlib import Path
import cairo, numpy as np
from PIL import Image, ImageFilter
N = 1400; C = N / 4; INK = {"dasar": "7a2a22", "krem": "ecd9b4", "kuning": "cf9640", "tua": "2f1a18"}
col = lambda h: [int(INK[h][i:i + 2], 16) / 255 for i in (0, 2, 4)]
s = cairo.ImageSurface(cairo.FORMAT_RGB24, N, N); g = cairo.Context(s); g.set_source_rgb(*col("dasar")); g.paint(); g.set_line_cap(cairo.LINE_CAP_ROUND)
def dot(x, y, r, c): g.new_path(); g.arc(x, y, r, 0, 7); g.set_source_rgb(*col(c)); g.fill()
def petal(x, y, a, L, w, c, line=0):
    q, z = math.cos(a), math.sin(a); f = lambda u, v: (x + q * u - z * v, y + z * u + q * v); g.new_path(); g.move_to(*f(L * .10, 0)); g.curve_to(*f(L * .35, w), *f(L * .75, w), *f(L, 0)); g.curve_to(*f(L * .75, -w), *f(L * .35, -w), *f(L * .10, 0)); g.set_source_rgb(*col(c)); (g.set_line_width(line), g.stroke()) if line else g.fill()
def kawung(x, y): [(petal(x, y, k * math.pi / 2 + math.pi / 4, 128, 46, "krem"), petal(x, y, k * math.pi / 2 + math.pi / 4, 112, 30, "dasar"), dot(x + 74 * math.cos(k * math.pi / 2 + math.pi / 4), y + 74 * math.sin(k * math.pi / 2 + math.pi / 4), 9, "kuning")) for k in range(4)]; dot(x, y, 9, "krem")
def sel(x, y):
    for k in range(6): a = k * math.pi / 3; g.new_path(); g.move_to(x + 22 * math.cos(a), y + 22 * math.sin(a)); g.line_to(x + 44 * math.cos(a), y + 44 * math.sin(a)); g.set_line_width(7); g.set_source_rgb(*col("krem")); g.stroke(); dot(x + 60 * math.cos(a), y + 60 * math.sin(a), 23, "krem"); dot(x + 60 * math.cos(a), y + 60 * math.sin(a), 10, "dasar"); dot(x + 102 * math.cos(a), y + 102 * math.sin(a), 7, "kuning")
    dot(x, y, 19, "kuning")
def medan(x, y):
    a = 46; q = np.linspace(0, 2 * math.pi, 240)
    for lv, w in ((1.03, 8), (1.30, 6), (1.62, 4.5)):
        c2 = np.cos(2 * q); r = a * np.sqrt(c2 + np.sqrt(np.maximum(0, lv ** 4 - np.sin(2 * q) ** 2))); g.new_path(); [g.line_to(x + rr * math.cos(t), y + rr * math.sin(t)) for rr, t in zip(r, q)]; g.close_path(); g.set_line_width(w); g.set_source_rgb(*col("krem")); g.stroke()
    dot(x - a, y, 11, "kuning"); dot(x + a, y, 11, "kuning")
def bintang(x, y): [petal(x, y, k * math.pi / 4, 62 if k % 2 == 0 else 46, 9, "krem") for k in range(8)]; dot(x, y, 9, "kuning")
for j in range(5):
    for i in range(5):
        x, y = i * C, j * C; (kawung if (i % 4 + j % 4) % 2 == 0 else medan)(x, y)
        if i < 4 and j < 4: (sel if (i + j) % 2 == 0 else bintang)(x + C / 2, y + C / 2)
r = np.random.default_rng(3)
for k in range(620): # the small dots that fill the ground, isen-isen
    a, b = r.uniform(0, N, 2)
    if all(math.hypot((a - x + N / 2) % N - N / 2, (b - y + N / 2) % N - N / 2) > (142 if (i + j) % 2 == 0 else 104) for i in range(4) for j in range(4) for x, y in [(i * C, j * C)]) and all(math.hypot(a - i * C - C / 2, b - j * C - C / 2) > (124 if (i + j) % 2 == 0 else 74) for i in range(4) for j in range(4)): dot(a, b, r.uniform(3, 5.5), "krem")
im = np.ndarray((N, N, 4), np.uint8, s.get_data())[..., 2::-1].astype(np.float32) / 255
# the wax cracked and the dye crept in; threads run both ways; nothing is printed with quite the same strength
def per(cell, seed): q = np.random.default_rng(seed); f = np.fft.fft2(q.standard_normal((N, N))); k = np.fft.fftfreq(N); a = np.real(np.fft.ifft2(f * np.exp(-((k[:, None] ** 2 + k[None] ** 2) * (cell * 3) ** 2)))); return a / a.std()
crack = np.abs(per(26, 1) + .35 * per(9, 2)) < .022; tone = im.mean(-1) > .55; im[crack & tone] = im[crack & tone] * .35 + np.array(col("dasar")) * .65; im *= (1 + .035 * per(60, 4) + .020 * per(3, 5))[..., None]; y, x = np.mgrid[0:N, 0:N]; im *= (1 + .045 * np.sin(x * 2 * math.pi / 5.6) * np.sin(y * 2 * math.pi / 5.6))[..., None]
Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
