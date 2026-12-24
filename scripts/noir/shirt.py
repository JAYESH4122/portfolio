"""Cuts a short-sleeved shirt, sews it, hangs it on its hanger and lets it fall. Run: python shirt.py <out.bin>"""
import sys
import bpy  # brings mathutils along
import numpy as np
from scipy.spatial import Delaunay, cKDTree
from matplotlib.path import Path as Outline
from cloth import Solid, drape, edges_of
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pack import normals, occlusion, save, tree

STEP = 0.0125
rng = np.random.default_rng(4)


def bezier(a, b, c, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * np.array(a) + 2 * t * (1 - t) * np.array(b) + t * t * np.array(c)


def line(pts):
    pts = np.array(pts, float)
    out = [pts[:1]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(np.linalg.norm(b - a) / STEP))
        out.append(a + (b - a) * (np.arange(1, n + 1) / n)[:, None])
    return np.concatenate(out)


# The right half, (x, z) in metres. Seams are shared by the front and the back.
NECK = 0.082
shoulder = line([[NECK, 0.0], [0.16, -0.026], [0.228, -0.054], [0.30, -0.118], [0.385, -0.205]])
cuff = line([[0.385, -0.205], [0.30, -0.325]])
under = line([[0.30, -0.325], [0.272, -0.268], [0.262, -0.262], [0.262, -0.29], [0.266, -0.50], [0.272, -0.70]])
hem = line(bezier([0.272, -0.70], [0.17, -0.745], [0.0, -0.74], 12))
necks = {-1: line(bezier([0, -0.092], [0.066, -0.088], [NECK, 0], 10)), 1: line(bezier([0, -0.020], [0.06, -0.018], [NECK, 0], 10))}
half_seams = [shoulder, under]

points, faces, seam = [], [], {}


def panel(side):
    half = np.concatenate([necks[side][:-1], shoulder[:-1], cuff[:-1], under[:-1], hem])
    mirrored = half[::-1] * [-1, 1]
    ring = np.concatenate([half, mirrored[1:-1]])
    outline = Outline(np.concatenate([ring, ring[:1]]))
    xs = np.arange(-0.4, 0.4, STEP)
    zs = np.arange(-0.76, 0.02, STEP * 0.866)
    grid = np.array([[x + (j % 2) * STEP / 2, z] for j, z in enumerate(zs) for x in xs])
    grid = grid[outline.contains_points(grid)]
    grid = grid[cKDTree(ring).query(grid)[0] > STEP * 0.62]
    flat = np.concatenate([ring, grid])
    tri = Delaunay(flat).simplices
    tri = tri[outline.contains_points(flat[tri].mean(1))]
    sewn = np.concatenate([np.concatenate([s, s * [-1, 1]]) for s in half_seams])
    near = cKDTree(sewn)
    far = near.query(flat)[0]
    ids = []
    for p, d in zip(flat, far):
        key = (round(p[0], 4), round(p[1], 4))
        if d < 1e-6 and key in seam:
            ids.append(seam[key])
            continue
        if d < 1e-6:
            seam[key] = len(points)
        ids.append(len(points))
        points.append([p[0], side * min(0.052, 0.62 * d ** 0.72), p[1]])
    a = np.array(ids)[tri]
    p = np.array(points)
    c = np.cross(p[a[:, 1]] - p[a[:, 0]], p[a[:, 2]] - p[a[:, 0]])[:, 1]
    a[c * side < 0] = a[c * side < 0][:, ::-1]
    faces.append(a)
    return np.array(ids[: len(necks[side]) - 1 + 1]), len(half), np.array(ids[: len(ring)])


ring_ids = {side: panel(side)[2] for side in (-1, 1)}
v = np.array(points)
v[:, 1] += rng.normal(0, 0.0012, len(v))
f = np.concatenate(faces)
print("pattern", len(v), len(f))

def tube(path, wide, high, sides=14):
    """A bar along a path in the x-z plane, with an oval section."""
    path = np.array(path)
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.stack([-t[:, 2], np.zeros(len(t)), t[:, 0]], 1)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ends = np.sin(np.linspace(0, np.pi, len(path))) ** 0.12
    ring = path[:, None] + (up[:, None] * np.sin(a)[None, :, None] * high + np.array([0, 1, 0]) * np.cos(a)[None, :, None] * wide) * np.maximum(ends, 0.02)[:, None, None]
    n = len(path)
    q = [[i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides] for i in range(n - 1) for j in range(sides)]
    return ring.reshape(-1, 3), np.array([[a, b, c] for a, b, c, d in q] + [[a, c, d] for a, b, c, d in q])


xs = np.linspace(-0.186, 0.186, 61)
arm = np.stack([xs, np.zeros_like(xs), -0.024 - 0.050 * (np.abs(xs) / 0.186) ** 1.25 + 0.016 * np.exp(-(xs / 0.035) ** 2)], 1)
bar = tube(arm, 0.011, 0.013)

# The bar as a distance field: how far from its middle line, less its thickness.
G = 0.004
axes = [np.arange(*k, G) for k in ((-0.26, 0.26), (-0.06, 0.06), (-0.12, 0.03))]
grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
line_points = np.stack([np.interp(np.linspace(-0.186, 0.186, 600), xs, arm[:, k]) for k in range(3)], 1)
phi = cKDTree(line_points).query(grid)[0] - 0.012
# The collar holds the shoulders where they meet the neck.
hold = np.where((np.abs(np.abs(v[:, 0]) - NECK) < 0.008) & (v[:, 2] > -0.008))[0]
flat_v = v.copy()
v, _ = drape(v, f, Solid(phi, [k[0] for k in axes], G), seconds=3.2, thick=0.007, grip=0.5, bend=3e-6, wind=(0.9, -2.2, 0), pins=hold)
# Iron out what is smaller than a fold.
ab = edges_of(f)
for _ in range(2):
    total, count = np.zeros_like(v), np.zeros(len(v))
    for i, j in ((0, 1), (1, 0)):
        np.add.at(total, ab[:, i], v[ab[:, j]])
        np.add.at(count, ab[:, i], 1)
    v += (total / count[:, None] - v) * 0.5
print("hung", v.min(0).round(3), v.max(0).round(3))

# --- Collar: a stand along the neck that folds over, longest at its two points in front.
front, back = ring_ids[-1], ring_ids[1]
n = len(necks[-1]) - 1
right = list(front[: n + 1])
left = [front[0]] + list(front[::-1][: n - 1]) + []
loop_front = v[np.array(right)]
nb = len(necks[1]) - 1
loop_back = v[np.array(list(back[: nb + 1]))]
half = lambda a: np.concatenate([a, []])
# Neck line from the middle of the front, over the right shoulder, to the middle of the back; then mirrored for the left.
right_line = np.concatenate([loop_front, loop_back[::-1][1:]])
lf = v[np.array([front[0]] + [front[-k] for k in range(1, n)] + [right[-1]])]
keys = {tuple(np.round(p, 4)): i for i, p in enumerate(points)}
flat = np.array(points)
other = lambda i: int(np.argmin(np.abs(flat - flat[i] * [-1, 1, 1]).sum(1) + (np.sign(flat[:, 1]) != np.sign(flat[i, 1])) * (abs(flat[i, 1]) > 1e-3)))
right_ids = right + list(back[: nb + 1])[::-1][1:]
left_line = v[[other(i) for i in right_ids]]
verts, tris = [], []
skin = BVHTree.FromPolygons(v.tolist(), f.tolist())
U = 44
for mirror, path in ((1, right_line), (-1, left_line)):
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    u = np.linspace(0, 1, U)
    p = np.stack([np.interp(u * d[-1], d, path[:, k]) for k in range(3)], 1)
    for _ in range(9):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    if mirror < 0:
        p[0], p[-1] = verts_first, verts_last
    else:
        verts_first, verts_last = p[0].copy(), p[-1].copy()
    centre = np.array([0, 0.01, 0])
    out = p - centre
    out[:, 2] = 0
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    # In front the collar lies on the chest, spreading to the side.
    k = np.clip(1 - u / 0.42, 0, 1)
    stand = 0.025 - 0.010 * k
    fall = 0.050 + 0.030 * np.exp(-((u - 0.06) / 0.13) ** 2) - 0.02 * np.exp(-(u / 0.03) ** 2)
    prof = [(0, 0, 0), (0.001, 0.4, 0), (0.0, 0.8, 0), (0.002, 1.0, 0), (0.006, 1.07, 0), (0.011, 1.02, 0.02), (0.014, 0.8, 0.12)]
    rows = [p + out * o + np.array([0, 0, 1]) * (stand * h)[:, None] for o, h, _ in prof]
    slope = np.array([0, 0, 0.0])
    for j in range(1, 8):
        w = j / 7
        side = np.array([mirror * 0.55, 0, 0]) * (k * w)[:, None] * fall[:, None]
        lay = out * (0.014 + 0.016 * w + 0.010 * k * w)[:, None]
        rows.append(p + lay + np.array([0, 0, 1]) * (stand * 0.8 * (1 - w) - (fall - stand * 0.8) * w + 0)[:, None] + side)
    o = len(verts)
    grid = np.stack(rows, 0)
    # The leaf lies on the cloth, however that has fallen.
    for row in grid[7:]:
        for q in row:
            way = -1 if q[1] < 0.012 else 1
            hit = skin.ray_cast(Vector((q[0], way * 0.5, q[2])), Vector((0, -way, 0)))[0]
            if hit is not None and (q[1] - hit.y) * way < 0.006:
                q[1] = hit.y + way * 0.006
    for _ in range(3):
        grid[8:-1, 1:-1] = (grid[7:-2, 1:-1] + grid[9:, 1:-1] + grid[8:-1, :-2] + grid[8:-1, 2:]) / 4
    verts += grid.reshape(-1, 3).tolist()
    for i in range(len(rows) - 1):
        for j in range(U - 1):
            a, b, c2, d2 = o + i * U + j, o + i * U + j + 1, o + (i + 1) * U + j + 1, o + (i + 1) * U + j
            tris += [[a, b, c2], [a, c2, d2]] if mirror > 0 else [[a, c2, b], [a, d2, c2]]
collar = (np.array(verts), np.array(tris))

# --- The strip with the buttons, lying on the front.
front_faces = f[: len(faces[0])]
skin = BVHTree.FromPolygons(v.tolist(), front_faces.tolist())
middle = right_line[0]
zs = np.linspace(middle[2] - 0.004, v[front_faces].reshape(-1, 3)[:, 2].min() + 0.052, 70)
rows, buttons = [], []
last = None
for z in zs:
    row = []
    for x in (-0.017, -0.0165, 0, 0.0165, 0.017):
        hit = skin.ray_cast(Vector((middle[0] + x, -0.5, z)), Vector((0, 1, 0)))[0]
        y = hit.y if hit else (last if last is not None else middle[1])
        last = y
        row.append([middle[0] + x, y - (0.0004 if abs(x) > 0.0168 else 0.0036), z])
    rows.append(row)
rows = np.array(rows)
for _ in range(4):
    rows[1:-1, :, 1] = (rows[:-2, :, 1] + 2 * rows[1:-1, :, 1] + rows[2:, :, 1]) / 4
strip_v = rows.reshape(-1, 3)
strip_f = []
for i in range(len(zs) - 1):
    for j in range(4):
        a = i * 5 + j
        strip_f += [[a, a + 5, a + 6], [a, a + 6, a + 1]]
strip = (strip_v, np.array(strip_f))
for k in np.linspace(4, 62, 6).astype(int):
    buttons.append((rows[k, 2] - [0, 0.0016, 0]).round(4).tolist())
print("buttons", [[b[0], b[2], -b[1]] for b in buttons])

bvh = tree([(v, f), collar, strip, bar])
made = {}
for name, (a, b) in {"shirt": (v, f), "collar": collar, "strip": strip, "hanger": bar}.items():
    made[name] = (a, b, occlusion(a, normals(a, b), bvh, 0.16))
save(sys.argv[1], made)
