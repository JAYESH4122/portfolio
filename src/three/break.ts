import { Group, Mesh, Vector3, type Material } from "three";
import { TIME } from "@/story/hero-story";
import type { createCoin } from "./brass";
import { shatter, type Letter } from "./letters";
import { ramp, random } from "./motion";

/** Things on this layer may fall past the hero's black border. */
export const LOOSE = 1;
const COINS = 8;

/**
 * The first P of PORTFOLIO breaking into pieces, with coins inside it. Every
 * position is worked out from the story time, so scrolling up repairs the letter.
 */
export function createBreak(letter: Letter, depth: number, ink: Material, coin: ReturnType<typeof createCoin>, unit: number, pieceCount: number) {
  const group = new Group();
  const hit = [letter.width * 0.28, 41 * unit];
  const h = letter.height;
  const rand = random(31);
  const pieces = shatter(letter, depth, [hit[0], hit[1]], pieceCount).map((piece) => {
    const mesh = new Mesh(piece.geometry, ink);
    const near = Math.hypot(piece.x - hit[0], piece.y - hit[1]) / h;
    return { ...piece, mesh, near, power: Math.exp(-near * 3.2), a: rand(), b: rand(), c: rand() };
  });
  const coins = Array.from({ length: COINS }, (_, i) => {
    const mesh = new Mesh(coin.geometry, coin.material);
    mesh.scale.setScalar(11.5 * unit * (0.85 + (i % 3) * 0.12));
    return { mesh, a: rand(), b: rand(), c: rand(), y: (i / (COINS - 1) - 0.5) * 0.7 };
  });
  for (const { mesh } of [...pieces, ...coins]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LOOSE);
    group.add(mesh);
  }

  return {
    group,
    pieces,
    /** `leave(i)` = how far piece i has already turned into a letter of the next headline, 0 to 1. */
    update(t: number, leave: (index: number) => number) {
      const time = (t - TIME.hit) * 6.2;
      group.visible = time > 0;
      letter.mesh.visible = !group.visible;
      if (!group.visible) return;
      pieces.forEach(({ mesh, x, y, near, power, a, b, c }, i) => {
        const q = Math.max(0, time - near * 0.55);
        mesh.position.set(
          letter.x + x + q * h * (-1.05 * power * (0.5 + a) + (x / letter.width) * 0.18),
          letter.y + y + q * h * (0.1 * power + ((y - hit[1]) / h) * power * 1.1 + (b - 0.5) * 0.12) - q * q * h * 0.85,
          -depth / 2 + q * h * (power * (0.4 + c) + 0.05 * (a - 0.3)),
        );
        mesh.rotation.set((a - 0.5) * 7 * q, (b - 0.5) * 7 * q, (c - 0.5) * 6 * q);
        const gone = 1 - ramp(leave(i), 0, 0.3);
        mesh.visible = gone > 0;
        mesh.scale.setScalar(Math.max(gone, 0.001));
      });
      coins.forEach(({ mesh, a, b, c, y }, i) => {
        const q = Math.max(0, time - Math.abs(y - 0.17) * 0.5);
        mesh.visible = q > 0;
        mesh.position.set(
          letter.x + (a - 0.5) * letter.width * 0.5 + q * h * (0.42 * a - 0.24),
          letter.y + y * h + q * h * (0.12 + 0.34 * b) - q * q * h * 1.15,
          -depth / 2 + Math.min(1, q * 3) * h * (0.2 + 0.16 * c),
        );
        mesh.rotation.set(1.1 + q * (3 + i * 0.7) + i, q * 1.4, i * 1.3 + q);
      });
    },
    /** Centre of a piece in the scene. */
    where: (index: number, out: Vector3) => out.copy(pieces[index].mesh.position),
    dispose() {
      pieces.forEach(({ geometry }) => geometry.dispose());
    },
  };
}
