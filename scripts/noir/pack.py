"""Shared by the model scripts: ambient occlusion per point, and a small binary the site can load.

File: uint32 header length, JSON header, then per mesh int16 positions, int8 normals, uint8 occlusion, uint16/32 index.
"""
import json, math, struct
import bpy  # brings mathutils along
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def normals(v, f):
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def tree(meshes):
    vs, fs, o = [], [], 0
    for v, f in meshes:
        vs += v.tolist()
        fs += (f + o).tolist()
        o += len(v)
    return BVHTree.FromPolygons(vs, fs)


def occlusion(v, n, bvh, reach=0.25, rays=48, two_sided=False):
    """1 = open, 0 = closed in. Thin cloth counts only the side its normal shows."""
    g = (1 + 5 ** 0.5) / 2
    i = np.arange(rays)
    z = np.sqrt(1 - (i + 0.5) / rays)
    r = np.sqrt(1 - z * z)
    a = 2 * math.pi * i / g
    local = np.stack([r * np.cos(a), r * np.sin(a), z], 1)
    out = np.empty(len(v))
    for k, (p, m) in enumerate(zip(v, n)):
        t = np.cross(m, [0, 0, 1] if abs(m[2]) < 0.9 else [1, 0, 0])
        t /= np.linalg.norm(t)
        dirs = local @ np.stack([t, np.cross(m, t), m])
        o = Vector(p + m * 0.0015)
        s = 0.0
        for d in dirs:
            hit = bvh.ray_cast(o, Vector(d), reach)[3]
            s += 1.0 if hit is None else (hit / reach) ** 0.7 * 0.9
        out[k] = s / rays
    return out


def save(path, meshes):
    """meshes: name -> (v, f, ao). Blender's Z up becomes the site's Y up."""
    head, body = {}, b""
    for name, (v, f, ao) in meshes.items():
        n = normals(v, f)
        v, n = v[:, [0, 2, 1]] * [1, 1, -1], n[:, [0, 2, 1]] * [1, 1, -1]
        lo, hi = v.min(0), v.max(0)
        q = np.round((v - lo) / (hi - lo) * 65535 - 32768).astype("<i2")
        wide = len(v) > 65535
        parts = [q.tobytes(), np.round(n * 127).astype("i1").tobytes(), np.round(np.clip(ao, 0, 1) * 255).astype("u1").tobytes(), f.astype("<u4" if wide else "<u2").tobytes()]
        spots = []
        for part in parts:
            body += b"\0" * (-len(body) % 4)
            spots.append(len(body))
            body += part
        head[name] = dict(points=len(v), index=int(f.size), wide=wide, min=lo.round(5).tolist(), max=hi.round(5).tolist(), at=spots)
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as out:
        out.write(struct.pack("<I", len(text)) + text + body)
    print(path, {k: (h["points"], h["index"] // 3) for k, h in head.items()}, f"{(len(text) + len(body)) / 1024:.0f} KB")
