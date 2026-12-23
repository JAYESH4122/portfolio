"""Rebuild the alpha channel of the portrait (it was supplied flattened on white).

Only alpha, and the colour of the ~3px edge ring that white had bled into, is
changed. Every pixel further inside is copied through untouched.

  pip install numpy scipy pillow
  python scripts/hero/make-cutout.py assets/hero/portrait-source.webp public/hero/portrait-cutout.webp
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

RING = 3  # px of edge that may be touched

src, out = sys.argv[1:3]
lum = np.asarray(Image.open(src).convert("L")).astype(np.float32) / 255
h, w = lum.shape

# Silhouette: anything not paper-white. The beanie is blown out to white in the
# photo, so gaps there are bridged widely; elsewhere barely, to avoid white nicks.
pad = 40
ink = np.pad(lum < 0.985, pad)
ink[-pad:] = ink[-pad - 1]  # the body continues past the bottom edge


def close(r):
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    return nd.binary_closing(np.where(r > 6, np.pad(lum < 0.996, pad), ink), xx**2 + yy**2 <= r * r)


rows = np.arange(h + 2 * pad)[:, None] - pad
closed = np.where(rows < 200, close(14), np.where(rows < 385, close(4), close(1)))
closed = nd.binary_opening(nd.binary_fill_holes(closed), iterations=2)
labels, n = nd.label(closed)
sizes = nd.sum(closed, labels, range(1, n + 1))
mask = (labels == 1 + int(np.argmax(sizes)))
depth = nd.distance_transform_edt(mask)[pad:-pad, pad:-pad]
mask = mask[pad:-pad, pad:-pad]

# Foreground estimate for the ring: nearest clean pixel just inside it.
core = depth > RING
idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True)
fg = nd.gaussian_filter(lum, 0.7)[idx[0], idx[1]]

# In the ring, pixel = a*fg + (1-a)*white. Solve for a where fg isn't white itself.
unmix = np.clip((1 - lum) / np.maximum(1 - fg, 1e-3), 0, 1)
trust = np.clip((0.85 - fg) / 0.25, 0, 1)
soft = np.clip(nd.gaussian_filter(mask.astype(np.float32), 0.8) * 2 - 1, 0, 1)
alpha = np.where(core, 1, soft * (trust * unmix + (1 - trust)))
# Drop specks that the unmixing left detached from the body.
parts, _ = nd.label(alpha > 0.5)
body = nd.binary_dilation(parts == parts[h // 2, w // 2], iterations=2)
alpha = np.where(body, alpha, 0)
rgb = np.where(core, lum, np.where(trust > 0, trust * np.minimum(lum, fg) + (1 - trust) * lum, lum))
rgb = np.where(mask, rgb, fg)

# A lone bright pixel on the edge of dark cloth is paper, not cloth.
nick = (depth <= RING + 1) & (rgb > 0.45) & (nd.median_filter(rgb, 7) < 0.30) & (np.arange(h)[:, None] > 560)
alpha = np.where(nd.binary_dilation(nick), 0, alpha)
L = Image.fromarray((rgb * 255).round().astype(np.uint8))
A = Image.fromarray((alpha * 255).round().astype(np.uint8))
Image.merge("RGBA", (L, L, L, A)).save(out, quality=95, alpha_quality=100, method=6, exact=True)

changed = np.abs(np.asarray(L).astype(int) - (lum * 255).round())[core].max()
print(f"{w}x{h}, max change inside the {RING}px ring (before encoding): {changed}")
