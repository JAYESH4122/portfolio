import { Mesh, MeshBasicMaterial, PlaneGeometry } from "three";

export type Rect = { left: number; right: number; top: number; bottom: number };

/** The red wall behind him, until it comes apart into cards (see trick.ts). */
export function createField(red: string) {
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: red, toneMapped: false }));
  mesh.renderOrder = -5;
  return {
    mesh,
    /** `behind` = how far behind the page it lies, `distance` = of the resting camera, from where it covers `field` exactly. */
    place(field: Rect, behind: number, distance: number) {
      const k = 1 + behind / distance;
      mesh.position.set(((field.left + field.right) / 2) * k, ((field.top + field.bottom) / 2) * k, -behind);
      mesh.scale.set((field.right - field.left) * k, (field.top - field.bottom) * k, 1);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
