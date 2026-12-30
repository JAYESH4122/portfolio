import { BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type Material } from "three";
import { pixelate, type Cell } from "@/three/cells";
import type { Goal } from "@/three/headline";
import type { Letter } from "@/three/letters";
import { ramp, random } from "@/three/motion";

const { lerp } = MathUtils;
const COLD = new Color("#131313");
const HOT = new Color("#d8251e");
/** How long a pixel takes from the air into its letter. */
const FLY = 0.2;

/**
 * The name, as pixels. Where the cursor has been, a letter falls apart into them; later the
 * same pixels are typed into the headline of About. Every one of them is worked out from the
 * story time, so scrolling up puts the name together again.
 */
export function createPixels(letters: Letter[], depth: number, tall: number, size: number, material: Material, release: (x: number) => number, goalsFor: (most: number) => Goal[]) {
  const rand = random(2024);
  const cells = letters
    .flatMap((letter) => pixelate(letter, size).map((cell): Cell => ({ ...cell, x: cell.x + letter.x, y: cell.y + letter.y })))
    .map((cell) => ({ ...cell, start: release(cell.x), a: rand(), b: rand(), c: rand(), d: rand() }))
    .sort((p, q) => p.start - q.start);
  const goals = goalsFor(cells.length);
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, cells.length);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  const color = new Color();
  cells.forEach((_, i) => mesh.setColorAt(i, COLD));

  const [place, spot, scale] = [new Vector3(), new Vector3(), new Vector3()];
  const [turn, straight, flat] = [new Quaternion(), new Quaternion(), new Quaternion()];
  const euler = new Euler();
  const matrix = new Matrix4();
  const view = { turn: new Quaternion(), place: new Vector3(), scale: new Vector3() };

  return {
    mesh,
    /** `toPage` = from the hero's space into the page's, once the pixels belong there. `find` = where a place on the page is now. */
    update(t: number, toPage: Matrix4 | null, find: (x: number, y: number) => [number, number], thick: number) {
      mesh.visible = t > cells[0].start;
      if (!mesh.visible) return;
      if (toPage) toPage.decompose(view.place, view.turn, view.scale);
      cells.forEach((cell, i) => {
        const { x, y, w, h, start, a, b, c, d } = cell;
        const u = t - start - 0.014 * d;
        if (u <= 0 && t < start) {
          mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
          return;
        }
        // Knocked out of the letter, mostly towards the visitor, then almost without weight.
        const s = u > 0 ? 1 - Math.exp(-u * 6.5) : 0;
        const loose = ramp(u, 0, 0.09);
        const v = Math.max(0, u);
        place.set(
          x + tall * s * (0.34 * (a - 0.32)),
          y + tall * (s * ((b - 0.5) * 0.62 + 0.06) - v * v * (0.35 + 0.5 * d)),
          -depth / 2 + tall * s * (0.95 * c * c - 0.02),
        );
        turn.setFromEuler(euler.set((a - 0.5) * (7 * s + 5 * v), (b - 0.5) * (8 * s + 5 * v), (d - 0.5) * (5 * s + 3 * v)));
        const cube = size * (0.42 + 0.62 * c);
        scale.set(lerp(w, cube, loose), lerp(h, cube, loose), lerp(depth, cube, loose));
        let glow = u > 0 ? Math.exp(-u * 34) : 1;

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
            // Whole turns end where no turn would.
            straight.slerpQuaternions(turn, flat, ramp(p, 0.1, 1));
            turn.copy(straight);
            const gone = 1 - ramp(t, goal.start + FLY + 0.07, goal.start + FLY + 0.11);
            scale.set(lerp(scale.x, goal.w, e) * gone, lerp(scale.y, goal.h, e) * gone, lerp(scale.z, thick * 0.94, e) * gone);
            // Red again for the moment it is typed.
            glow = Math.max(glow, Math.sin(Math.PI * ramp(p, 0.45, 1)) * 0.9);
          }
        }
        mesh.setMatrixAt(i, matrix.compose(place, turn, scale));
        mesh.setColorAt(i, color.lerpColors(COLD, HOT, glow));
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
