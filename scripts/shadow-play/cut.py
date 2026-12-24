"""Cuts the target silhouettes into pieces: public/shadows/<name>.json.

    python3 scripts/shadow-play/cut.py path/to/Anton.ttf

Units: the wall, y up, centred on 0,0; a silhouette is about 1 high (the name: 1 = cap height).
The pieces overlap by a hair, so no light leaks through where two of them meet; the
outline itself is never changed. src/shadow/pieces.ts turns them into solids.
Needs: numpy, scipy, shapely, fonttools.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.spatial import Voronoi
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.affinity import scale, translate
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

OUT = Path(__file__).parents[2] / "public/shadows"
OVERLAP = 0.004


def soften(shape, r):
    """Rounds the corners, inside and out."""
    return shape.buffer(-r).buffer(2 * r).buffer(-r)


def mirrored(points):
    return points + [(-x, y) for x, y in reversed(points)]


def curve(a, b, c):
    return [tuple((1 - t) ** 2 * np.array(a) + 2 * t * (1 - t) * np.array(b) + t * t * np.array(c)) for t in np.linspace(0, 1, 15)[1:]]


def shirt():
    body = Polygon(mirrored([
        (-0.1, 0.315), *curve((-0.1, 0.315), (-0.36, 0.265), (-0.42, 0.12)), (-0.56, -0.07),
        (-0.405, -0.165), (-0.325, -0.05), (-0.318, -0.3), (-0.325, -0.52),
    ]))
    body = soften(body, 0.012)
    neck = scale(Point(0, 0.325).buffer(1, 48), 0.118, 0.115)
    # The seams of the sleeves and the button strip let a line of light through.
    seams = [LineString([(s * 0.272, 0.2), (s * 0.287, 0.1), (s * 0.305, 0.015)]) for s in (-1, 1)]
    body = body.difference(neck).difference(unary_union([s.buffer(0.0055) for s in seams]))
    body = body.difference(LineString([(0, 0.17), (0, -0.44)]).buffer(0.0055))
    bar = LineString([(-0.16, 0.268), (0, 0.375), (0.16, 0.268)]).buffer(0.0145)
    a = np.radians(np.linspace(-90, 160, 40))
    hook = [(0, 0.37), (0, 0.425)] + [(0.052 * np.cos(t), 0.477 + 0.052 * np.sin(t)) for t in a]
    shape = unary_union([body, bar, LineString(hook).buffer(0.0125)])
    red = (0.16, 0.085, 0.036)
    return shape.difference(Point(*red[:2]).buffer(red[2] * 1.12, 32)), red


def outline(font, text, tracking=0.0):
    """Letters as one shape, 1 = cap height. Full stops are left out; their centres are returned."""
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    cap = font["OS/2"].sCapHeight
    x, shapes, dots = 0.0, [], []
    for char in text:
        pen = DecomposingRecordingPen(glyphs)
        glyphs[cmap[ord(char)]].draw(pen)
        rings, ring = [], []
        for op, args in pen.value:
            if op == "moveTo":
                ring = [args[0]]
            elif op == "lineTo":
                ring.append(args[0])
            elif op == "qCurveTo":
                points = list(args)
                for i, control in enumerate(points[:-1]):
                    end = points[-1] if i == len(points) - 2 else tuple((np.array(control) + points[i + 1]) / 2)
                    start = np.array(ring[-1])
                    for t in np.linspace(0, 1, 9)[1:]:
                        ring.append(tuple((1 - t) ** 2 * start + 2 * t * (1 - t) * np.array(control) + t * t * np.array(end)))
            elif op == "closePath":
                rings.append(ring)
        shape = Polygon()
        for r in rings:
            shape = shape.symmetric_difference(Polygon(r).buffer(0))
        shape = translate(scale(shape, 1 / cap, 1 / cap, origin=(0, 0)), x, 0)
        if char == ".":
            a, b, c, d = shape.bounds
            dots.append(((a + c) / 2, (b + d) / 2, (c - a) / 2))
        else:
            shapes.append(shape)
        x += glyphs[cmap[ord(char)]].width / cap + tracking
    return unary_union(shapes), dots


def polygons(shape):
    return [p for p in getattr(shape, "geoms", [shape]) if p.geom_type == "Polygon" and p.area > 1e-7]


def cut(shape, count, seed, extra=()):
    """`extra`: points that get a piece of their own, to break up a part that would give the picture away."""
    rng = np.random.default_rng(seed)
    x0, y0, x1, y1 = shape.bounds
    inside = []
    while len(inside) < 5000:
        p = rng.uniform((x0, y0), (x1, y1))
        if shape.contains(Point(p)):
            inside.append(p)
    inside = np.array(inside)
    seeds = inside[:count].copy()
    # One round only: enough to avoid splinters, not enough to look like a honeycomb.
    near = np.argmin(((inside[:, None] - seeds[None]) ** 2).sum(-1), 1)
    seeds = np.array([seeds[i] * 0.35 + inside[near == i].mean(0) * 0.65 if (near == i).any() else seeds[i] for i in range(count)])

    seeds = np.vstack([seeds, *extra]) if len(extra) else seeds
    size = ((x1 - x0) * (y1 - y0) / count) ** 0.5
    phase = rng.uniform(0, 6.28, (4, 2))
    waves = rng.normal(0, 1, (4, 2, 2)) * 5 / size

    def warp(points):
        # The same bend for both sides of a crack.
        p = np.asarray(points)
        d = sum(np.sin(p @ waves[k].T + phase[k]) for k in range(4))
        return p + d * size * 0.016

    far = 20 * np.array([(1, 1), (1, -1), (-1, 1), (-1, -1), (0, 2), (2, 0), (0, -2), (-2, 0)])
    diagram = Voronoi(np.vstack([seeds, far]))
    parts = []
    for i in range(len(seeds)):
        cell = Polygon(diagram.vertices[diagram.regions[diagram.point_region[i]]]).convex_hull
        cell = cell.intersection(box(x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1)).segmentize(size * 0.16)
        parts += polygons(Polygon(warp(cell.exterior.coords)).buffer(0).intersection(shape))
    # Splinters join the neighbour they share the longest crack with.
    least = shape.area / count * 0.16
    while True:
        small = [k for k, p in enumerate(parts) if not any(p.distance(Point(e)) < 0.01 for e in extra)]
        i = min(small, key=lambda k: parts[k].area)
        if parts[i].area > least:
            break
        grown = parts[i].buffer(OVERLAP / 2)
        touch = [grown.intersection(p).area if k != i else 0 for k, p in enumerate(parts)]
        k = int(np.argmax(touch))
        if touch[k] < 1e-7:
            break
        joined = polygons(unary_union([parts[i].buffer(1e-5), parts[k].buffer(1e-5)]))
        parts = [p for j, p in enumerate(parts) if j not in (i, k)] + joined
    grown = [q for p in parts for q in polygons(p.buffer(OVERLAP, join_style="mitre").intersection(shape).simplify(0.0007))]
    lost = shape.difference(unary_union(grown)).area / shape.area
    print(f"  {len(grown)} pieces, {lost:.3%} of the silhouette lost")
    return grown


def write(name, shape, red, counts, seed, extra=()):
    a, b, c, d = shape.bounds
    mx, my = (a + c) / 2, (b + d) / 2
    ring = lambda r: [round(v, 4) for x, y in list(r.coords)[:-1] for v in (x - mx, y - my)]
    data = {"size": [round(c - a, 4), round(d - b, 4)], "red": [round(red[0] - mx, 4), round(red[1] - my, 4), round(red[2], 4)]}
    print(name)
    for key, count in counts.items():
        data[key] = [[ring(p.exterior), *(ring(h) for h in p.interiors)] for p in cut(shape, count, seed, extra)]
    path = OUT / f"{name}.json"
    path.write_text(json.dumps(data, separators=(",", ":")))
    print(f"  {path.stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    font = TTFont(sys.argv[1])
    OUT.mkdir(exist_ok=True)
    hanger = [(-0.047, 0.5), (0.045, 0.505), (0, 0.42), (-0.1, 0.308), (0.1, 0.308)]
    write("wear-wine", *shirt(), {"desktop": 28, "phone": 17}, 7, hanger)
    name, dots = outline(font, "JAYESH.PJ", 0.045)
    write("name", name, dots[0], {"desktop": 62, "phone": 40}, 11)
