import { Color, Group, LinearSRGBColorSpace, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import type { PagePath } from "@/story/page-path";
import { createBlock } from "./cursor";
import type { CursorPlace } from "./headline";
import { createInk } from "./ink";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

const { lerp } = MathUtils;
/** How far it hovers over the paper. */
const HEIGHT = 16;
/** How many of its last places it leaves behind as fading blocks. */
const TRAIL = 5;
const RED = "#c4221e";
const INK = "#111111";

/** The text cursor on its way down the page: upright all the time, a little above the paper, with its shadow. */
export function createPageFlight(environment: Texture, wear: Texture) {
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(600, 170);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.receiveShadow = true;

  const ink = createInk(environment, wear, 60).clone(0.9, 0.6, RED, RED);
  const flat = ink.flat;
  const cursor = createBlock(ink.material);
  const [red, black] = [new Color(RED), new Color(INK)];
  const [redFlat, blackFlat] = [new Color().copy(flat), new Color().setStyle(INK, LinearSRGBColorSpace)];

  const square = new PlaneGeometry(1, 1);
  const ghosts = Array.from({ length: TRAIL }, (_, i) => {
    const mesh = new Mesh(square, new MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.34 * (1 - i / TRAIL), depthWrite: false, toneMapped: false }));
    mesh.visible = false;
    return mesh;
  });
  /** Where it was in the last frames. */
  const past: number[] = [];

  // The little squares of paper that fall out of the tear.
  const rand = random(7);
  const chipPaint = new MeshBasicMaterial({ color: "#d8d1c3", side: 2, toneMapped: false });
  const chips: Mesh[] = [];
  const spread: [number, number, number][] = [];
  const scraps = new Group();
  scene.add(light, light.target, paper, cursor, ...ghosts, scraps);

  return {
    scene,
    /** `from` = how the headline left it, `toScreen` turns page positions into scene positions, `shown` = the blink. */
    update(path: PagePath, distance: number, from: CursorPlace, size: number, toScreen: (x: number, y: number) => [number, number], cameraDistance: number, shown: boolean) {
      const { route } = path;
      const lifted = (x: number, y: number, z: number): [number, number, number] => {
        const [sx, sy] = toScreen(x, y);
        const k = (cameraDistance - z) / cameraDistance;
        return [sx * k, sy * k, z];
      };
      const land = ramp(distance, route.length - 90, route.length - 2);
      const start = ramp(distance, 0, 150);
      const [x, y] = route.at(distance);
      const [w, h] = [lerp(lerp(from.w, size, start), path.dot.width, land), lerp(lerp(from.h, size * 3.6, start), path.dot.height, land)];
      const deep = lerp(size * 0.7, 1, land);
      const z = lerp(lerp(2, HEIGHT, start), 1, land);
      const done = distance >= route.length - 0.5;

      // On the red sheet it is black, so it can be seen on the red and on the pale heading, and larger, like that heading.
      const [enter, exit] = path.sheet;
      const over = ramp(distance, enter - 2 * size, enter + size) * (1 - ramp(distance, exit + size * 4, exit + size * 6));
      ink.material.color.lerpColors(red, black, over);
      flat.lerpColors(redFlat, blackFlat, over);
      ink.solid = 0.55 * (1 - land);
      cursor.visible = !done && shown;
      cursor.position.set(...lifted(x, y, z));
      const big = 1 + 0.7 * over;
      cursor.scale.set(w * big, h * big, deep);

      past.unshift(distance);
      past.length = Math.min(past.length, TRAIL * 2 + 1);
      ghosts.forEach((ghost, i) => {
        const at = past[Math.min(past.length - 1, (i + 1) * 2)];
        const gap = Math.abs(distance - at);
        ghost.visible = !done && gap > size * 0.6 && gap < 900;
        if (!ghost.visible) return;
        ghost.position.set(...lifted(...route.at(at), 1));
        const small = 1 - (0.5 * (i + 1)) / TRAIL;
        ghost.scale.set(w * big * small, h * big * small, 1);
        ghost.material.color.lerpColors(red, black, over);
      });

      while (chips.length < path.holes.length) {
        const part = new Mesh(square, chipPaint);
        part.castShadow = true;
        chips.push(part);
        spread.push([rand(), rand(), rand()]);
        scraps.add(part);
      }
      chips.forEach((part, i) => {
        const hole = path.holes[i];
        const q = hole ? (distance + size - hole.distance) / 420 : -1;
        part.visible = q > 0 && q < 1;
        if (!part.visible) return;
        const [a, b, c] = spread[i];
        const [hx, hy] = route.at(hole.distance);
        const [ex, ey] = route.at(hole.distance + 10);
        const [ux, uy] = [(ex - hx) / 10, (ey - hy) / 10];
        part.position.set(...lifted(hx + ux * q * (70 + 60 * a), hy + uy * q * 60 - q * (30 + 40 * b) + q * q * 190, 8 + 50 * q * c));
        part.rotation.set(q * 9 * (a + 0.4), q * 7 * (b + 0.4), 0);
        part.scale.setScalar(size * 0.8 * (1 - ramp(q, 0.7, 1)) + 0.001);
      });

      light.target.position.set(cursor.position.x, cursor.position.y, 0);
      light.position.copy(KEY).multiplyScalar(600).add(light.target.position);
    },
    dispose() {
      ghosts.forEach(({ material }) => material.dispose());
      [paper.geometry, paper.material, cursor.geometry, ink.material, square, chipPaint, light].forEach((item) => item.dispose());
    },
  };
}
