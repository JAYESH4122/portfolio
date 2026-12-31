import { ExtrudeGeometry, Mesh, ShapePath, type BufferGeometry, type Material, type Shape } from "three";
import font from "./anton.json";
import { smoothEdges } from "./smooth-edges";

type Glyph = { w: number; d: string };
const glyphs = font.glyphs as Record<string, Glyph>;

/** One glyph as shapes, in CSS pixels: x from the left of its box, y up from the baseline. */
export function glyphShapes(char: string, sx: number, sy: number): Shape[] {
  const path = new ShapePath();
  const t = glyphs[char].d.split(" ");
  for (let i = 0; i < t.length; ) {
    const n = (k: number) => Number(t[i + k]) * (k % 2 ? sx : sy);
    if (t[i] === "M") { path.moveTo(n(1), n(2)); i += 3; }
    else if (t[i] === "L") { path.lineTo(n(1), n(2)); i += 3; }
    else if (t[i] === "Q") { path.quadraticCurveTo(n(1), n(2), n(3), n(4)); i += 5; }
    else i++;
  }
  return path.toShapes(false);
}

export type LetterBox = { char: string; left: number; top: number; width: number; height: number };

/** Reads where the browser put every letter of a heading, including kerning, spacing and stretch. */
export function measureLetters(heading: HTMLElement): LetterBox[] {
  const boxes: LetterBox[] = [];
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!;
    for (let i = 0; i < text.length; i++) {
      const char = text[i].toUpperCase();
      if (!glyphs[char]) continue;
      range.setStart(walker.currentNode, i);
      range.setEnd(walker.currentNode, i + 1);
      const { left, top, width, height } = range.getBoundingClientRect();
      boxes.push({ char, left, top, width, height });
    }
  }
  return boxes;
}

/** Baseline and scale of a letter: its box is always ascent + descent tall. */
export function letterFit(box: LetterBox, fontSize: number) {
  const sy = box.height / (font.ascent - font.descent);
  return { sx: fontSize / font.upm, sy, baseline: box.top + font.ascent * sy };
}

/** The ink of a letter on screen: its centre and size, without the space around it. */
export function inkBox(box: LetterBox, fontSize: number) {
  const { sx, sy, baseline } = letterFit(box, fontSize);
  const points = glyphShapes(box.char, sx, sy).flatMap((shape) => shape.getPoints());
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: box.left + (left + right) / 2, y: baseline - (low + high) / 2, width: right - left, height: high - low };
}

/** Solid letter, centred on its ink so it can turn in place. The front face is at z = 0, the body goes back. */
export function createLetter(box: LetterBox, fontSize: number, depth: number, material: Material) {
  const { sx, sy, baseline } = letterFit(box, fontSize);
  const shapes = glyphShapes(box.char, sx, sy);
  const bevel = Math.min(1.1, depth * 0.1);
  const geometry: BufferGeometry = new ExtrudeGeometry(shapes, {
    depth: depth - bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geometry.translate(0, 0, -depth);
  smoothEdges(geometry, 0.5);
  geometry.computeBoundingBox();
  const b = geometry.boundingBox!;
  const centre = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2];
  geometry.translate(-centre[0], -centre[1], 0);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return {
    mesh,
    shapes,
    /** Page position of the centre. */
    x: box.left + centre[0],
    y: baseline - centre[1],
    width: b.max.x - b.min.x,
    height: b.max.y - b.min.y,
    centre,
  };
}

export type Letter = ReturnType<typeof createLetter>;
