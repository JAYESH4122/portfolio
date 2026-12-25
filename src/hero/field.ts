import { Mesh, MeshBasicMaterial, PlaneGeometry, type Vector3 } from "three";
import { ramp } from "@/three/motion";

export type Rect = { left: number; right: number; top: number; bottom: number };

/**
 * The red field and the full stop are one and the same rectangle. Each edge runs
 * on its own curve: the near ones reach for the full stop first, the far ones
 * follow and close it. Nothing is cut, swapped or faded.
 */
export function createField(red: string) {
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: red, toneMapped: false }));
  mesh.renderOrder = -5;
  let [from, to]: Rect[] = [];
  let [behind, camera] = [0, 1];
  let near: Record<keyof Rect, readonly [number, number]>;

  return {
    mesh,
    /** `wall` = how far behind the page the field lies at first, `distance` = of the resting camera. */
    place(field: Rect, stop: Rect, wall: number, distance: number, phone: boolean) {
      [from, to, behind, camera] = [field, stop, wall, distance];
      // Wide: it comes from the right. Phone: from below.
      near = phone
        ? { top: [0, 0.62], left: [0.12, 0.74], right: [0.12, 0.74], bottom: [0.36, 1] }
        : { left: [0, 0.62], top: [0.1, 0.72], bottom: [0.1, 0.72], right: [0.36, 1] };
    },
    /**
     * `p` = 0: the field, 1: exactly the front of the full stop. Seen from `eye` it lies on its
     * place on the page at any depth, so it never shows a second edge next to the full stop.
     */
    update(p: number, eye: Vector3): Rect {
      const at = (side: keyof Rect) => from[side] + (to[side] - from[side]) * ramp(p, ...near[side]);
      const rect = { left: at("left"), right: at("right"), top: at("top"), bottom: at("bottom") };
      // It lies on the wall, passes behind the letters, and comes forward once it fits between them.
      const z = -behind * (1 - ramp(p, 0.86, 1));
      const follow = ramp(p, 0, 0.5);
      const [ex, ey, ez] = [eye.x * follow, eye.y * follow, camera + (eye.z - camera) * follow];
      const away = z / ez;
      const k = 1 - away;
      mesh.position.set(((rect.left + rect.right) / 2) * k + ex * away, ((rect.top + rect.bottom) / 2) * k + ey * away, z);
      mesh.scale.set((rect.right - rect.left) * k, (rect.top - rect.bottom) * k, 1);
      return rect;
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
