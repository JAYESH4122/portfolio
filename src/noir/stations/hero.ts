import { Group, Mesh, MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createFlightPath, LINE } from "@/three/flight-path";
import { createGun, createLaser } from "@/three/gun";
import { createLetter, measureLetters } from "@/three/letters";
import { free } from "../kit";
import { createPerson } from "../person";
import type { Build, Window } from "../station";
import type { Surfaces } from "../surfaces";

/** Page pixels per scene unit. */
const PX = 200;
const DESIGN_SIZE = 173.9;
const FULL_STOP = 6;
const LAST_O = 17;

/** The name as solid letters, exactly where the browser wrote it. Page pixels, middle of the window = 0. */
function createName(title: HTMLElement, { width, height }: Window, surfaces: Surfaces) {
  const page = title.closest(".stop-view")!.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(title).fontSize);
  const unit = size / DESIGN_SIZE;
  const depth = 62.6 * unit;
  const letters = measureLetters(title).map((item) => {
    const letter = createLetter({ ...item, left: item.left - page.left - width / 2, top: item.top - page.top - height / 2 }, size, depth, surfaces.letter);
    const uv = letter.mesh.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 0.8) / size, (uv.getY(i) * 0.8) / size);
    return { ...letter, y: -letter.y };
  });
  const join = (skip: number[]) => {
    const parts = letters.filter((_, i) => !skip.includes(i)).map(({ mesh, x, y }) => mesh.geometry.clone().translate(x, y, 0));
    const mesh = new Mesh(mergeGeometries(parts), surfaces.letter);
    parts.forEach((part) => part.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const stop = letters[FULL_STOP];
  stop.mesh.material = surfaces.red;
  stop.mesh.position.set(stop.x, stop.y, 0);
  return { letters, unit, depth, join, stop: stop.mesh };
}

/** Me and my name, before anything has moved. */
export const buildHero: Build = async ({ surfaces, window }) => {
  const { view, width, height, phone } = window;
  const { unit, join, stop } = createName(view.querySelector("h1")!, window, surfaces);
  const person = await createPerson(view.querySelector<HTMLImageElement>(".portrait img")!, window);
  const inner = new Group().add(join([FULL_STOP]), stop, person.group);
  inner.scale.setScalar(1 / PX);
  const group = new Group().add(inner);
  const [w, h] = [width / PX, height / PX];
  const { left, width: wide } = window.box(".portrait img");
  const him = (left + wide / 2 - width / 2) / PX;
  return {
    group,
    shot: { at: [0, 0, 0], size: [w, h], lens: 30.6, region: { left: 0, top: 0, width, height }, lean: phone ? [w * 0.32, h * 0.05] : [w * 0.17, h * 0.05] },
    back: (150 * unit) / PX,
    floor: false,
    light: {
      pool: phone
        ? { from: [w * 0.5, h * 0.75, 5.4], to: [0, h * 0.06, 0], wide: 25, power: 150 }
        : { from: [w * 0.26, h * 0.85, 6.2], to: [w * 0.06, h * 0.02, 0], wide: 27, power: 205 },
      wash: phone ? { from: [0.5, h * 0.2, 1.9], to: [0.1, -h * 0.16, -1], wide: 50, power: 7 } : { from: [him - 0.9, h * 0.32, 2.1], to: [him - 0.5, h * 0.04, -1], wide: 48, power: 11 },
      edge: { from: [3, 2.2, -2.2], power: 2.2 },
      room: 1,
    },
    dispose() {
      person.dispose();
      free(group);
    },
  };
};

/** The pistol, once I have gone: the moment before the shot, from the approved path. */
export const buildGun: Build = ({ surfaces, studio, window }) => {
  const { width, height, phone } = window;
  const title = document.querySelector<HTMLElement>("#hero-title")!;
  const { letters, unit, depth, join } = createName(title, window, surfaces);
  const distance = (1500 * height) / (phone ? 788 : 820);
  const anchor = letters[LAST_O];
  const path = createFlightPath({ phone, anchor: [anchor.x, anchor.y], unit, distance, aspect: width / height });
  const pose = path.camera(0.345);
  const line = { y: path.y(LINE.y), z: LINE.z * unit };

  // The last O has turned edge on, out of the bullet's way.
  const door = new Mesh(anchor.mesh.geometry, surfaces.letter);
  door.position.set(anchor.x + depth / 2, anchor.y, line.z);
  door.rotation.y = Math.PI / 2;
  door.castShadow = door.receiveShadow = true;

  const gun = createGun(surfaces.brass, studio);
  gun.update(0.33, 100, 0);
  gun.group.traverse((item) => {
    if (!(item instanceof Mesh) || !(item.material instanceof MeshStandardMaterial)) return;
    item.material.envMapIntensity = 1.9;
    if (item.material.metalness < 0.5) item.material.color.set("#101012");
  });
  const muzzle = path.muzzle;
  gun.group.scale.setScalar((11.48 * unit) / 8.9);
  gun.group.position.set(muzzle, line.y, line.z);
  const laser = createLaser();
  laser.red.color.set("#e5322d");
  const from = gun.laserFrom.clone().multiplyScalar(gun.group.scale.x).add(gun.group.position);
  const to = from.clone().set(door.position.x + 0.5 * unit, line.y - 10 * unit, line.z + 17 * unit);
  laser.update(from, to, 1, unit);

  const inner = new Group().add(join([FULL_STOP, LAST_O]), door, gun.group, laser.group);
  inner.scale.setScalar(1 / PX);
  const group = new Group().add(inner);
  // A step back from the approved picture, so more of the pistol is in it.
  const p = pose.map((v, i) => (v + (i < 3 ? (v - pose[i + 3]) * (phone ? 0.34 : 0.27) : 0) + (i % 3 === 0 && i < 6 ? 74 * unit : 0)) / PX);
  const lens = (Math.atan(height / 2 / distance) * 360) / Math.PI;
  const [x, y, z] = [p[3], p[4], p[5]];
  return {
    group,
    shot: { eye: [p[0], p[1], p[2]], at: [x, y, z], roll: (pose[6] * 180) / Math.PI, lens },
    back: (150 * unit) / PX,
    floor: false,
    light: {
      pool: { from: [x + 1.5, y + 3.2, 3.8], to: [x + 0.2, y, 0], wide: 22, power: 78 },
      wash: { from: [x + 1.4, y + 0.5, 1.7], to: [x + 1.1, y, -1], wide: 49, power: 6.09 },
      edge: { from: [2.6, 3.4, -1.4], power: 3.4 },
      room: 1.25,
    },
    dispose() {
      gun.dispose();
      laser.dispose();
      free(group);
    },
  };
};
