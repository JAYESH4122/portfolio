import type { Letter } from "./letters";

/** A small rectangle of a letter, relative to the letter's centre. */
export type Cell = { x: number; y: number; w: number; h: number };

/** The parts of a letter that a level line at `y` runs through, from left to right. */
function strokes(rings: { x: number; y: number }[][], y: number) {
  const cuts: number[] = [];
  for (const ring of rings) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [from, to] = [a.y - y, b.y - y];
      if (from > 0 !== to > 0) cuts.push(a.x + ((b.x - a.x) * from) / (from - to));
    });
  }
  cuts.sort((a, b) => a - b);
  return Array.from({ length: cuts.length >> 1 }, (_, i) => [cuts[i * 2], cuts[i * 2 + 1]]);
}

/** Cuts a letter into pixels of about `size`. Row by row they fill its strokes exactly, so together they are the letter. */
export function pixelate({ shapes, centre, height }: Letter, size: number): Cell[] {
  const rings = shapes.flatMap((shape) =>
    [shape.getPoints(10), ...shape.getPointsHoles(10)].map((ring) => ring.map(({ x, y }) => ({ x: x - centre[0], y: y - centre[1] }))),
  );
  const rows = Math.max(3, Math.round(height / size));
  const h = height / rows;
  return Array.from({ length: rows }, (_, row) => {
    const y = -height / 2 + (row + 0.5) * h;
    return strokes(rings, y).flatMap(([left, right]) => {
      const count = Math.max(1, Math.round((right - left) / size));
      const w = (right - left) / count;
      return Array.from({ length: count }, (__, i) => ({ x: left + (i + 0.5) * w, y, w, h }));
    });
  }).flat();
}
