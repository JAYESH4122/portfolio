import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Mesh, ShapePath, type Material, type Shape } from "three";
import font from "./anton.json";
import { random } from "./motion";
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

type Point = [number, number];

/** Cuts a letter into clean pieces, smallest near `hit` (relative to the letter's centre). */
export function shatter(letter: Letter, depth: number, hit: Point, count: number) {
  const rand = random(77);
  const { width: w, height: h } = letter;
  const sites: Point[] = Array.from({ length: count }, (_, i) => {
    const near = i < count * 0.5 ? 0.22 : 1;
    return [
      Math.max(-w / 2, Math.min(w / 2, hit[0] * (near < 1 ? 1 : 0) + (rand() - 0.5) * w * 1.1)),
      Math.max(-h / 2, Math.min(h / 2, hit[1] * (near < 1 ? 1 : 0) + (rand() - 0.5) * h * near)),
    ];
  });
  // Flat triangles of the front face, each clipped against every cell.
  const flat = new ExtrudeGeometry(letter.shapes, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  flat.translate(-letter.centre[0], -letter.centre[1], 0);
  const p = flat.getAttribute("position");
  const caps: Point[][] = [];
  const outline: [Point, Point][] = [];
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    if (v.every((q) => q[2] > 0.5)) caps.push(v.map((q): Point => [q[0], q[1]]));
    else if (!v.every((q) => q[2] < 0.5)) {
      const front = v.filter((q) => q[2] > 0.5);
      if (front.length === 2) outline.push([[front[0][0], front[0][1]], [front[1][0], front[1][1]]]);
    }
  }
  const clip = (poly: Point[], a: Point, b: Point) => {
    const nx = b[0] - a[0], ny = b[1] - a[1];
    const limit = (b[0] ** 2 + b[1] ** 2 - a[0] ** 2 - a[1] ** 2) / 2;
    const side = (q: Point) => q[0] * nx + q[1] * ny - limit;
    const out: Point[] = [];
    poly.forEach((q, i) => {
      const r = poly[(i + 1) % poly.length];
      const sq = side(q), sr = side(r);
      if (sq <= 0) out.push(q);
      if (sq < 0 !== sr < 0) {
        const t = sq / (sq - sr);
        out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]);
      }
    });
    return out;
  };
  const pieces: { geometry: BufferGeometry; x: number; y: number; size: number }[] = [];
  sites.forEach((site, i) => {
    const position: number[] = [];
    let area = 0, cx = 0, cy = 0;
    const polys: Point[][] = [];
    for (const cap of caps) {
      let poly = cap;
      sites.forEach((other, j) => j !== i && poly.length && (poly = clip(poly, site, other)));
      if (poly.length < 3) continue;
      polys.push(poly);
      for (let k = 1; k < poly.length - 1; k++) {
        const [a, b, c] = [poly[0], poly[k], poly[k + 1]];
        const s = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
        area += s;
        cx += (s * (a[0] + b[0] + c[0])) / 3;
        cy += (s * (a[1] + b[1] + c[1])) / 3;
      }
    }
    if (area < 1) return;
    cx /= area;
    cy /= area;
    const edges = new Map<string, [Point, Point]>();
    const key = (q: Point) => `${Math.round(q[0] * 20)},${Math.round(q[1] * 20)}`;
    for (const poly of polys) {
      const area2 = poly.reduce((s, q, k) => { const r = poly[(k + 1) % poly.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
      const ring = area2 > 0 ? poly : [...poly].reverse();
      for (let k = 1; k < ring.length - 1; k++) {
        for (const q of [ring[0], ring[k], ring[k + 1]]) position.push(q[0] - cx, q[1] - cy, depth / 2);
        for (const q of [ring[0], ring[k + 1], ring[k]]) position.push(q[0] - cx, q[1] - cy, -depth / 2);
      }
      // Edges shared by two triangles are inside the piece and need no wall.
      ring.forEach((q, k) => {
        const r = ring[(k + 1) % ring.length];
        if (key(q) === key(r)) return;
        const back = `${key(r)}|${key(q)}`;
        if (edges.has(back)) edges.delete(back);
        else edges.set(`${key(q)}|${key(r)}`, [q, r]);
      });
    }
    for (const [a, b] of edges.values()) {
      const [ax, ay, bx, by] = [a[0] - cx, a[1] - cy, b[0] - cx, b[1] - cy];
      const z = depth / 2;
      position.push(ax, ay, z, ax, ay, -z, bx, by, -z, ax, ay, z, bx, by, -z, bx, by, z);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(position.flatMap((_, k) => (k % 3 ? [] : [position[k] + position[k + 2], position[k + 1]])), 2));
    geometry.computeVertexNormals();
    pieces.push({ geometry, x: cx, y: cy, size: Math.sqrt(area) });
  });
  flat.dispose();
  return pieces;
}
