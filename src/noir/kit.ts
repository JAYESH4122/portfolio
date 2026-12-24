import { BufferGeometry, Euler, Float32BufferAttribute, Group, Matrix4, Mesh, Quaternion, Vector3, type Material } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type V3 = [number, number, number];
type Place = { at?: V3; turn?: V3; scale?: number | V3 };

/** A block with soft edges, which is what catches the light. */
export const block = (w: number, h: number, d: number, edge = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(edge, w * 0.49, h * 0.49, d * 0.49));

/** Lays the texture on from the nearest side, one repeat per unit of length. */
function wrap(geometry: BufferGeometry, density: number) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const [a, b] = n[0] > n[1] && n[0] > n[2] ? [2, 1] : n[1] > n[2] ? [0, 2] : [0, 1];
    uv.set([p[a] * density, p[b] * density], i * 2);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

/** Collects parts and joins everything of one material into one mesh: one draw call instead of dozens. */
export class Kit {
  private parts = new Map<Material, BufferGeometry[]>();
  private matrix = new Matrix4();

  constructor(private density = 0.8) {}

  add(material: Material, source: BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Place = {}) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    for (const name of Object.keys(geometry.attributes)) if (!["position", "normal"].includes(name)) geometry.deleteAttribute(name);
    const size = typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale);
    geometry.applyMatrix4(this.matrix.compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), size));
    wrap(geometry, this.density);
    this.parts.set(material, [...(this.parts.get(material) ?? []), geometry]);
    return this;
  }

  build() {
    const group = new Group();
    this.parts.forEach((list, material) => {
      const mesh = new Mesh(mergeGeometries(list), material);
      list.forEach((geometry) => geometry.dispose());
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    });
    this.parts.clear();
    return group;
  }
}

/** Frees the shapes of a section. Materials belong to the set and stay. */
export function free(group: Group) {
  group.traverse((item) => {
    if (item instanceof Mesh) item.geometry.dispose();
  });
  group.removeFromParent();
}
