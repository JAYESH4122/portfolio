import { BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type Material } from "three";
import { TIME } from "@/story/hero-story";
import { pixelate, type Cell } from "@/three/cells";
import { scorch } from "@/three/fire";
import type { Goal } from "@/three/headline";
import type { Letter } from "@/three/letters";
import { ramp, random } from "@/three/motion";

const { lerp } = MathUtils;
const HOT = new Color("#ffb45a");
const WARM = new Color("#e23a18");
const ASH = new Color("#1a1412");
/** How long an ember takes from the air into its letter. */
const FLY = 0.21;

/**
 * My name, as embers. Where the fire has run through a letter they come loose, rise in the heat and
 * hang in the air; later the same ones settle as the headline of About. Every one of them is worked
 * out from the story time, so scrolling up puts the name together again.
 */
export function createEmbers(letters: Letter[], depth: number, tall: number, size: number, material: Material, from: { x: number; y: number }, ragged: number, goalsFor: (most: number) => Goal[]) {
  const rand = random(2024);
  const found = letters
    .flatMap((letter) => pixelate(letter, size).map((cell): Cell => ({ ...cell, x: cell.x + letter.x, y: cell.y + letter.y })))
    .map((cell) => ({ ...cell, far: scorch(cell.x, cell.y, from, ragged), a: rand(), b: rand(), c: rand(), d: rand() }));
  /** What the front has to run from the first bit of the name to the last. */
  const reach = [Math.min(...found.map(({ far }) => far)) - ragged * 0.3, Math.max(...found.map(({ far }) => far)) + ragged * 0.12];
  const [first, last] = TIME.burn;
  const cells = found.map((cell) => ({ ...cell, start: first + ((last - first) * (cell.far - reach[0])) / (reach[1] - reach[0]) })).sort((p, q) => p.start - q.start);
  const goals = goalsFor(cells.length);
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, cells.length);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  const color = new Color();
  cells.forEach((_, i) => mesh.setColorAt(i, ASH));

  const [place, spot, scale] = [new Vector3(), new Vector3(), new Vector3()];
  const [turn, straight, flat] = [new Quaternion(), new Quaternion(), new Quaternion()];
  const euler = new Euler();
  const matrix = new Matrix4();
  const view = { turn: new Quaternion(), place: new Vector3(), scale: new Vector3() };

  return {
    mesh,
    cells,
    /** How far the fire has come at a moment. It runs on a little after the last letter. */
    front: (t: number) => (t <= first ? -1e5 : reach[0] + ((reach[1] - reach[0]) * (t - first)) / (last - first)),
    /** `toPage` = from the hero's space into the page's, once they belong there. `find` = where a place on the page is now. */
    update(t: number, time: number, toPage: Matrix4 | null, find: (x: number, y: number) => [number, number], thick: number) {
      mesh.visible = t > cells[0].start;
      if (!mesh.visible) return;
      if (toPage) toPage.decompose(view.place, view.turn, view.scale);
      cells.forEach((cell, i) => {
        const { x, y, w, h, start, a, b, c, d } = cell;
        const u = t - start;
        if (u <= 0) {
          mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
          return;
        }
        // Up with the heat, then hanging there, swaying.
        const s = 1 - Math.exp(-u * 4.2);
        const loose = ramp(u, 0, 0.05);
        const sway = Math.sin(time * (0.7 + b) + a * 40 + u * 9) * 0.035 * s;
        place.set(
          x + tall * (s * 0.75 * (a - 0.5) + Math.sin(u * (5 + 4 * c) + d * 9) * 0.09 * s + sway),
          y + tall * (s * (0.16 + 0.75 * b * b) - u * u * 0.2 * d + sway * 0.6),
          -depth / 2 + tall * s * (0.75 * c * c - 0.02),
        );
        turn.setFromEuler(euler.set((a - 0.5) * (9 * s + 5 * u) + sway * 9, (b - 0.5) * (9 * s + 5 * u) + sway * 7, (d - 0.5) * (6 * s + 3 * u)));
        // Flakes: broad and thin.
        const flake = size * (0.16 + 0.6 * c * c);
        scale.set(lerp(w, flake, loose), lerp(h, flake * (0.55 + 0.45 * d), loose), lerp(depth * 0.5, flake * 0.2, loose));
        // Bright as it comes off; some go on glowing in the air.
        let heat = Math.exp(-u * (d > 0.72 ? 1.6 : 9)) * (0.85 + 0.15 * Math.sin(time * 6 + a * 50));

        if (toPage) {
          place.applyMatrix4(toPage);
          turn.premultiply(view.turn);
          scale.multiplyScalar(view.scale.x);
          const goal = goals[Math.floor((i * goals.length) / cells.length)];
          const p = MathUtils.clamp((t - goal.start - 0.07 * d) / FLY, 0, 1);
          if (p > 0) {
            const e = p * p * (3 - 2 * p);
            const [gx, gy] = find(goal.x, goal.y);
            spot.set(gx, gy, -thick * 0.52);
            place.lerp(spot, e);
            place.z += Math.sin(Math.PI * e) * tall * 0.12 * (0.4 + c);
            place.x += Math.sin(Math.PI * e) * tall * 0.16 * (a - 0.5);
            straight.slerpQuaternions(turn, flat, ramp(p, 0.1, 1));
            turn.copy(straight);
            const gone = 1 - ramp(t, goal.start + FLY + 0.07, goal.start + FLY + 0.11);
            scale.set(lerp(scale.x, goal.w, e) * gone, lerp(scale.y, goal.h, e) * gone, lerp(scale.z, thick * 0.94, e) * gone);
            // It glows once more on its way, and cools down as ink.
            heat = Math.max(heat, Math.sin(Math.PI * ramp(p, 0, 1)) * 0.95);
          }
        }
        mesh.setMatrixAt(i, matrix.compose(place, turn, scale));
        mesh.setColorAt(i, heat > 0.5 ? color.lerpColors(WARM, HOT, heat * 2 - 1) : color.lerpColors(ASH, WARM, heat * 2));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.dispose();
    },
  };
}
