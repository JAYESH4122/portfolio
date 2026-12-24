"""A small cloth solver (extended position based dynamics, many small steps). Solids are distance fields on a grid."""
import numpy as np
from numba import njit


class Solid:
    """phi: distance on a grid, negative inside."""

    def __init__(self, phi, origin, step):
        self.phi, self.origin, self.step = phi.astype(np.float32), np.array(origin, float), float(step)


def edges_of(tris):
    e = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), axis=1)
    return np.unique(e, axis=0)


def bends_of(tris):
    seen, out = {}, []
    for a, b, c in tris:
        for p, q, r in ((a, b, c), (b, c, a), (c, a, b)):
            k = (min(p, q), max(p, q))
            if k in seen:
                out.append((seen[k], r))
            else:
                seen[k] = r
    return np.array(out)


@njit(cache=True)
def sample(phi, o, h, p):
    x, y, z = (p[0] - o[0]) / h, (p[1] - o[1]) / h, (p[2] - o[2]) / h
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
    if i < 0 or j < 0 or k < 0 or i >= phi.shape[0] - 1 or j >= phi.shape[1] - 1 or k >= phi.shape[2] - 1:
        return 1.0
    a, b, c = x - i, y - j, z - k
    v = 0.0
    for di in (0, 1):
        for dj in (0, 1):
            for dk in (0, 1):
                v += phi[i + di, j + dj, k + dk] * (a if di else 1 - a) * (b if dj else 1 - b) * (c if dk else 1 - c)
    return v


@njit(cache=True)
def pairs_near(x, rest, reach, apart, cap):
    lo = np.array([x[:, 0].min(), x[:, 1].min(), x[:, 2].min()])
    cell = np.floor((x - lo) / reach).astype(np.int64)
    n = cell.max() + 3
    key = (cell[:, 0] + 1) * n * n + (cell[:, 1] + 1) * n + cell[:, 2] + 1
    order = np.argsort(key)
    sort = key[order]
    out = np.empty((cap, 2), np.int64)
    m = 0
    for ii in range(len(order)):
        i = order[ii]
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    k = key[i] + dx * n * n + dy * n + dz
                    s = np.searchsorted(sort, k)
                    while s < len(sort) and sort[s] == k:
                        j = order[s]
                        if j > i:
                            d = x[i] - x[j]
                            if d[0] ** 2 + d[1] ** 2 + d[2] ** 2 < reach * reach:
                                r = rest[i] - rest[j]
                                if r[0] ** 2 + r[1] ** 2 + r[2] ** 2 > apart * apart and m < cap:
                                    out[m, 0] = i
                                    out[m, 1] = j
                                    m += 1
                        s += 1
    return out[:m]


@njit(cache=True)
def run(x, v, w, rest, links, length, soft, phi, o, h, floor, thick, grip, steps, dt, air, wind, pull_to, pull, seed):
    apart = thick * 2.6
    near = np.empty((0, 2), np.int64)
    old = x.copy()
    for step in range(steps):
        gust = wind * max(0.0, 1.0 - step / (steps * 0.45)) * (1 + 0.6 * np.sin(step * dt * 9.0))
        for i in range(len(x)):
            if w[i] == 0:
                old[i] = x[i]
                continue
            v[i, 2] -= 9.81 * dt
            for k in range(3):
                v[i, k] = (v[i, k] + gust[k] * dt * (0.6 + 0.4 * np.sin(rest[i, 0] * 23 + rest[i, 2] * 17))) * air
                old[i, k] = x[i, k]
                x[i, k] += v[i, k] * dt
        for i in range(len(pull)):
            t = min(1.0, step / (steps * 0.75))
            t = t * t * (3 - 2 * t)
            for k in range(3):
                x[pull[i], k] = pull_to[i, 0, k] + (pull_to[i, 1, k] - pull_to[i, 0, k]) * t
        for c in range(len(links)):
            i, j = links[c, 0], links[c, 1]
            d = x[i] - x[j]
            far = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) + 1e-12
            total = w[i] + w[j]
            if total == 0:
                continue
            move = (far - length[c]) / (total + soft[c] / (dt * dt)) / far
            for k in range(3):
                x[i, k] -= move * w[i] * d[k]
                x[j, k] += move * w[j] * d[k]
        if step % 6 == 0:
            near = pairs_near(x, rest, thick * 2.2, apart, 400000)
        for c in range(len(near)):
            i, j = near[c, 0], near[c, 1]
            d = x[i] - x[j]
            far = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) + 1e-12
            if far < thick and w[i] + w[j] > 0:
                move = 0.5 * (far - thick) / far
                for k in range(3):
                    x[i, k] -= move * d[k] * (1 if w[i] else 0)
                    x[j, k] += move * d[k] * (1 if w[j] else 0)
        for i in range(len(x)):
            if w[i] == 0:
                continue
            gap = sample(phi, o, h, x[i]) - thick * 0.6
            push = np.zeros(3)
            if gap < 0:
                for k in range(3):
                    e = np.zeros(3)
                    e[k] = h
                    push[k] = sample(phi, o, h, x[i] + e) - sample(phi, o, h, x[i] - e)
                far = np.sqrt((push ** 2).sum()) + 1e-9
                push /= far
            elif x[i, 2] < floor + thick * 0.6:
                gap = x[i, 2] - floor - thick * 0.6
                push[2] = 1
            else:
                continue
            for k in range(3):
                x[i, k] -= gap * push[k]
            slip = x[i] - old[i]
            along = (slip * push).sum()
            slip = slip - along * push
            far = np.sqrt((slip ** 2).sum()) + 1e-12
            hold = min(1.0, grip * -gap / far)
            for k in range(3):
                x[i, k] -= slip[k] * hold
        for i in range(len(x)):
            for k in range(3):
                v[i, k] = (x[i, k] - old[i, k]) / dt
    return x, v


def drape(x, tris, solid, floor=-9.0, seconds=2.5, thick=0.006, grip=0.4, bend=2e-5, stretch=1e-8, wind=(0, 0, 0), pins=(), pull=None, sub=1200, rest=None, v=None):
    x = np.array(x, float)
    rest = x.copy() if rest is None else np.array(rest, float)
    e, b = edges_of(tris), bends_of(tris)
    links = np.concatenate([e, b])
    length = np.linalg.norm(rest[links[:, 0]] - rest[links[:, 1]], axis=1)
    soft = np.concatenate([np.full(len(e), stretch), np.full(len(b), bend)])
    order = np.random.default_rng(1).permutation(len(links))
    w = np.ones(len(x))
    w[list(pins)] = 0
    ids, path = (np.empty(0, int), np.empty((0, 2, 3))) if pull is None else (np.array(pull[0]), np.array(pull[1], float))
    w[ids] = 0
    v = np.zeros_like(x) if v is None else v
    return run(x, v, w, rest, links[order], length[order], soft[order], solid.phi, solid.origin, solid.step, floor, thick, grip, int(seconds * sub), 1 / sub, 0.9985, np.array(wind, float), path, ids, 1)
