import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from "three";
import { random } from "@/three/motion";

/** One silhouette, cut into pieces by scripts/shadow-play/cut.py. Rings are flat lists of x, y; the first is the outline, the rest are holes. */
export type Cut = {
  size: [width: number, height: number];
  /** Where the red glass throws its spot: x, y, radius. */
  red: [number, number, number];
  desktop: number[][][];
  phone: number[][][];
};

/** Where a shadow lies on the wall (z = 0), and where the lamp has to be for it. */
export type Aim = {
  lamp: Vector3;
  /** Middle of the shadow and its size: world units per unit of the cut. */
  at: Vector2;
  scale: number;
  /** How far from the wall towards the lamp the pieces hang: 0 = on the wall, 1 = in the lamp. */
  range: [near: number, far: number];
  /** No piece may cover the shadow in the picture: how far each has to move along, in shadow widths and heights. */
  clear: number;
};

export type Piece = { rings: Vector2[][]; middle: Vector2; radius: number; share: number };

/** Plaster, wood, steel. Used by the material to pick the surface. */
const KINDS = [0, 0, 1, 2, 0, 1, 2, 0, 1];

/** Inside the outline and outside the holes. */
function within(point: Vector2, rings: Vector2[][]) {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = [ring[i], ring[j]];
      if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  return inside;
}

/**
 * Finds the depths. Every piece may sit anywhere on its own line to the lamp without
 * changing the shadow, so the order can be chosen freely: the one that tears neighbours
 * furthest apart wins.
 */
function spread(pieces: Piece[], aim: Aim, seed: number) {
  const next = random(seed);
  const n = pieces.length;
  const toLamp = new Vector2(aim.lamp.x - aim.at.x, aim.lamp.y - aim.at.y);
  const length = toLamp.length();
  const along = toLamp.clone().divideScalar(length);
  // The furthest edge of the shadow on the lamp's side; a piece is clear of the shadow once it is past it.
  const edge = Math.max(...pieces.map((p) => p.middle.clone().sub(aim.at).dot(along) + p.radius));
  const near = pieces.map((p) => {
    const start = p.middle.clone().sub(aim.at).dot(along) - p.radius;
    const share = ((edge - start) / (length - start)) * aim.clear;
    return Math.min(Math.max(aim.range[0], share), aim.range[1] - 0.1);
  });
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const gap = pieces[i].middle.distanceTo(pieces[j].middle);
      if (gap < (pieces[i].radius + pieces[j].radius) * 1.25) pairs.push([i, j, 1 / gap]);
    }
  let best: number[] = [];
  let top = -Infinity;
  for (let round = 0; round < 300; round++) {
    const shares = near.map((from) => from + (aim.range[1] - from) * next());
    const score = pairs.reduce((sum, [i, j, weight]) => sum + Math.min(Math.abs(shares[i] - shares[j]), 0.16) * weight, 0);
    if (score > top) [top, best] = [score, shares];
  }
  pieces.forEach((piece, i) => (piece.share = best[i]));
}

/**
 * The pieces as solids, merged into one geometry. Each is a slice of the pyramid between its
 * part of the shadow and the lamp, cut off by two crooked planes. That is why it can be thick
 * and tilted and still throw exactly its part: its sides run along the light.
 */
