import {
  CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Quaternion, ShadowMaterial, Vector3, type BufferGeometry, type Material, type Texture,
} from "three";
import type { PagePath } from "@/story/page-path";
import { createSmoke } from "./air";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

const HEIGHT = 34;
const STEPS = 36;

/** The bullet beside the text: it follows the page path a little above the paper, with its shadow and smoke. */
export function createPageFlight(body: { geometry: BufferGeometry; material: Material }, brassy: boolean, environment: Texture) {
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(600, 170);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.receiveShadow = true;

  const mesh = new Mesh(body.geometry, body.material);
  mesh.castShadow = true;
  const flyer = new Group().add(mesh);
  const red = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: "#c4221e", toneMapped: false }));

  // A ribbon of smoke that bends with the path.
  const smoke = createSmoke(1);
  smoke.mesh.geometry.dispose();
  const ribbon = new PlaneGeometry(1, 1, STEPS, 1);
  smoke.mesh.geometry = ribbon;
  smoke.mesh.frustumCulled = false;
  smoke.mesh.material.side = 2;

  // The little rounds of paper the holes leave behind.
  const rand = random(7);
  const chip = new CircleGeometry(1, 20);
  const chipPaint = new MeshBasicMaterial({ color: "#d8d1c3", side: 2, toneMapped: false });
  const chips: Mesh[] = [];
  const spread: [number, number, number][] = [];
  const scraps = new Group();
  scene.add(light, light.target, paper, flyer, red, smoke.mesh, scraps);

  const forwards = new Vector3(1, 0, 0);
  const sight = new Vector3();
  const point = new Vector3();
  const dive = new Quaternion();

  return {
    scene,
    /** `toScreen` turns page positions into scene positions, `length` is the bullet's length in pixels. */
    update(path: PagePath, distance: number, length: number, toScreen: (x: number, y: number) => [number, number], cameraDistance: number) {
      const { route } = path;
      const lifted = (x: number, y: number, z: number): [number, number, number] => {
        const [sx, sy] = toScreen(x, y);
        const k = (cameraDistance - z) / cameraDistance;
        return [sx * k, sy * k, z];
      };
      const land = ramp(distance, route.length - 130, route.length - 4);
      const [x, y] = route.at(distance);
      const [ax, ay] = route.at(distance - length * 0.35);
      const [bx, by] = route.at(distance + length * 0.35);
      const heading = distance < 1 ? -Math.PI / 2 : Math.atan2(ay - by, bx - ax);
      const z = MathUtils.lerp(HEIGHT, 4, land);
      flyer.position.set(...lifted(x, y, z));
      flyer.rotation.set(0, 0, heading);
      // On landing it dives into the paper along the line of sight, so its round base is what stays.
      sight.copy(flyer.position).sub(point.set(0, 0, cameraDistance)).normalize();
      flyer.quaternion.slerp(dive.setFromUnitVectors(forwards, sight), land);
      const small = (path.dot.height * 3.1) / length;
      flyer.scale.setScalar((length / 3.1) * MathUtils.lerp(1, small, land));
      if (brassy) mesh.rotation.set(0, distance / 46, -Math.PI / 2, "ZYX");
      const done = distance >= route.length - 0.5;
      flyer.visible = !done;
      const blush = ramp(land, 0.72, 0.98);
      red.visible = brassy && blush > 0 && !done;
      red.position.set(...lifted(x, y, z + path.dot.height * 2.2));
      red.scale.set(Math.max(path.dot.width * blush, 0.001), Math.max(path.dot.height * blush, 0.001), 1);

      const reach = Math.min(distance, length * 2.9);
      smoke.mesh.visible = brassy && reach > 4 && land < 1;
      if (smoke.mesh.visible) {
        const position = ribbon.getAttribute("position");
        for (let i = 0; i <= STEPS; i++) {
          const d = distance - length * 0.46 - reach * (1 - i / STEPS);
          const [px, py] = route.at(d);
          const [qx, qy] = route.at(d + 6);
          const [ox, oy] = route.at(d - 6);
          const size = Math.hypot(qx - ox, qy - oy) || 1;
          const [nx, ny] = [(-(qy - oy) / size) * length * 0.42, ((qx - ox) / size) * length * 0.42];
          position.setXYZ(i, ...lifted(px + nx, py + ny, z - 3));
          position.setXYZ(i + STEPS + 1, ...lifted(px - nx, py - ny, z - 3));
        }
        position.needsUpdate = true;
        smoke.uniforms.opacity.value = 0.85 * Math.min(1, reach / (length * 1.5)) * (1 - land);
        smoke.uniforms.time.value = distance / 160;
      }

      while (chips.length < path.holes.length) {
        const part = new Mesh(chip, chipPaint);
        part.castShadow = true;
        chips.push(part);
        spread.push([rand(), rand(), rand()]);
        scraps.add(part);
      }
      chips.forEach((part, i) => {
        const hole = path.holes[i];
        const q = hole ? (distance + length / 2 - hole.distance) / 420 : -1;
        part.visible = q > 0 && q < 1;
        if (!part.visible) return;
        const [a, b, c] = spread[i];
        const [hx, hy] = route.at(hole.distance);
        const [ex, ey] = route.at(hole.distance + 10);
        const [ux, uy] = [(ex - hx) / 10, (ey - hy) / 10];
        part.position.set(...lifted(hx + ux * q * (70 + 60 * a), hy + uy * q * 60 - q * (30 + 40 * b) + q * q * 190, 8 + 50 * q * c));
        part.rotation.set(q * 9 * (a + 0.4), q * 7 * (b + 0.4), 0);
        part.scale.setScalar(length * 0.085 * (1 - ramp(q, 0.7, 1)) + 0.001);
      });

      light.target.position.set(flyer.position.x, flyer.position.y, 0);
      light.position.copy(KEY).multiplyScalar(600).add(light.target.position);
    },
    dispose() {
      [paper.geometry, paper.material, ribbon, smoke.mesh.material, red.geometry, red.material, chip, chipPaint, light].forEach((item) => item.dispose());
    },
  };
}
