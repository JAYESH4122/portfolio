import { BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial, Color, TetrahedronGeometry, type Material } from "three";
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

const CHIPS = 5;

/** A torn strip from `right` to `left`, `half` high to each side. */
function scar(right: number, left: number, y: number, z: number, half: number, step: number, rand: () => number) {
  const count = Math.max(2, Math.ceil((right - left) / step));
  const position: number[] = [];
  const edge = () => half * (0.78 + 0.5 * rand());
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
 * What the bullet does to the letters: it goes through them half sunk into their
 * front, so it can be seen all the way, and leaves a torn scar, a hole in every
 * flank and a few chips. Everything depends on how far it is, so scrolling up
 * heals the letters.
 */
export function createPierce(letters: Letter[], y: number, z: number, calibre: number, ink: Material) {
  const group = new Group();
  const rand = random(19);
  const dark = new MeshBasicMaterial({ color: "#050505", toneMapped: false });
  const rim = new MeshBasicMaterial({ color: "#77736c", toneMapped: false });
  const hole = new CircleGeometry(calibre * 0.62, 28).rotateY(Math.PI / 2);
  const edge = new RingGeometry(calibre * 0.6, calibre * 0.74, 28).rotateY(Math.PI / 2);
  const chip = new TetrahedronGeometry(calibre * 0.32);
  /** Only what the bullet has already passed is torn. */
  const tip = { value: 0 };
  const tear = (color: string) =>
    new ShaderMaterial({
      uniforms: { tip, color: { value: new Color(color).convertLinearToSRGB() } },
      vertexShader: "varying float vX; void main() { vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: "uniform float tip; uniform vec3 color; varying float vX; void main() { if ( vX < tip ) discard; gl_FragColor = vec4( color, 1.0 ); }",
      side: 2,
      toneMapped: false,
    });
  const [torn, core] = [tear("#8b857a"), tear("#050505")];
  const scars: BufferGeometry[] = [];
  const passes = letters.flatMap((letter) =>
    strokes(letter, y - letter.y).map(({ right, left }) => {
      const entry = new Group().add(new Mesh(hole, dark), new Mesh(edge, rim));
      entry.position.set(letter.x + right + 0.4, y, z);
      const chips = Array.from({ length: CHIPS }, () => {
        const mesh = new Mesh(chip, ink);
        mesh.castShadow = true;
        return { mesh, a: rand(), b: rand(), c: rand() };
      });
      const inset = calibre * 0.16;
      for (const [half, depth, material] of [[0.6, 0.35, torn], [0.44, 0.6, core]] as const) {
        const geometry = scar(letter.x + right - inset, letter.x + left + inset, y, depth, calibre * half, calibre * 0.42, rand);
        scars.push(geometry);
        group.add(new Mesh(geometry, material));
      }
      group.add(entry, ...chips.map(({ mesh }) => mesh));
      return { entry, chips, right: letter.x + right, left: letter.x + left };
    }),
  );
  return {
    group,
    /** `x` = tip of the bullet. */
    update(x: number, active: boolean) {
      group.visible = active;
      if (!active) return;
      tip.value = x + calibre;
      for (const { entry, chips, right, left } of passes) {
        entry.visible = x < right;
        const q = (left - x) / (calibre * 14);
        for (const { mesh, a, b, c } of chips) {
          mesh.visible = q > 0 && q < 1;
          if (!mesh.visible) continue;
          mesh.position.set(
            left - q * calibre * (3 + 7 * a),
            y + calibre * ((b - 0.5) * 7 * q + 1.6 * q - 7 * q * q),
            z + calibre * ((c - 0.25) * 7 * q),
          );
          mesh.rotation.set(q * 9 * a, q * 8 * b, q * 7 * c);
          mesh.scale.setScalar((0.5 + 0.9 * c) * (1 - q * q));
        }
      }
    },
    dispose() {
      [dark, rim, hole, edge, chip, torn, core, ...scars].forEach((item) => item.dispose());
    },
  };
}
