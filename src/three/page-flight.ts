import { Euler, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Vector3, type Texture } from "three";
import type { PagePath } from "@/story/page-path";
import { createCards, TALL, type Sheet } from "./cards";
import type { Seat } from "./headline";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

const { lerp } = MathUtils;
/** How far it hovers over the paper, in card widths. */
const HEIGHT = 0.75;
/** Card widths it flies for one turn. */
const TURN = 9;

/** The Jack on its way down the page: thrown, so it spins, a little above the paper, with its shadow. */
export function createPageFlight(environment: Texture, sheet: Sheet) {
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(600, 170);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.24, depthWrite: false }));
  paper.receiveShadow = true;
  paper.renderOrder = -1;
  const card = createCards(sheet, 1, environment);

  // The little scraps of paper that fly out of the cut.
  const square = new PlaneGeometry(1, 1);
  const rand = random(7);
  const chipPaint = new MeshBasicMaterial({ color: "#d8d1c3", side: 2, toneMapped: false });
  const chips: Mesh[] = [];
  const spread: [number, number, number][] = [];
  const scraps = new Group();
  scene.add(light, light.target, paper, card.mesh, scraps);

  const [place, scale] = [new Vector3(), new Vector3()];
  const [tilt, spin, flip] = [new Quaternion(), new Quaternion(), new Quaternion()];
  const euler = new Euler();
  const matrix = new Matrix4();

  return {
    scene,
    /** `from` = its seat behind the headline, `toScreen` turns page positions into scene positions. */
    update(path: PagePath, distance: number, from: Seat, size: number, toScreen: (x: number, y: number) => [number, number], cameraDistance: number) {
      const { route } = path;
      const lifted = (x: number, y: number, z: number): [number, number, number] => {
        const [sx, sy] = toScreen(x, y);
        const k = (cameraDistance - z) / cameraDistance;
        return [sx * k, sy * k, z];
      };
      const start = ramp(distance, 0, 170);
      const land = ramp(distance, route.length - 130, route.length - 2);
      // A little larger over the red sheet, like the heading there.
      const [enter, exit] = path.sheet;
      const big = 1 + 0.45 * ramp(distance, enter - 2 * size, enter + size) * (1 - ramp(distance, exit + size, exit + size * 3));
      const w = lerp(lerp(from.w, size, start) * big, path.dot.width, land);
      const h = lerp(lerp(from.h, size * TALL, start) * big, path.dot.height, land);
      const air = start * (1 - land);
      place.set(...lifted(...route.at(distance), lerp(3, HEIGHT * size * big, air) * (1 - land) + land));
      // Whole turns only, so it leaves and lands upright. It lands on its face: the back is the red full stop.
      const turns = Math.round(route.length / (TURN * size));
      tilt.setFromEuler(euler.set(-0.42 * air, 0.3 * air, 0));
      spin.setFromEuler(euler.set(0, 0, (-turns * 2 * Math.PI * distance) / route.length));
      flip.setFromEuler(euler.set(0, Math.PI * ramp(distance, route.length - 130, route.length - 30), 0));
      card.mesh.visible = distance < route.length - 0.5;
      card.set(0, matrix.compose(place, tilt.multiply(spin).multiply(flip), scale.set(w, h, w)), {
        front: 0, back: 1, pattern: 1 - ramp(land, 0.2, 0.8), lit: 0.45 * (1 - land), bend: 0.05 * air, round: 0.065 * (1 - land),
      });
      card.done();

      while (chips.length < path.holes.length) {
        const part = new Mesh(square, chipPaint);
        part.castShadow = true;
        chips.push(part);
        spread.push([rand(), rand(), rand()]);
        scraps.add(part);
      }
      chips.forEach((part, i) => {
        const hole = path.holes[i];
        const q = hole ? (distance - hole.distance) / 420 : -1;
        part.visible = q > 0 && q < 1;
        if (!part.visible) return;
        const [a, b, c] = spread[i];
        const [hx, hy] = route.at(hole.distance);
        const [ex, ey] = route.at(hole.distance + 10);
        const [ux, uy] = [(ex - hx) / 10, (ey - hy) / 10];
        part.position.set(...lifted(hx + ux * q * (70 + 60 * a), hy + uy * q * 60 - q * (30 + 40 * b) + q * q * 190, 8 + 50 * q * c));
        part.rotation.set(q * 9 * (a + 0.4), q * 7 * (b + 0.4), 0);
        part.scale.setScalar(size * 0.24 * (1 - ramp(q, 0.7, 1)) + 0.001);
      });

      light.target.position.set(place.x, place.y, 0);
      light.position.copy(KEY).multiplyScalar(600).add(light.target.position);
    },
    dispose() {
      [paper.geometry, paper.material, card, square, chipPaint, light].forEach((item) => item.dispose());
    },
  };
}
