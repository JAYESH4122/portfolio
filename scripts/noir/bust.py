"""A plaster bust and the cloth over it. Run: python bust.py <mpfb2 data folder> <veil|bare> <seed> <out.npz>

The head starts from the MakeHuman base mesh, which is in the public domain (CC0).
"""
import gzip, math, sys
from pathlib import Path
import bpy
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage import measure
from cloth import Solid, drape

data, kind, seed, out = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3]), sys.argv[4]
rng = np.random.default_rng(seed)
v, body, eyes, group = [], [], [], ""
for row in (data / "3dobjs/base.obj").read_text().splitlines():
    p = row.split()
    if not p:
        continue
    if p[0] == "v":
        v.append([float(x) for x in p[1:4]])
    elif p[0] == "g":
        group = p[1]
    elif p[0] == "f" and group in ("body", "helper-l-eye", "helper-r-eye"):
        (body if group == "body" else eyes).append([int(x.split("/")[0]) - 1 for x in p[1:]])
v = np.array(v)


def shape(name, weight):
    for row in gzip.open(data / "targets" / f"{name}.target.gz", "rt"):
        p = row.split()
        if len(p) == 4 and p[0][0] != "#":
            v[int(p[0])] += weight * np.array([float(x) for x in p[1:]])


# An even mix of everybody, so it is nobody.
for origin in ("african", "asian", "caucasian"):
    shape(f"macrodetails/{origin}-male-young", 1 / 3)
shape("macrodetails/universal-male-young-averagemuscle-averageweight", 1)
shape("head/head-oval", 0.4)
v = v[:, [0, 2, 1]] * [0.1, -0.1, 0.1]
used = np.unique(np.concatenate([np.ravel(q) for q in eyes]))
eye = v[used].mean(0)
v[:, 2] -= eye[2]
eyes_of = []
for sign in (-1, 1):
    ball = v[[i for i in used if v[i][0] * sign > 0]]
    centre = (ball.min(0) + ball.max(0)) / 2
    eyes_of.append([*centre, (ball.max(0) - ball.min(0))[0] / 2])
print("eyes", np.round(eyes_of, 4))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def add(name, v, f):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([list(map(float, p)) for p in v], [], [list(map(int, p)) for p in f])
    mesh.validate()
    item = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(item)
    return item


