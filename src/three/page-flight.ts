import {
  CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShadowMaterial, type BufferGeometry, type Material, type Texture,
} from "three";
import type { PagePath } from "@/story/page-path";
import { createSmoke } from "./air";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

/** How far the card leans back from the paper while it scores it. hero-view.ts has the same angle. */
const TILT = 1;
const STEPS = 36;

/** The card beside the text: it follows the page path a little above the paper, turning over as it goes, with its shadow. `tall` = its height in its own units. */
export function createPageFlight(body: { geometry: BufferGeometry; material: Material | Material[] }, tall: number, environment: Texture) {
  const brassy = false;
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(600, 170);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.receiveShadow = true;

  const mesh = new Mesh(body.geometry, body.material);
  body.geometry.computeBoundingBox();
  /** Half the width of the card, in its own units. */
  const half = body.geometry.boundingBox!.max.x;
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


  return {
    scene,
    /** `toScreen` turns page positions into scene positions, `length` is the card's length in pixels. */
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
      // Its lower edge just touches the paper.
      const z = MathUtils.lerp(half * Math.sin(TILT) * (length / 3.1) + 1.5, 4, land);
      flyer.position.set(...lifted(x, y, z));
      // It turns over along its way, and comes to rest face up, the size of the full stop it lands on.
      // On one long edge, leaning so its face shows, the edge on the paper. It lands flat and upright.
      mesh.rotation.set(TILT * (1 - land), 0, -Math.PI / 2);
      flyer.rotation.set(0, 0, heading * (1 - land) + (Math.PI / 2) * land);
      const small = (path.dot.height * 3.1) / (length * tall);
      flyer.scale.setScalar((length / 3.1) * MathUtils.lerp(1, small, land));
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
