import { Group } from "three";
import { createBullet, dipTip, type BrassMaterials } from "@/three/brass";
import type { V3 } from "./kit";

/** The bullet lying on its way. `length` in scene units, `heading` turns it round Y and Z. */
export function placeBullet(brass: BrassMaterials, length: number, at: V3, turn: V3) {
  const mesh = createBullet(brass, 0.6);
  dipTip(mesh.geometry, brass.bullet.color);
  mesh.geometry.translate(0, -1.55, 0);
  mesh.rotation.z = -Math.PI / 2;
  mesh.castShadow = true;
  const group = new Group().add(mesh);
  group.scale.setScalar(length / 3.1);
  group.position.set(...at);
  group.rotation.set(...turn);
  return group;
}
