import { ExtrudeGeometry, ShapePath } from "three";
import glyphs from "./glyphs.json";
import { EMBOLDEN, type Char } from "./layout";

/** Extruded letter, cap height 1, centred on x, front face at z = 0. */
export function createLetterGeometry(char: Char, depth: number): ExtrudeGeometry {
  const { left, right, path } = glyphs[char];
  const outline = new ShapePath();
  for (const [op, ...n] of path as [string, ...number[]][]) {
    if (op === "M") outline.moveTo(n[0], n[1]);
    else if (op === "L") outline.lineTo(n[0], n[1]);
    else if (op === "Q") outline.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    else if (op === "C") outline.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }

  const bevel = 0.006;
  const geometry = new ExtrudeGeometry(outline.toShapes(false), {
    depth: depth - 2 * bevel,
    curveSegments: 20,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: EMBOLDEN - bevel,
    bevelSegments: 2,
  });
  geometry.translate(-(left + right) / 2, 0, -depth + bevel);
  return geometry;
}
