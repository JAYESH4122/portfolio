import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

/** A corner of a turned profile: radius, height, and how far it is rounded off. */
export type Corner = [r: number, y: number, round?: number];

type LatheOptions = {
  segments: number;
  /** Longest profile step. Small steps are only needed where `relief` adds detail. */
  step?: number;
  /** Radial offset, for reeds, knurls and rifling. */
  relief?: (angle: number, r: number, y: number) => number;
  /** 0 = clean metal, 1 = dark recess. */
  dirt?: (r: number, y: number) => number;
  /** Texture repeats per unit of length. */
  density?: number;
};

/** Turns corners into a dense outline with real rounded edges, which is what catches the light. */
function outline(corners: Corner[], step: number) {
  const points: [number, number][] = [];
  const push = (r: number, y: number) => {
    const last = points[points.length - 1];
    if (last) {
      const length = Math.hypot(r - last[0], y - last[1]);
      if (length < 1e-5) return;
      const pieces = Math.ceil(length / step);
      for (let i = 1; i < pieces; i++) {
        points.push([last[0] + ((r - last[0]) * i) / pieces, last[1] + ((y - last[1]) * i) / pieces]);
      }
    }
    points.push([r, y]);
  };

  corners.forEach(([r, y, round = 0], i) => {
    const before = corners[i - 1];
    const after = corners[i + 1];
    if (!round || !before || !after) return push(r, y);
    const toBefore = [before[0] - r, before[1] - y];
    const toAfter = [after[0] - r, after[1] - y];
    const a = Math.hypot(toBefore[0], toBefore[1]);
    const b = Math.hypot(toAfter[0], toAfter[1]);
    const cut = Math.min(round, a * 0.49, b * 0.49);
    const p0 = [r + (toBefore[0] / a) * cut, y + (toBefore[1] / a) * cut];
    const p1 = [r + (toAfter[0] / b) * cut, y + (toAfter[1] / b) * cut];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const u = 1 - t;
      push(u * u * p0[0] + 2 * u * t * r + t * t * p1[0], u * u * p0[1] + 2 * u * t * y + t * t * p1[1]);
    }
  });
  return points;
}

/**
 * Like THREE.LatheGeometry, plus relief, vertex dirt, normals that follow the
 * relief, and flat texture mapping on end faces so scratches don't pinch.
 * Profiles run from the bottom centre outwards and up.
 */
export function lathe(corners: Corner[], options: LatheOptions) {
  const { segments, step = 0.2, relief, dirt, density = 0.5 } = options;
  const points = outline(corners, step);
  const columns = segments + 1;
  const count = points.length;

  const grid: Vector3[] = [];
  for (const [r, y] of points) {
    for (let j = 0; j < columns; j++) {
      const angle = ((j % segments) / segments) * Math.PI * 2;
      const radius = r > 0 && relief ? r + relief(angle, r, y) : r;
      grid.push(new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
  }
  const at = (i: number, j: number) => grid[i * columns + ((j + segments) % segments)];

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const along = new Vector3();
  const around = new Vector3();
  const n = new Vector3();

  const ring = (i: number, flat: boolean, length: number) => {
    const [r, y] = points[i];
    const before = Math.max(i - 1, 0);
    const after = Math.min(i + 1, count - 1);
    const shade = 1 - (dirt ? dirt(r, y) : 0);
    for (let j = 0; j < columns; j++) {
      const p = at(i, j);
      along.subVectors(at(after, j), at(before, j));
      around.subVectors(at(i, j + 1), at(i, j - 1));
      n.crossVectors(along, around);
      if (r < 1e-4 || n.lengthSq() < 1e-16) n.set(0, points[after][0] > points[before][0] ? -1 : 1, 0);
      n.normalize();
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      if (flat) uv.push(p.x * density, p.z * density);
      else uv.push((j / segments) * Math.max(1, Math.round(Math.PI * density * 2)), length * density);
      color.push(shade, shade * shade ** 0.12, shade * shade ** 0.3);
    }
  };

  let length = 0;
  let previousFlat: boolean | null = null;
  let row = -1;
  const isFlat = (i: number) => {
    const [r0, y0] = points[i];
    const [r1, y1] = points[Math.min(i + 1, count - 1)];
    return Math.abs(r1 - r0) > Math.abs(y1 - y0) * 1.2;
  };
  for (let i = 0; i < count; i++) {
    if (i > 0) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const flat: boolean = i < count - 1 ? isFlat(i) : previousFlat!;
    if (previousFlat !== null) {
      ring(i, previousFlat, length);
      row++;
      for (let j = 0; j < segments; j++) {
        const a = (row - 1) * columns + j;
        const b = row * columns + j;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    if (previousFlat === null || flat !== previousFlat) {
      ring(i, flat, length);
      row++;
    }
    previousFlat = flat;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}