def apply(item):
    bpy.context.view_layer.objects.active = item
    for modifier in list(item.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def read(item):
    item = item.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = item.to_mesh()
    mesh.calc_loop_triangles()
    a = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", a)
    t = np.empty(len(mesh.loop_triangles) * 3, int)
    mesh.loop_triangles.foreach_get("vertices", t)
    return a.reshape(-1, 3), t.reshape(-1, 3)


keep = [q for q in body if all(-0.60 < v[i][2] and abs(v[i][0]) < 0.30 for i in q)]
skin = add("skin", v, keep)
fine = skin.modifiers.new("s", "SUBSURF")
fine.levels = 2
p, t = read(skin)
bpy.data.objects.remove(skin)

# The skin becomes a solid: distance to it, negative inside. Then it is cut and cast in one piece.
STEP = 0.0026
spread = [np.array(k) / 6 for k in ((2, 2, 2), (4, 1, 1), (1, 4, 1), (1, 1, 4))]
spots = np.concatenate([(p[t] * k[None, :, None]).sum(1) for k in spread])
face_n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
face_n /= np.maximum(np.linalg.norm(face_n, axis=1, keepdims=True), 1e-12)
axes = [np.arange(lo, hi, STEP) for lo, hi in ((-0.186, 0.186), (p[:, 1].min() - 0.02, p[:, 1].max() + 0.02), (-0.42, p[:, 2].max() + 0.02))]
grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
far, near = cKDTree(spots).query(grid.reshape(-1, 3), distance_upper_bound=0.012, workers=2)
hit = np.isfinite(far)
side = np.ones(len(far))
q = grid.reshape(-1, 3)[hit]
k = near[hit]
side[hit] = np.sign(((q - spots[k]) * face_n[k % len(t)]).sum(1))
phi = (np.where(hit, far, 0.012) * side).reshape(grid.shape[:3])
wall = np.where(hit, far, 1).reshape(phi.shape) < STEP * 1.1
open_air, _ = ndimage.label(~wall)
air = open_air == open_air[0, 0, -1]
inside = ~air & ~wall
phi[inside] = -np.abs(phi[inside])
phi[air] = np.abs(phi[air])
for who in eyes_of:
    phi = np.minimum(phi, np.linalg.norm(grid - who[:3], axis=-1) - who[3])
# The classic cut: round under the chest, straight past the shoulders.
cut = np.linalg.norm((grid - [0, 0.0, -0.05]) / [0.172, 0.30, 0.345], axis=-1)
phi = np.maximum(phi, (cut - 1) * 0.172)
phi = ndimage.gaussian_filter(phi, 0.55)
a, t, _, _ = measure.marching_cubes(phi, 0.0, spacing=(STEP,) * 3)
a += [axis[0] for axis in axes]
t = t[:, ::-1]
parts = measure.label(phi < 0)
bust = add("bust", a, t)
less = bust.modifiers.new("d", "DECIMATE")
less.ratio = min(1, 17000 / len(t))
apply(bust)
a, t = read(bust)
low, top = a[:, 2].min(), a[:, 2].max()
# Outside is outside: a solid has a positive volume.
if (np.cross(a[t[:, 0]], a[t[:, 1]]) * a[t[:, 2]]).sum() < 0:
    t = t[:, ::-1]
print("bust", len(a), len(t), a.min(0).round(3), a.max(0).round(3), "pieces", parts.max())

# The foot it stands on.
middle = a[a[:, 2] < low + 0.05].mean(0)
prof = [(0, 0.03), (0.034, 0.03), (0.036, -0.02), (0.030, -0.045), (0.034, -0.062), (0.052, -0.070), (0.056, -0.078), (0.056, -0.084), (0.085, -0.088), (0.088, -0.092), (0.088, -0.116), (0.0, -0.116)]
S = 48
rows = np.array([[[r * math.cos(k / S * 2 * math.pi) + middle[0], r * math.sin(k / S * 2 * math.pi) + middle[1], low + z] for k in range(S)] for r, z in prof])
foot_v = rows.reshape(-1, 3)
foot_f = np.array([q for i in range(len(prof) - 1) for k in range(S) for q in ([i * S + k, i * S + (k + 1) % S, (i + 1) * S + k], [i * S + (k + 1) % S, (i + 1) * S + (k + 1) % S, (i + 1) * S + k])])
foot_f = foot_f[:, ::-1]
floor = low - 0.116

stages = {}
if kind != "alone":
    # Everything the cloth can touch, as one distance field.
    G = 0.005
    axes = [np.arange(lo, hi, G) for lo, hi in ((-0.22, 0.22), (a[:, 1].min() - 0.06, a[:, 1].max() + 0.06), (floor - 0.01, top + 0.04))]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    if (np.cross(foot_v[foot_f[:, 0]], foot_v[foot_f[:, 1]]) * foot_v[foot_f[:, 2]]).sum() < 0:
        foot_f = foot_f[:, ::-1]
    parts = [(a, t), (foot_v, foot_f)]
    spots = np.concatenate([(q[s] * k[None, :, None]).sum(1) for q, s in parts for k in spread])
    way = np.concatenate([np.cross(q[s[:, 1]] - q[s[:, 0]], q[s[:, 2]] - q[s[:, 0]]) for q, s in parts for k in spread])
    far, near = cKDTree(spots).query(grid.reshape(-1, 3), workers=2)
    phi = (far * np.sign(((grid.reshape(-1, 3) - spots[near]) * way[near]).sum(1))).reshape(grid.shape[:3])
    solid = Solid(phi, [k[0] for k in axes], G)
    N = 104
    size = 0.84
    g = np.linspace(-size / 2, size / 2, N)
    xx, yy = np.meshgrid(g, g)
    crown = a[a[:, 2] > top - 0.05].mean(0)
    turn = rng.uniform(0.25, 1.1) if kind == "veil" else 0.0
    x = xx * math.cos(turn) - yy * math.sin(turn) + crown[0] + rng.uniform(-0.03, 0.03) * (kind == "veil")
    y = xx * math.sin(turn) + yy * math.cos(turn) + crown[1] + (rng.uniform(-0.03, 0.03) if kind == "veil" else 0.06)
    sheet = np.stack([x, y, top + 0.012 + rng.normal(0, 0.001, x.shape)], -1).reshape(-1, 3)
    tris = []
    for j in range(N - 1):
        for i in range(N - 1):
            p, q, r, o = j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i
            tris += [[p, q, r], [p, r, o]] if (i + j) % 2 else [[p, q, o], [q, r, o]]
    tris = np.array(tris)
    w, speed = drape(sheet, tris, solid, floor=floor, seconds=1.6, thick=0.0075, grip=0.35, bend=2e-6, sub=900)
    if kind == "bare":
        # Two hands behind the shoulders take the hem and draw the cloth back, off the face and down.
        STAGES = 12
        stages["covered"] = w.copy()
        ids = [(N - 1) * N + i for i in range(N // 2 - 30, N // 2 + 30)]
        end = np.array([[(i % N - N / 2) * 0.0042, a[:, 1].max() + 0.05, floor + 0.05] for i in ids])
        path = np.stack([w[ids], end], 1)
        for k in range(STAGES):
            share = lambda s: path[:, :1] + (path[:, 1:] - path[:, :1]) * s
            w, speed = drape(w, tris, solid, floor=floor, seconds=2.4 / STAGES, thick=0.0075, grip=0.12, bend=2e-6, sub=900, rest=sheet, v=speed, pull=(ids, np.concatenate([share(k / STAGES), share((k + 1) / STAGES)], 1)))
            stages[f"s{k}"] = w.copy()
        w, speed = drape(w, tris, solid, floor=floor, seconds=0.8, thick=0.0075, grip=0.3, bend=2e-6, sub=900, rest=sheet, v=speed)
    print(kind, "cloth", w.min(0).round(3), w.max(0).round(3), "floor", round(floor, 3))
    np.savez(out, bust=a, bust_f=t, foot=foot_v, foot_f=foot_f, veil=w, veil_f=tris, floor=floor, **stages)
