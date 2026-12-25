"""Real photos for the site: reads the originals, writes small WebP files under public/media/. The originals are never touched.

    python3 scripts/sync_real_media.py [--pictures ~/Pictures] [--shots DIR]

Every picture is rebuilt from its bare pixels, so EXIF, GPS and device data cannot travel along.
--shots takes a folder with overview.png, ops.png and cctv.png: 1600x1000 screenshots of the UrbanPulse app on its demo data.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
QUALITY, LARGE, SMALL = 84, 1600, 720


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


PICTURES = Path(arg("--pictures", Path.home() / "Pictures")).expanduser()

# Square in fractions of the width: left edge, top edge, side.
BADGE = ("Mamad/6100334766151373772.jpg", 0.300, 0.190, 0.430)

MOMENTS = {"gyiif-2026": "GYIIF 2026.jpg", "gemastik-18": "Gemastik 2.jpg", "gyiif-2023": "GYIIF 2023.jpg"}

# Cards are 4:3. The number says how far down the crop sits: 0 is the top of the photo, 1 the bottom. The third value trims the width.
LEADERSHIP = {
    "asdos-class": ("Asdos 3.jpg", 0.80, 1.0),
    "aslab-modern": ("Aslab fisika modern 1.jpg", 0.62, 1.0),
    "kkn-tematik": ("KKN Tematik.jpg", 0.72, 0.84),
    "bem-fsad": ("BEM FSAD.jpg", 0.45, 1.0),
}


def load(name):
    """Upright pixels and nothing else."""
    with Image.open(PICTURES / name) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        bare = Image.new("RGB", im.size)
        bare.paste(im)
        return bare


def save(im, path, limit=LARGE):
    im = im.copy()
    im.thumbnail((limit, limit), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=QUALITY, method=6)
    print(f"{path.relative_to(ROOT)}  {im.width}x{im.height}  {path.stat().st_size / 1024:.0f} KB")
    return im.size


def four_three(im, down, keep):
    w = round(im.width * keep)
    h = round(w * 3 / 4)
    if h > im.height:
        h = im.height
        w = round(h * 4 / 3)
    x, y = (im.width - w) // 2, round((im.height - h) * down)
    return im.crop((x, y, x + w, y + h))


def main():
    name, x, y, side = BADGE
    im = load(name)
    w = im.width
    box = [round(v * w) for v in (x, y, x + side, y + side)]
    save(im.crop(box).resize((512, 512), Image.LANCZOS), MEDIA / "portrait" / "avatar-badge.webp")

    # The list Honors.astro reads: sizes come from the files, so width and height in the page are always right.
    shots = []
    stage = MEDIA / "moments" / "pimnas-37.webp"
    with Image.open(stage) as im:
        shots.append(dict(slug="pimnas-37", src="media/moments/pimnas-37.webp", w=im.width, h=im.height, name="pimnas-37"))
        save(im.convert("RGB"), MEDIA / "moments" / "pimnas-37-720.webp", SMALL)
    for slug, file in MOMENTS.items():
        im = load(file)
        w, h = save(im, MEDIA / "moments" / f"{slug}.webp")
        save(im, MEDIA / "moments" / f"{slug}-720.webp", SMALL)
        shots.append(dict(slug=slug, src=f"media/moments/{slug}.webp", w=w, h=h, name=slug))
    (ROOT / "src" / "data" / "moments.generated.json").write_text(json.dumps(shots, indent=2) + "\n")

    cards = []
    for slug, (file, down, keep) in LEADERSHIP.items():
        im = four_three(load(file), down, keep)
        w, h = save(im, MEDIA / "leadership" / f"{slug}.webp")
        save(im, MEDIA / "leadership" / f"{slug}-720.webp", SMALL)
        cards.append(dict(slug=slug, w=w, h=h))
    (ROOT / "src" / "data" / "leadership.generated.json").write_text(json.dumps(cards, indent=2) + "\n")

    if arg("--shots"):
        for slug in ("overview", "ops", "cctv"):
            with Image.open(Path(arg("--shots")) / f"{slug}.png") as im:
                im = im.convert("RGB")
                save(im, MEDIA / "urbanpulse" / f"{slug}.webp")
                if slug == "overview":  # also the cover of the small carousel
                    save(im, MEDIA / "urbanpulse" / "overview-800.webp", 800)


if __name__ == "__main__":
    main()
