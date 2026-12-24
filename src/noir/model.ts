import { BufferAttribute, BufferGeometry } from "three";
import { asset } from "@/three/asset";

type Head = Record<string, { points: number; index: number; wide: boolean; min: number[]; max: number[]; at: number[] }>;

/** Reads the files made by scripts/noir: shapes with their soft shadows already worked out, as vertex colours. */
export async function loadModel(path: string) {
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error(`${path} is missing.`);
  const file = await response.arrayBuffer();
  const start = 4 + new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, start - 4))) as Head;
  const shapes: Record<string, BufferGeometry> = {};
  for (const [name, { points, index, wide, min, max, at }] of Object.entries(head)) {
    const packed = new Int16Array(file, start + at[0], points * 3);
    const normal = new Int8Array(file, start + at[1], points * 3);
    const shade = new Uint8Array(file, start + at[2], points);
    const position = new Float32Array(points * 3);
    const uv = new Float32Array(points * 2);
    const color = new Uint8Array(points * 3);
    for (let i = 0; i < points; i++) {
      for (let k = 0; k < 3; k++) {
        position[i * 3 + k] = min[k] + ((packed[i * 3 + k] + 32768) / 65535) * (max[k] - min[k]);
        color[i * 3 + k] = 40 + shade[i] * 0.84;
      }
      uv.set([position[i * 3] * 6, position[i * 3 + 1] * 6], i * 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal).map((v) => v / 127), 3));
    geometry.setAttribute("color", new BufferAttribute(color, 3, true));
    geometry.setAttribute("uv", new BufferAttribute(uv, 2));
    geometry.setIndex(new BufferAttribute(wide ? new Uint32Array(file, start + at[3], index) : new Uint16Array(file, start + at[3], index), 1));
    shapes[name] = geometry;
  }
  return shapes;
}
