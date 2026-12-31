"""Puts the photographs into the site: every part as WebP, and one small file per picture with how far away its points are.
Run: python scripts/nusantara/develop.py SHOTS [set-shot ...]   (all that are there, without names)"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = Path(__file__).resolve().parents[2] / "public/media/nusantara/film"

def one(job):
    src, name = job; book = json.loads((src / f"{name}.json").read_text()); w, h = book["size"]; far = []; at = 0; parts = {}; total = 0
    for part, box in book["parts"].items():
        im = Image.open(src / f"{name}-{part}.png").convert("RGBA"); total += save(im, f"{name}-{part}.webp", 80 if part == "floor" else 84); parts[part] = {"box": [round(v, 5) for v in box]}
        if part == "floor": continue
        d = np.asarray(Image.open(src / f"{name}-{part}-far.png")).astype(np.float32); a = d[..., 3] if d.ndim == 3 else np.ones(d.shape); d = d[..., 0] if d.ndim == 3 else d; full = 65535 if d.max() > 255 else 255; d = d / full * 65.535; a = a / max(a.max(), 1)
        near = nd.distance_transform_edt(a < .6, return_distances=False, return_indices=True); d = d[tuple(near)]; bw, bh = (box[2] - box[0]) * w, (box[3] - box[1]) * h; fine = {"gate": 5, "keepers": 6}.get(part); gw, gh = (int(bw / fine), int(bh / fine)) if fine else (int(np.clip(bw / 13, 2, 120)), int(np.clip(bh / 13, 2, 90))); H, W = d.shape; y, x = np.meshgrid(np.linspace(0, H - 1, gh + 1), np.linspace(0, W - 1, gw + 1), indexing="ij"); g = d[np.round(y).astype(int), np.round(x).astype(int)]; far.append(np.round(g * 1000).clip(0, 65535).astype("<u2").tobytes()); parts[part]["grid"] = [gw, gh, at]; at += (gw + 1) * (gh + 1)
    (OUT / f"{name}.bin").write_bytes(b"".join(far)); return name, {**{k: book[k] for k in ("from", "at", "mm", "size")}, "parts": parts}, total
def save(im, file, q): im.save(OUT / file, quality=q, method=5, alpha_quality=88); return (OUT / file).stat().st_size
def rest(base):
    """The frames of the wall, what passes between the scenes, and the hem of the written part."""
    W_ = OUT.parent / "wipes"; W_.mkdir(parents=True, exist_ok=True); n = 0
    for p in sorted((base / "frames").glob("frame-*.png")): save(Image.open(p), f"{p.stem}.webp", 84); n += 1
    (OUT / "frames.json").write_text((base / "frames/frames.json").read_text()); [save(Image.open(base / f"patch/{k}.png").convert("RGBA" if k == "dado" else "RGB"), f"{k}.webp", 82) for k in ("floor", "dado")]; Image.open(base / "patch/cloth.png").resize((1024, 1024), Image.LANCZOS).save(OUT / "cloth.webp", quality=84, method=6); Image.open(base / "tex/tepi.png").resize((128, 128), Image.LANCZOS).save(OUT / "hem.webp", quality=88)
    for k, size in (("lid", (1600, 1000)), ("soil", None), ("strip", (208, 1024))): im = Image.open(base / f"patch/{k}.png").convert("RGB"); (im.resize(size, Image.LANCZOS) if size else im.resize((round(im.width * .8), round(im.height * .8)), Image.LANCZOS)).save(W_ / f"{k}.webp", quality=80, method=6)
    for k in ("bintang", "kubus", "sulur", "kawung"): Image.open(base / f"tex/{k}.png").convert("RGB").resize((320, 320), Image.LANCZOS).save(W_ / f"{k}.webp", quality=86)
    Image.open(OUT / "cloth.webp").save(W_ / "cloth.webp", quality=84); print(n, "frames and the wipes")
if __name__ == "__main__":
    if sys.argv[1] == "--rest": OUT.mkdir(parents=True, exist_ok=True); rest(Path(sys.argv[2])); sys.exit()
    src = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); names = sys.argv[2:] or [p.stem for p in sorted(src.glob("*.json")) if p.stem.endswith(("wide", "tall"))]; book = OUT / "film.json"; pages = json.loads(book.read_text()) if book.exists() else {}
    with ProcessPoolExecutor(6) as pool:
        for n, d, size in pool.map(one, [(src, n) for n in names]): pages[n] = d; print(n, f"{size / 1024:.0f} KB")
    book.write_text(json.dumps(pages, separators=(",", ":")))
