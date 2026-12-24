import { PerspectiveCamera, Vector3 } from "three";
import type { V3 } from "./kit";

export type Region = { left: number; top: number; width: number; height: number };

/** `fit`: show a box of `size` round `at`, inside a part of the window. `free`: exactly from here to there. */
export type Shot =
  | { at: V3; size: [number, number]; yaw?: number; pitch?: number; roll?: number; lens?: number; region: Region;
      /** Moves the eye sideways while everything level with `at` stays where it is on screen. */
      lean?: [number, number] }
  | { eye: V3; at: V3; roll: number; lens: number };

const RAD = Math.PI / 180;

/**
 * The camera looks straight at its subject and the picture is then moved over, as
 * with a shift lens: upright edges stay upright and the text beside it stays free.
 */
export function aim(camera: PerspectiveCamera, shot: Shot, width: number, height: number) {
  const target = new Vector3(...shot.at);
  camera.fov = shot.lens ?? 26;
  camera.aspect = width / height;
  const half = Math.tan((camera.fov * RAD) / 2);
  const roll = (shot.roll ?? 0) * RAD;
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  if ("eye" in shot) {
    camera.position.set(...shot.eye);
    camera.clearViewOffset();
  } else {
    const { region, size, yaw = 0, pitch = 0, lean = [0, 0] } = shot;
    const scale = Math.min(region.width / size[0], region.height / size[1]);
    const distance = height / (2 * half * scale);
    camera.position.set(Math.sin(yaw * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD), Math.cos(yaw * RAD) * Math.cos(pitch * RAD)).multiplyScalar(distance).add(target);
    camera.setViewOffset(
      width, height,
      width / 2 - region.left - region.width / 2 - lean[0] * scale,
      height / 2 - region.top - region.height / 2 + lean[1] * scale,
      width, height,
    );
    const aside = new Vector3(lean[0], lean[1], 0);
    camera.position.add(aside);
    target.add(aside);
  }
  camera.lookAt(target);
  const distance = camera.position.distanceTo(target);
  camera.near = distance * 0.02;
  camera.far = distance * 12;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** The point under a place on screen, `depth` in front of the camera, and how long one pixel is there. */
export function under(camera: PerspectiveCamera, x: number, y: number, width: number, height: number, depth: number) {
  const point = new Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(camera.position);
  const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  point.multiplyScalar(depth / point.dot(ahead)).add(camera.position);
  return { point, pixel: (2 * depth * Math.tan((camera.fov * RAD) / 2)) / height };
}

/** The same, but never behind the floor: big things low in the picture come closer instead. */
export function overFloor(camera: PerspectiveCamera, box: Region, width: number, height: number, depth: number) {
  const { point } = under(camera, box.left + box.width / 2, box.top + box.height, width, height, depth);
  const drop = camera.position.y - point.y;
  return point.y >= 0.04 ? depth : depth * ((camera.position.y - 0.04) / drop);
}
