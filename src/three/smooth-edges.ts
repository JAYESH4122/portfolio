import { Float32BufferAttribute, Vector3, type BufferGeometry } from "three";

/**
 * Smooths rounded edges but keeps faces truly flat: neighbours count by area, so
 * a large face is not bent by the thin bevel beside it.
 */
export function smoothEdges(geometry: BufferGeometry, crease = 0.7) {
  const position = geometry.getAttribute("position");
  const faces: Vector3[] = [];
  const shared = new Map<string, number[]>();
  const key = (i: number) =>
    `${Math.round(position.getX(i) * 100)},${Math.round(position.getY(i) * 100)},${Math.round(position.getZ(i) * 100)}`;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    faces.push(b.clone().cross(c));
    for (let k = 0; k < 3; k++) {
      const id = key(i + k);
      if (!shared.has(id)) shared.set(id, []);
      shared.get(id)!.push(i / 3);
    }
  }
  const units = faces.map((face) => face.clone().normalize());
  const limit = Math.cos(crease);
  const normals = new Float32Array(position.count * 3);
  const sum = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const own = Math.floor(i / 3);
    sum.set(0, 0, 0);
    for (const face of shared.get(key(i))!) if (units[face].dot(units[own]) > limit) sum.add(faces[face]);
    sum.normalize().toArray(normals, i * 3);
  }
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
}