export function buildPieces(cut: number[][][], aim: Aim, seed: number) {
  const next = random(seed * 7919 + 13);
  const pieces = cut.map((rings): Piece => {
    const points = rings.map((ring) =>
      Array.from({ length: ring.length / 2 }, (_, i) => new Vector2(ring[i * 2], ring[i * 2 + 1]).multiplyScalar(aim.scale).add(aim.at)),
    );
    const middle = points[0].reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(points[0].length);
    return { rings: points, middle, radius: Math.max(...points[0].map((p) => p.distanceTo(middle))), share: 0 };
  });
  spread(pieces, aim, seed);

  const position: number[] = [];
  const normal: number[] = [];
  /** kind of surface, a random number per piece, 1 on the worn edges. */
  const look: number[] = [];
  const { lamp } = aim;
  const [a, ab, ac] = Array.from({ length: 3 }, () => new Vector3());

  pieces.forEach((piece, index) => {
    const kind = KINDS[index % KINDS.length];
    const own = next();
    const target = new Vector3(piece.middle.x, piece.middle.y, 0);
    const ray = target.clone().sub(lamp);
    const reach = ray.length();
    ray.divideScalar(reach);
    const radius = piece.radius * (1 - piece.share);

    /** A crooked plane through the middle line. Gives the distance from the lamp, as a share of the way to the wall. */
    const plane = (offset: number, tilt: number) => {
      const lean = new Vector3(next() - 0.5, next() - 0.5, next() - 0.5).cross(ray).normalize().multiplyScalar(Math.tan(tilt));
      const facing = ray.clone().add(lean);
      const from = facing.dot(ray) * ((1 - piece.share) * reach + offset);
      return (p: Vector2) => from / facing.dot(a.set(p.x, p.y, 0).sub(lamp));
    };
    const thick = Math.min(0.09 + 0.2 * next(), radius * 1.5 + 0.03);
    const front = plane(-thick / 2, 0.25 + 0.55 * next());
    const back = plane(thick / 2, 0.15 + 0.55 * next());
    const all = piece.rings.flat();
    // Where the two planes would cross, the piece keeps at least a thin edge.
    const least = 0.045 / reach;
    const push = Math.max(0, ...all.map((p) => least - (back(p) - front(p)))) / 2;
    const bevel = Math.min(0.016, radius * 0.12);
    const solid = (p: Vector2, share: number) => new Vector3(p.x, p.y, 0).sub(lamp).multiplyScalar(share).add(lamp);

    const triangle = (p: Vector3, q: Vector3, r: Vector3, worn: number) => {
      const face = ab.subVectors(q, p).cross(ac.subVectors(r, p));
      if (face.lengthSq() < 1e-14) return;
      face.normalize();
      for (const v of [p, q, r]) {
        position.push(v.x, v.y, v.z);
        normal.push(face.x, face.y, face.z);
        look.push(kind, own, worn);
      }
    };
    const quad = (p: Vector3, q: Vector3, r: Vector3, s: Vector3, worn: number) => {
      triangle(p, q, r, worn);
      triangle(p, r, s, worn);
    };

    // Outline anticlockwise, holes clockwise, seen from the lamp's side of the wall.
    const rings = piece.rings.map((ring, i) => (ShapeUtils.isClockWise(ring) === (i === 0) ? [...ring].reverse() : ring));
    const inner = rings.map((ring) =>
      ring.map((p, i) => {
        const before = ring[(i + ring.length - 1) % ring.length];
        const after = ring[(i + 1) % ring.length];
        const inward = new Vector2(before.y - p.y, p.x - before.x).normalize().add(new Vector2(p.y - after.y, after.x - p.x).normalize());
        const size = Math.max(inward.lengthSq(), 0.5);
        const width = bevel / (1 - piece.share);
        const room = Math.min(p.distanceTo(before), p.distanceTo(after)) * 0.8;
        const moved = inward.multiplyScalar(2 / size).clampLength(0, 2).multiplyScalar(Math.min(width, room)).add(p);
        // In a thin spot the bevel would come out on the other side and show in the shadow.
        return within(moved, rings) ? moved : p.clone();
      }),
    );
    const edge = bevel / reach;
    const f = (p: Vector2) => front(p) - push;
    const k = (p: Vector2) => back(p) + push;
    rings.forEach((ring, r) =>
      ring.forEach((p, i) => {
        const j = (i + 1) % ring.length;
        const [q, pi, qi] = [ring[j], inner[r][i], inner[r][j]];
        const [fp, fq, bp, bq] = [solid(p, f(p) + edge), solid(q, f(q) + edge), solid(p, k(p) - edge), solid(q, k(q) - edge)];
        quad(bp, bq, fq, fp, 0);
        quad(fp, fq, solid(qi, f(qi)), solid(pi, f(pi)), 1);
        quad(bq, bp, solid(pi, k(pi)), solid(qi, k(qi)), 1);
      }),
    );
    const flat = inner.flat();
    for (const [x, y, z] of ShapeUtils.triangulateShape(inner[0], inner.slice(1))) {
      const [p, q, r] = [flat[x], flat[y], flat[z]];
      triangle(solid(p, f(p)), solid(q, f(q)), solid(r, f(r)), 0);
      triangle(solid(r, k(r)), solid(q, k(q)), solid(p, k(p)), 0);
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("look", new Float32BufferAttribute(look, 3));
  const middles = pieces.map((p) => new Vector3(p.middle.x, p.middle.y, 0).lerp(lamp, p.share));
  return { geometry, middles };
}

/** A point of the cut, on the wall. */
export const onWall = (x: number, y: number, aim: Aim) => new Vector3(x * aim.scale + aim.at.x, y * aim.scale + aim.at.y, 0);
