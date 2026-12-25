"""Makes the hero's photos from the originals.

  python3 scripts/photos/prepare.py <folder with desktop/01.webp ...> <original portrait-cutout.png> public/images

Cleans the cut-out for the red field (no light rim, no bits of the old background
between sleeve and body), crops what is never seen and leaves out what the motion
does not need. Needs Pillow, numpy and scipy.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

frames, portrait, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
# 20 is taken from frame 92 of the original video (the first cut showed two hands). 26 and 27 repeat 25.
DESKTOP = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 28, 29, 30, 31, 32]
PHONE = [4, 6, 8, 10, 12, 14, 16, 18, 20, 21, 22, 24, 25, 28, 30, 32]
# The source pictures cover this area of the portrait, in its pixels; only `KEEP` is ever seen.
AREA = dict(left=-300, right=760, top=-50, bottom=1200)
KEEP = dict(left=-140, right=716, top=-50, bottom=1060)


def clean(tone, alpha, scale, pockets):
    """tone, alpha: 0-255. scale: picture pixels per portrait pixel. pockets: both hands are in the pockets."""
    if pockets:
        # Old background, seen between the arms and the body: bright spots low on a black jacket.
        rows, columns = np.indices(tone.shape) / scale
        if scale < 1:
            rows, columns = rows + AREA["top"], columns + AREA["left"]
        gap = (rows > 600) & (rows < 800) & (((columns > 525) & (columns < 600)) | ((columns > 105) & (columns < 165)))
        spots, n = nd.label((tone > 175) & (alpha > 0) & gap)
        for i in range(1, n + 1):
            if (spots == i).sum() < 900 * scale * scale:
                hole = nd.gaussian_filter(nd.binary_dilation(spots == i, iterations=2).astype(float), 0.7)
                alpha = alpha * (1 - np.clip(hole * 1.6, 0, 1))
    # The rim carries light from the old background: it takes its tone from just inside, if that is darker.
    inside = nd.binary_erosion(alpha > 245, iterations=3)
    _, (y, x) = nd.distance_transform_edt(~inside, return_indices=True)
    rim = (alpha > 0) & ~inside
    tone = np.where(rim, np.minimum(tone, nd.gaussian_filter(tone, 1)[y, x] + 10), tone)
    # ... and gets a little narrower.
    alpha = np.clip((nd.gaussian_filter(alpha, 0.6) - 70) / 150, 0, 1) * 255
    return tone, alpha


def picture(tone, alpha):
    return Image.merge("LA", [Image.fromarray(np.uint8(np.clip(c, 0, 255) + 0.5)) for c in (tone, alpha)])


source = Image.open(portrait).convert("LA")
tone, alpha = (np.array(c).astype(float) for c in source.split())
picture(*clean(tone, alpha, 1, True)).save(out / "portrait-cutout.png", optimize=True)

for name, numbers, height in (("desktop", DESKTOP, None), ("phone", PHONE, 760)):
    folder = out / "snap" / name
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.webp"):
        old.unlink()
    for i, number in enumerate(numbers):
        image = Image.open(frames / "desktop" / f"{number:02d}.webp").convert("RGBA")
        scale = image.height / (AREA["bottom"] - AREA["top"])
        cut = lambda side, axis: round((KEEP[side] - AREA[axis]) * scale)
        r, _, _, a = image.split()
        tone, alpha = clean(np.array(r).astype(float), np.array(a).astype(float), scale, number < 10)
        result = picture(tone, alpha).convert("RGBA").crop((cut("left", "left"), cut("top", "top"), cut("right", "left"), cut("bottom", "top")))
        if height:
            result = result.resize((round(result.width * height / result.height), height), Image.LANCZOS)
        result.save(folder / f"{i + 1:02d}.webp", quality=80, alpha_quality=90, method=6)
    size = sum(f.stat().st_size for f in folder.glob("*.webp"))
    print(name, len(numbers), "photos", result.size, round(size / 1024), "KB")
