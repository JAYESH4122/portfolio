import { Group, Mesh, type Material } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import font from "@/three/anton.json";
import { createLetter, type Letter, type LetterBox } from "@/three/letters";

const SIZE = 100;
const glyphs = font.glyphs as Record<string, { w: number }>;
/** Height of a capital, for a letter size of 1. */
export const CAPITAL = 0.8613;

/** One line of Anton as solid letters, standing on y = 0. Sizes are in scene units; `size` is the letter size. */
export function createLine(text: string, size: number, depth: number, material: Material, tracking = 0.004) {
  const unit = SIZE / font.upm;
  const height = (font.ascent - font.descent) * unit;
  let left = 0;
  const boxes: LetterBox[] = [];
  for (const char of text.toUpperCase()) {
    const width = (glyphs[char]?.w ?? font.upm * 0.2) * unit;
    if (glyphs[char]) boxes.push({ char, left, top: -font.ascent * unit, width, height });
    left += width + tracking * SIZE;
  }
  const letters: Letter[] = boxes.map((box) => createLetter(box, SIZE, (depth / size) * SIZE, material));
  const parts = letters.map(({ mesh, x, y }) => mesh.geometry.clone().translate(x, -y, 0));
  const mesh = new Mesh(mergeGeometries(parts), material);
  parts.forEach((part) => part.dispose());
  // Letters are extruded in letter pixels: bring their texture to the same grain as everything else.
  const uv = mesh.geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.008, uv.getY(i) * 0.008);
  mesh.castShadow = mesh.receiveShadow = true;
  const scale = size / SIZE;
  const group = new Group().add(mesh);
  group.scale.setScalar(scale);
  return { group, letters, scale, width: (left - tracking * SIZE) * scale };
}
