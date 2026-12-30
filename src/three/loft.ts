import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { smoothEdges } from "./smooth-edges";

/** A corner of an outline, counter-clockwise, and the way it moves when the outline shrinks. */
export type Corner = [x: number, y: number, inX: number, inY: number];
/** One level of a solid: how far the outline has shrunk, how high it is, and how round its corners are. */
export type Level = [inset: number, z: number, round: number];

const ARC = 6;

/** The outline at one level. Always the same number of points, so two levels can be joined. */
export function outlineAt(corners: Corner[], inset: number, round: number) {
  const points = corners.map(([x, y, inX, inY]) => new Vector2(x + inX * inset, y + inY * inset));
  return points.flatMap((point, i) => {
    const [before, after] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]];
    const reach = (to: Vector2) => {
      const way = to.clone().sub(point);
      return way.setLength(Math.min(round, way.length() * 0.48)).add(point);
    };
    const [a, b] = [reach(before), reach(after)];
    return Array.from({ length: ARC + 1 }, (_, k) => {
      const t = k / ARC;
      return new Vector2(
        (1 - t) ** 2 * a.x + 2 * t * (1 - t) * point.x + t * t * b.x,
        (1 - t) ** 2 * a.y + 2 * t * (1 - t) * point.y + t * t * b.y,
      );
    });
  });
}

/** A solid from an outline and its levels, from the back to the front. */
export function loft(corners: Corner[], levels: Level[]) {
  const rings = levels.map(([inset, z, round]) => ({ z, points: outlineAt(corners, inset, round) }));
  const position: number[] = [];
  const add = (ring: (typeof rings)[number], i: number) => position.push(ring.points[i].x, ring.points[i].y, ring.z);
  for (let k = 1; k < rings.length; k++) {
    const [low, high] = [rings[k - 1], rings[k]];
    const count = low.points.length;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      add(low, i); add(low, j); add(high, j);
      add(low, i); add(high, j); add(high, i);
    }
  }
  const [back, front] = [rings[0], rings[rings.length - 1]];
  for (const [a, b, c] of ShapeUtils.triangulateShape(front.points, [])) [a, b, c].forEach((i) => add(front, i));
  for (const [a, b, c] of ShapeUtils.triangulateShape(back.points, [])) [c, b, a].forEach((i) => add(back, i));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  const uv = Array.from({ length: position.length / 3 }, (_, i) => [position[i * 3] + position[i * 3 + 2] * 0.4, position[i * 3 + 1] + position[i * 3 + 2] * 0.4]);
  geometry.setAttribute("uv", new Float32BufferAttribute(uv.flat(), 2));
  smoothEdges(geometry, 0.62);
  return geometry;
}

/** A rectangle as an outline, around its centre. */
export const block = (width: number, height: number, x = 0, y = 0): Corner[] => [
  [x - width / 2, y - height / 2, 1, 1], [x + width / 2, y - height / 2, -1, 1], [x + width / 2, y + height / 2, -1, -1], [x - width / 2, y + height / 2, 1, -1],
];
