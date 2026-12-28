"""Real photos for the site: reads the originals, writes small WebP files under public/media/. The originals are never touched.

    python3 scripts/sync_real_media.py [--pictures ~/Pictures] [--shots DIR] [--report FILE.docx]

Every picture is rebuilt from its bare pixels, so EXIF, GPS and device data cannot travel along.
--shots takes a folder with overview.png, ops.png and cctv.png: 1600x1000 screenshots of the UrbanPulse app on its demo data.
--report takes the final report of the biosensor project (PKM 2025); the two pictures of the bench are read from inside it.
"""
import io
import json
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
QUALITY, LARGE, SMALL = 84, 1600, 720


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


PICTURES = Path(arg("--pictures", Path.home() / "Pictures")).expanduser()

MOMENTS = {"gyiif-2026": "GYIIF 2026.jpg", "gemastik-18": "Gemastik 2.jpg", "gyiif-2023": "GYIIF 2023.jpg", "brin-2026": "magang brin sama pak edi.jpg", "biosensor-2025": "tim pkm biosensor.jpg"}
# Upright photo of a team that stands in its lower part: which slice of the height stays.
SLICE = {"biosensor-2025": (0.375, 0.9375)}
# From the report: gold on a carbon electrode (6 September 2025) and voltammetry on blood plasma (21 October 2025).
LAB = {"electrode": ("image91.jpeg", (0.30, 0.24, 1.0, 0.94)), "plasma": ("image107.jpeg", (0, 0, 1, 1))}

# Cards are 4:3. The number says how far down the crop sits: 0 is the top of the photo, 1 the bottom. The third value trims the width.
LEADERSHIP = {
    "asdos-class": ("Asdos 3.jpg", 0.80, 1.0),
    "aslab-modern": ("Aslab fisika modern 1.jpg", 0.62, 1.0),
    "kkn-tematik": ("KKN Tematik.jpg", 0.72, 0.84),
    "bem-fsad": ("BEM FSAD.jpg", 0.45, 1.0),
    "asdos-lift": ("Asdos 4.jpg", 0.5, 1.0),
    "asdos-hall": ("Asdos 1.jpg", 0.5, 1.0),
    "kkn-handover": ("KKN Tematik 2.jpg", 0.5, 1.0),
    "gemastik-final": ("Gemastik 1.jpg", 0.5, 1.0),
    "asdos-vectors": ("Asistensi/Asistensi ke-1 (Vektor dan Kinematika).jpg", 0.0, 0.66),
    "asdos-dynamics": ("Asistensi/Asistensi ke-2 (Dinamika).jpg", 0.0, 0.70),
    "asdos-team": ("rekan-rekan asdos.jpg", None, 1.0),  # None: people stand up to both edges, so nothing is cut
    "asdos-physics": ("rekan rekan asdos dari fisika.jpg", None, 1.0),
}
# The camera app printed the address and a map into the lower part of these two. They are cut from the upper right corner, above the stamp.
RIGHT = {"asdos-vectors", "asdos-dynamics"}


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


def four_three(im, down, keep, right=False):
    w = round(im.width * keep)
    h = round(w * 3 / 4)
    if h > im.height:
        h = im.height
        w = round(h * 4 / 3)
    x, y = im.width - w if right else (im.width - w) // 2, round((im.height - h) * down)
    return im.crop((x, y, x + w, y + h))


def main():
    # The list Honors.astro reads: sizes come from the files, so width and height in the page are always right.
    shots = []
    stage = MEDIA / "moments" / "pimnas-37.webp"
    with Image.open(stage) as im:
        shots.append(dict(slug="pimnas-37", src="media/moments/pimnas-37.webp", w=im.width, h=im.height, name="pimnas-37"))
        save(im.convert("RGB"), MEDIA / "moments" / "pimnas-37-720.webp", SMALL)
    for slug, file in MOMENTS.items():
        im = load(file)
        if slug in SLICE:
            im = im.crop((0, round(im.height * SLICE[slug][0]), im.width, round(im.height * SLICE[slug][1])))
        w, h = save(im, MEDIA / "moments" / f"{slug}.webp")
        save(im, MEDIA / "moments" / f"{slug}-720.webp", SMALL)
        shots.append(dict(slug=slug, src=f"media/moments/{slug}.webp", w=w, h=h, name=slug))
    (ROOT / "src" / "data" / "moments.generated.json").write_text(json.dumps(shots, indent=2) + "\n")

    cards = []
    for slug, (file, down, keep) in LEADERSHIP.items():
        im = load(file) if down is None else four_three(load(file), down, keep, slug in RIGHT)
        w, h = save(im, MEDIA / "leadership" / f"{slug}.webp")
        save(im, MEDIA / "leadership" / f"{slug}-720.webp", SMALL)
        cards.append(dict(slug=slug, w=w, h=h))
    (ROOT / "src" / "data" / "leadership.generated.json").write_text(json.dumps(cards, indent=2) + "\n")

    if arg("--report"):
        with zipfile.ZipFile(arg("--report")) as z:
            for slug, (name, part) in LAB.items():
                with Image.open(io.BytesIO(z.read(f"word/media/{name}"))) as im:
                    im = ImageOps.exif_transpose(im).convert("RGB")
                    bare = Image.new("RGB", im.size)
                    bare.paste(im)
                    bare = bare.crop([round(v * bare.size[i % 2]) for i, v in enumerate(part)])
                    print(save(bare, MEDIA / "lab" / f"{slug}.webp", 1200))

    if arg("--shots"):
        for slug in ("overview", "ops", "cctv"):
            with Image.open(Path(arg("--shots")) / f"{slug}.png") as im:
                im = im.convert("RGB")
                save(im, MEDIA / "urbanpulse" / f"{slug}.webp")
                if slug == "overview":  # also the cover of the small carousel
                    save(im, MEDIA / "urbanpulse" / "overview-800.webp", 800)


if __name__ == "__main__":
    main()
