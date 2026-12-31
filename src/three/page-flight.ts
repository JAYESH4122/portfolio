import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShadowMaterial } from "three";
import type { PagePath } from "@/story/page-path";
import { createEmber } from "./fire";
import type { Seat } from "./headline";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

const { damp, lerp } = MathUtils;
/** How far it hovers over the paper. */
const HEIGHT = 14;
/** Sparks behind it, and pixels between two of them. */
const TRAIL = 26;
const APART = 13;

/** The last ember on its way down the page. It flares up while it runs and only glows while it rests. */
export function createPageFlight(red: string) {
  const scene = new Scene();
  const light = createKeyLight(600, 170);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.22, depthWrite: false }));
  paper.receiveShadow = true;
  paper.renderOrder = -1;
  const ember = createEmber(red);

  const square = new PlaneGeometry(1, 1);
  const sparks = Array.from({ length: TRAIL }, () => new Mesh(square, new MeshBasicMaterial({ side: 2, toneMapped: false })));
  // The burnt scraps that come off the sheet.
  const rand = random(7);
  const scrapPaint = new MeshBasicMaterial({ color: "#1d0f0c", side: 2, toneMapped: false });
  const chips: Mesh[] = [];
  const spread: [number, number, number][] = [];
  const scraps = new Group();
  scene.add(light, light.target, paper, ember.group, ...sparks, scraps);

  /** Speed, lean and flame, eased from frame to frame. */
  let before = NaN;
  let speed = 0;
  let lean = 0;
  let settling = 0;
  const noise = (i: number, k: number) => {
    const value = Math.sin(i * 91.7 + k * 37.3) * 24634.6345;
    return value - Math.floor(value);
  };

  return {
    scene,
    /** True until the flame has died down after it has stopped. */
    get burning() {
      return settling > 0;
    },
    /** `from` = the full stop of the headline, `toScreen` turns page positions into scene positions. */
    update(path: PagePath, distance: number, from: Seat, size: number, toScreen: (x: number, y: number) => [number, number], cameraDistance: number, time: number, seconds: number) {
      const { route } = path;
      const lifted = (x: number, y: number, z: number): [number, number, number] => {
        const [sx, sy] = toScreen(x, y);
        const k = (cameraDistance - z) / cameraDistance;
        return [sx * k, sy * k, z];
      };
      const start = ramp(distance, 0, 150);
      const land = ramp(distance, route.length - 90, route.length - 2);
      const done = distance >= route.length - 0.5;
      const step = Number.isNaN(before) ? 0 : distance - before;
      before = distance;
      const moved = Math.min(1, Math.abs(step) / Math.max(seconds, 0.001) / 260);
      speed = damp(speed, moved, moved > speed ? 14 : 2.6, seconds);
      if (speed < 0.01) speed = 0;
      settling = done ? 0 : speed;

      // Over the red sheet it is larger, like the heading there.
      const [enter, exit] = path.sheet;
      const over = ramp(distance, enter - 2 * size, enter + size) * (1 - ramp(distance, exit + size, exit + size * 3));
      const big = 1 + 0.5 * over;
      const w = lerp(lerp(from.w, size, start) * big, path.dot.width, land);
      const h = lerp(lerp(from.h, size, start) * big, path.dot.height, land);
      const [x, y] = route.at(distance);
      const [ax] = route.at(distance + 6);
      lean = damp(lean, (-(ax - x) / 6) * Math.sign(step || 1) * speed * 1.1, 9, seconds);
      ember.group.visible = !done;
      ember.group.position.set(...lifted(x, y, lerp(lerp(3, HEIGHT, start), 1, land)));
      ember.pose(w, h, lerp(size * 0.6, 1, land), (0.75 + 0.25 * speed) * (1 - land), (0.42 + 0.58 * speed) * (speed > 0 ? ramp(speed, 0, 0.25) : 0) * (1 - land), lean, time);

      sparks.forEach((spark, i) => {
        // Each belongs to a place on the way, not to a moment, so it also goes back.
        const mark = (Math.floor(distance / APART) - i) * APART;
        const age = (distance - mark) / (TRAIL * APART);
        const k = Math.round(mark / APART);
        spark.visible = !done && mark > 0 && speed > 0.03 && noise(k, 1) > 0.25;
        if (!spark.visible) return;
        const [sx, sy] = route.at(mark);
        const away = age ** 0.7 * size * 2.2;
        spark.position.set(...lifted(sx + (noise(k, 2) - 0.5) * away, sy - away * (0.2 + 0.7 * noise(k, 3)), 10 + 20 * noise(k, 4) * age));
        spark.rotation.set(age * 9, age * 7 * noise(k, 5), k);
        spark.scale.setScalar(size * big * (0.07 + 0.17 * noise(k, 6)) * (1 - age) * ramp(speed, 0, 0.4) + 0.001);
        spark.material.color.setRGB(1, 0.62 * (1 - age) ** 2 + 0.05 + 0.3 * over * (1 - age), 0.2 * (1 - age) ** 3 + 0.12 * over * (1 - age));
      });

      while (chips.length < path.holes.length) {
        const part = new Mesh(square, scrapPaint);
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
        part.position.set(...lifted(hx + ux * q * (70 + 60 * a), hy + uy * q * 60 - q * (70 + 60 * b) + q * q * 60, 8 + 50 * q * c));
        part.rotation.set(q * 9 * (a + 0.4), q * 7 * (b + 0.4), 0);
        part.scale.setScalar(size * 0.42 * (1 - ramp(q, 0.5, 1)) + 0.001);
      });

      light.target.position.set(ember.group.position.x, ember.group.position.y, 0);
      light.position.copy(KEY).multiplyScalar(600).add(light.target.position);
    },
    dispose() {
      sparks.forEach(({ material }) => material.dispose());
      [paper.geometry, paper.material, ember, square, scrapPaint, light].forEach((item) => item.dispose());
    },
  };
}
