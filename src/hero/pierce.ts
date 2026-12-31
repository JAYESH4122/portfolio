import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, ShaderMaterial, TetrahedronGeometry, type Material } from "three";
import type { Letter } from "@/three/letters";
import { random } from "@/three/motion";

type Stroke = { right: number; left: number };

/** The parts of a letter that a level line at `y` runs through, from right to left, relative to its centre. */
function strokes(letter: Letter, y: number): Stroke[] {
  const cuts: number[] = [];
  for (const shape of letter.shapes) {
    for (const ring of [shape.getPoints(18), ...shape.getPointsHoles(18)]) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const [ay, by] = [a.y - letter.centre[1] - y, b.y - letter.centre[1] - y];
        if (ay > 0 !== by > 0) cuts.push(a.x - letter.centre[0] + ((b.x - a.x) * ay) / (ay - by));
      });
    }
  }
  cuts.sort((a, b) => b - a);
  return Array.from({ length: cuts.length >> 1 }, (_, i) => ({ right: cuts[i * 2], left: cuts[i * 2 + 1] }));
}

const CHIPS = 3;

/** A strip from `right` to `left`, `half` high to each side. */
function scar(right: number, left: number, y: number, z: number, half: number, step: number, rand: () => number) {
  const count = Math.max(2, Math.ceil((right - left) / step));
  const position: number[] = [];
  const edge = () => half * (0.9 + 0.2 * rand());
  let [up, down] = [edge(), edge()];
  for (let i = 0; i < count; i++) {
    const [a, b] = [right + ((left - right) * i) / count, right + ((left - right) * (i + 1)) / count];
    const [up2, down2] = [edge(), edge()];
    position.push(a, y + up, z, b, y + up2, z, b, y - down2, z, a, y + up, z, b, y - down2, z, a, y - down, z);
    [up, down] = [up2, down2];
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  return geometry;
}

/**
 * What the card does to the letters: thrown flat and spinning, it goes through them half sunk into
 * their front and leaves one fine, straight cut in every stroke, and a few chips. Everything
 * depends on how far it is, so scrolling up heals the letters. `blade` = length of the card.
 */
export function createPierce(letters: Letter[], y: number, z: number, blade: number, ink: Material) {
  const group = new Group();
  const rand = random(19);
  const chip = new TetrahedronGeometry(blade * 0.05);
  /** Only what the card has already passed is cut. */
  const tip = { value: 0 };
  const cut = (color: string) =>
    new ShaderMaterial({
      uniforms: { tip, color: { value: new Color(color).convertLinearToSRGB() } },
      vertexShader: "varying float vX; void main() { vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: "uniform float tip; uniform vec3 color; varying float vX; void main() { if ( vX < tip ) discard; gl_FragColor = vec4( color, 1.0 ); }",
      side: 2,
      toneMapped: false,
    });
  // A pale lip where the surface gave way, and the dark of the cut inside it.
  const [lip, core] = [cut("#8b857a"), cut("#050505")];
  const scars: BufferGeometry[] = [];
  const passes = letters.flatMap((letter) =>
    strokes(letter, y - letter.y).map(({ right, left }) => {
      const chips = Array.from({ length: CHIPS }, () => {
        const mesh = new Mesh(chip, ink);
        mesh.castShadow = true;
        return { mesh, a: rand(), b: rand(), c: rand() };
      });
      for (const [half, depth, material] of [[0.03, 0.35, lip], [0.016, 0.6, core]] as const) {
        const geometry = scar(letter.x + right, letter.x + left, y, z + depth, blade * half, blade * 0.5, rand);
        scars.push(geometry);
        group.add(new Mesh(geometry, material));
      }
      group.add(...chips.map(({ mesh }) => mesh));
      return { chips, left: letter.x + left };
    }),
  );
  return {
    group,
    /** `x` = leading edge of the card. */
    update(x: number, active: boolean) {
      group.visible = active;
      if (!active) return;
      tip.value = x;
      const far = blade * 2.2;
      for (const { chips, left } of passes) {
        const q = (left - x) / far;
        for (const { mesh, a, b, c } of chips) {
          mesh.visible = q > 0 && q < 1;
          if (!mesh.visible) continue;
          mesh.position.set(left - q * far * (0.2 + 0.5 * a), y + far * ((b - 0.5) * 0.5 * q + 0.12 * q - 0.5 * q * q), z + far * ((c - 0.2) * 0.5 * q));
          mesh.rotation.set(q * 9 * a, q * 8 * b, q * 7 * c);
          mesh.scale.setScalar((0.5 + 0.9 * c) * (1 - q * q));
        }
      }
    },
    dispose() {
      [chip, lip, core, ...scars].forEach((item) => item.dispose());
    },
  };
}
