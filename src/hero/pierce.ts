import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, TetrahedronGeometry, type Material, type Texture } from "three";
import type { Letter } from "@/three/letters";
import { random, ramp } from "@/three/motion";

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

const NAMES = ["position", "normal", "uv"] as const;
const SIZES = [3, 3, 2];

/** The part of a solid above (`side` 1) or below (-1) a level cut. The cut itself is left open. */
function part(solid: BufferGeometry, y: number, side: 1 | -1) {
  const sources = NAMES.map((name) => solid.getAttribute(name));
  const out: number[][] = [[], [], []];
  // Every corner as one row: position, normal, uv.
  const corner = (i: number) => sources.flatMap((source, k) => Array.from({ length: SIZES[k] }, (_, c) => source.getComponent(i, c)));
  const count = solid.index ? solid.index.count : sources[0].count;
  for (let i = 0; i < count; i += 3) {
    const triangle = [0, 1, 2].map((k) => corner(solid.index ? solid.index.getX(i + k) : i + k));
    const kept: number[][] = [];
    triangle.forEach((a, k) => {
      const b = triangle[(k + 1) % 3];
      const [da, db] = [(a[1] - y) * side, (b[1] - y) * side];
      if (da >= 0) kept.push(a);
      if (da >= 0 !== db >= 0) kept.push(a.map((value, c) => value + ((b[c] - value) * da) / (da - db)));
    });
    for (let k = 1; k < kept.length - 1; k++) {
      for (const row of [kept[0], kept[k], kept[k + 1]]) {
        out[0].push(...row.slice(0, 3));
        out[1].push(...row.slice(3, 6));
        out[2].push(...row.slice(6));
      }
    }
  }
  const geometry = new BufferGeometry();
  NAMES.forEach((name, k) => geometry.setAttribute(name, new Float32BufferAttribute(out[k], SIZES[k])));
  return geometry;
}

/** The two faces of the cut, seen from outside: the inside of the letter. */
function inside(cuts: Stroke[], y: number, depth: number, side: 1 | -1) {
  const position: number[] = [];
  for (const { right, left } of cuts) {
    const [a, b, c, d] = [[left, y, 0], [right, y, 0], [right, y, -depth], [left, y, -depth]];
    position.push(...(side === -1 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const CHIPS = 4;

/**
 * What the card does to the letters: thrown flat and spinning, it goes straight through them. The
 * upper part of each one jumps, slides after the card and comes to rest leaning back a little, so
 * the red inside shows. Everything depends on how far the card is, so scrolling up heals the
 * letters. `y` = height of the cut, `blade` = length of the card.
 */
export function createPierce(letters: Letter[], y: number, blade: number, depth: number, tall: number, ink: Material, scrap: Material, environment: Texture) {
  const group = new Group();
  const rand = random(19);
  const chip = new TetrahedronGeometry(blade * 0.05);
  const core = new MeshStandardMaterial({ color: "#c4221e", emissive: "#c4221e", emissiveIntensity: 0.35, roughness: 0.6, envMap: environment, envMapIntensity: 0.7 });
  const solids: BufferGeometry[] = [];
  const passes = letters.map((letter) => {
    const cut = y - letter.y;
    const cuts = strokes(letter, cut);
    const [upper, lower] = ([1, -1] as const).map((side) => {
      const half = new Group();
      const [outer, inner] = [part(letter.mesh.geometry, cut, side), inside(cuts, cut, depth, side)];
      solids.push(outer, inner);
      const shell = new Mesh(outer, ink);
      const face = new Mesh(inner, core);
      shell.castShadow = shell.receiveShadow = face.receiveShadow = true;
      half.add(shell, face);
      return half;
    });
    // It leans about the lower back edge of the upper part.
    const hinge = new Group().add(upper);
    hinge.position.set(0, cut, -depth);
    upper.position.set(0, -cut, depth);
    const whole = new Group().add(hinge, lower);
    const chips = cuts.flatMap(({ left }) => Array.from({ length: CHIPS }, (_, i) => {
      const mesh = new Mesh(chip, i ? scrap : core);
      mesh.castShadow = true;
      return { mesh, left: letter.x + left, a: rand(), b: rand(), c: rand() };
    }));
    group.add(whole, ...chips.map(({ mesh }) => mesh));
    return { letter, whole, hinge, cut, chips, right: letter.x + letter.width / 2, slide: 0.45 + 0.55 * rand(), sway: rand() - 0.5 };
  });
  return {
    group,
    /** `x` = leading edge of the card. Called after the letters have been put in their places. */
    update(x: number, active: boolean) {
      group.visible = active;
      if (!active) return;
      const far = blade * 2.4;
      for (const { letter, whole, hinge, cut, chips, right, slide, sway } of passes) {
        // From the moment the card is in the letter, over two letters' widths.
        const q = Math.min(1, (right - letter.width * 0.35 - x) / (tall * 0.95));
        whole.visible = q > 0;
        if (whole.visible) {
          letter.mesh.visible = false;
          whole.position.copy(letter.mesh.position);
          whole.rotation.copy(letter.mesh.rotation);
          // Up at once, then down again with a last, small bounce.
          const jump = Math.sin(Math.PI * Math.min(1, q * 1.7)) ** 2 + 0.22 * Math.sin(Math.PI * Math.min(1, Math.max(0, q * 2.4 - 1.4))) ** 2;
          const rest = ramp(q, 0, 0.75);
          hinge.position.set(-tall * 0.034 * slide * rest, cut + tall * 0.035 * jump, -depth);
          hinge.rotation.set(-0.085 * rest - 0.15 * jump * slide, 0.05 * sway * rest, 0.07 * sway * jump);
        }
        for (const { mesh, left, a, b, c } of chips) {
          const p = (left - x) / far;
          mesh.visible = p > 0 && p < 1;
          if (!mesh.visible) continue;
          mesh.position.set(left - p * far * (0.2 + 0.6 * a), y + far * ((b - 0.4) * 0.7 * p + 0.12 * p - 0.6 * p * p), far * (0.1 + (c - 0.1) * 0.6 * p));
          mesh.rotation.set(p * 9 * a, p * 8 * b, p * 7 * c);
          mesh.scale.setScalar((0.5 + 0.9 * c) * (1 - p * p));
        }
      }
    },
    dispose() {
      [chip, core, ...solids].forEach((item) => item.dispose());
    },
  };
}
