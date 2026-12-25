import { Group, Mesh, Vector3, type Material } from "three";
import { TIME } from "@/story/hero-story";
import { shatter, type Letter } from "@/three/letters";
import { ramp, random } from "@/three/motion";

/** Things on this layer may fall past the end of the hero. */
export const LOOSE = 1;

/**
 * The first J breaking into pieces. Every position is worked out from the story
 * time, so scrolling up repairs the letter. `hit` = height of the bullet's line.
 */
export function createBreak(letter: Letter, depth: number, ink: Material, line: number, count: number) {
  const group = new Group();
  const hit = [letter.width * 0.36, line - letter.y];
  const h = letter.height;
  const rand = random(31);
  const pieces = shatter(letter, depth, [hit[0], hit[1]], count).map((piece) => {
    const mesh = new Mesh(piece.geometry, ink);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LOOSE);
    group.add(mesh);
    const near = Math.hypot(piece.x - hit[0], piece.y - hit[1]) / h;
    return { ...piece, mesh, near, power: Math.exp(-near * 2.6), a: rand(), b: rand(), c: rand() };
  });

  return {
    group,
    /** `leave(i)` = how far piece i has already turned into a letter of the next headline, 0 to 1. */
    update(t: number, leave: (index: number) => number) {
      const time = (t - TIME.hit) * 2.3;
      group.visible = time > 0;
      if (!group.visible) return;
      pieces.forEach(({ mesh, x, y, near, power, a, b, c }, i) => {
        const q = Math.max(0, time - near * 0.24);
        mesh.position.set(
          letter.x + x + q * h * (-0.75 * power * (0.4 + a) + (x / letter.width) * 0.3),
          letter.y + y + q * h * (0.22 * power + ((y - hit[1]) / h) * power * 1.1 + (b - 0.5) * 0.16) - q * q * h * 0.95,
          -depth / 2 + q * h * (power * (0.5 + c) + 0.08 * (a - 0.3)),
        );
        mesh.rotation.set((a - 0.5) * 6 * q, (b - 0.5) * 6 * q, (c - 0.5) * 5 * q);
        const gone = 1 - ramp(leave(i), 0, 0.3);
        mesh.visible = gone > 0;
        mesh.scale.setScalar(Math.max(gone, 0.001));
      });
    },
    /** Centre of a piece in the scene. */
    where: (index: number, out: Vector3) => out.copy(pieces[index % pieces.length].mesh.position),
    dispose() {
      pieces.forEach(({ geometry }) => geometry.dispose());
    },
  };
}
