"""Makes the tileable plaster wall: public/images/room/plaster.webp (red, green = slope, blue = tone).

Needs: numpy, pillow.
"""
from pathlib import Path
import numpy as np
from PIL import Image

N = 1024
rng = np.random.default_rng(4)
fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing="ij")
unit = lambda a: (a - a.mean()) / a.std()


def noise(low, high, slope, stretch=1.0, turn=0.0):
    """Random waves between two sizes. They repeat at the edges by nature."""
    c, s = np.cos(turn), np.sin(turn)
    f = np.hypot((fx * c + fy * s) * stretch, -fx * s + fy * c)
    band = np.where(f > 0, np.maximum(f, 1e-6) ** -slope, 0) * np.exp(-((f / high) ** 2)) * (1 - np.exp(-((f / low) ** 2)))
    return unit(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * band).real)


# Strokes of the trowel in three directions, each where its own patch of wall is.
strokes = sum(np.clip(noise(2, 6, 0.6), 0, None) * noise(6, 90, 1.0, 5, turn) for turn in (0.5, 1.5, 2.6))
pits = -np.clip(noise(30, 150, 0.2) - 2.3, 0, None)
height = 1.5 * noise(2, 10, 1.0) + 0.42 * unit(strokes) + 0.05 * noise(60, 400, 0.4) + 0.55 * pits
dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 2.6
dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 2.6
tone = 0.62 * noise(2, 14, 1.1) + 0.4 * unit(strokes) + 0.2 * noise(40, 300, 0.4) + 1.2 * pits
out = np.dstack([0.5 + dx, 0.5 - dy, 0.6 + 0.11 * tone])
Image.fromarray((np.clip(out, 0, 1) * 255).astype("uint8")).save(Path(__file__).parents[2] / "public/images/room/plaster.webp", quality=82, method=6)
