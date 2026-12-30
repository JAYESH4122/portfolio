import { Mesh, type Material } from "three";
import { block, loft } from "./loft";

/** The full stop of my name: a red block. As the text cursor it is the same block, stretched. One unit wide, high and deep. */
export function createBlock(material: Material) {
  // Its edges are only just broken, so a stretched one still has straight sides.
  const geometry = loft(block(100, 100), [[1.2, -50, 1], [0, -48.8, 1], [0, 48.8, 1], [1.2, 50, 1]]).scale(0.01, 0.01, 0.01);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  return mesh;
}
