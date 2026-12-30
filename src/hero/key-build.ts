import {
  CanvasTexture, Color, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Quaternion, Vector3, Euler, type MeshStandardMaterial,
} from "three";
import { TIME } from "@/story/hero-story";
import { CAP, OPEN, type EnterKey, type PartName } from "@/three/enter-key";
import { curve, ramp } from "@/three/motion";

const { clamp, lerp } = MathUtils;
const INK = new Color("#131313");
/** [part, the letter it comes from]. Letters count from the J of JAYESH; 6 is the full stop. From the wall to the front, as it is put together. */
const PLAN: [PartName, number][] = [["plate", 8], ["stabiliser", 5], ["housing", 7], ["spring", 4], ["stem", 2], ["collar", 3], ["cap", 0]];
/** Half the size of each part, to fit it behind its letter. */
const HALF: Record<PartName, [number, number]> = {
  plate: [43, 55], stabiliser: [14, 40], housing: [17, 17], spring: [7, 7], stem: [9, 8], collar: [17, 17], cap: [38, 50],
};
/** Slow start, fast middle, and still moving when it gets there. */
const drive = (p: number) => p * p * (2.2 - 1.2 * p);
const down = curve([[TIME.press, 0], [TIME.enter, 1], [TIME.enter + 0.05, 1], [TIME.enter + 0.14, 0]]);

/** Red light that falls on the wall: strong in the middle, gone at the edge. */
export function createGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const shade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) shade.addColorStop(i / 10, `rgba(196,34,30,${(0.5 + 0.5 * Math.cos((Math.PI * i) / 10)) ** 1.6})`);
  context.fillStyle = shade;
  context.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.renderOrder = -3;
  return {
    mesh,
    set strength(value: number) {
      mesh.visible = value > 0.004;
      mesh.material.opacity = value;
    },
    dispose() {
      [map, mesh.geometry, mesh.material].forEach((item) => item.dispose());
    },
  };
}

type Donor = { x: number; y: number; height: number; width: number };

/**
 * The key, from its parts to the press. The parts come out from behind the letters, hover
 * in the order they belong in, take the full stop between them, and close on it.
 */
export function createKeyBuild(key: EnterKey) {
  const { group, parts } = key;
  const glow = createGlow();
  const lamp = new PointLight("#ff3a2c", 0, 0, 1.4);
  const all = PLAN.map(([name, letter], i) => {
    const body = parts[name];
    // Each part is as black as the letter it leaves, and gets its own colour on the way.
    const tones: { material: MeshStandardMaterial; color: Color; metalness: number }[] = [];
    body.children.forEach((child) => {
      const mesh = child as Mesh<never, MeshStandardMaterial>;
      if (!("metalness" in mesh.material)) return;
      const material = mesh.material.clone();
      tones.push({ material, color: material.color.clone(), metalness: material.metalness });
      mesh.material = material;
    });
    const [first, last] = TIME.build;
    return {
      name, body, tones, letter, start: first + ((last - TIME.piece - first) * i) / (PLAN.length - 1),
      a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(), shrink: 1, clear: 0,
    };
  });
  const tilt = new Quaternion();
  const flat = new Quaternion();
  const at = new Vector3();
  const along = ({ a, b, c, d }: (typeof all)[number], e: number) => {
    const u = 1 - e;
    return at.set(0, 0, 0)
      .addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e)
      .addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
  };

  return {
    group,
    glow,
    lamp,
    /** `spot` = where it is built, `unit` = page units per unit of the key, `back` = behind the letters. */
    place(letters: Donor[], spot: Vector3, unit: number, back: number, words: { right: number; top: number; bottom: number }, phone: boolean) {
      group.scale.setScalar(unit);
      all.forEach((part, i) => {
        const { a, b, c, d } = part;
        const donor = letters[part.letter];
        const [w, h] = HALF[part.name];
        part.shrink = Math.min(1, donor.width / (2 * w * unit), (donor.height * 0.9) / (2 * h * unit));
        // Positions relative to the finished key.
        a.set(donor.x - spot.x, donor.y - spot.y, back - spot.z - 6 * unit);
        d.set(0, 0, OPEN[part.name] * unit);
        // One leaves upwards, the next downwards. On a phone everything goes down, where the key is.
        const up = !phone && i % 2 === 1;
        const reach = donor.height * 0.95;
        b.set(a.x + 0.1 * donor.height, a.y + (up ? reach : -reach), a.z);
        c.set((up ? 0.1 : -0.1) * donor.height, (up ? 0.7 : -0.5) * donor.height * (phone ? 0 : 1), d.z + 60 * unit);
        // Where on its way it has left the letters behind.
        part.clear = 0;
        for (let e = 0; e <= 1; e += 0.02) {
          const { x, y } = along(part, e);
          if (x + spot.x < words.right && y + spot.y < words.top && y + spot.y > words.bottom) part.clear = e;
        }
        part.clear = Math.min(part.clear, 0.72);
      });
    },
    /** `where` = centre of the key now, `beat` = 0 to 1, the arrow waiting to be pressed, `kick` = the knock right after. */
    update(t: number, where: Vector3, unit: number, wall: number, beat: number, kick: number) {
      group.position.copy(where);
      group.rotation.set(kick * 0.02, -kick * 0.05, 0);
      const pressed = down(t)[0];
      all.forEach((part, i) => {
        const { name, body, tones, start, a, d, clear, shrink } = part;
        const p = clamp((t - start) / TIME.piece, 0, 1);
        body.visible = p > 0;
        if (!body.visible) return;
        const e = drive(p);
        along(part, e);
        at.z = lerp(a.z, d.z + 50 * unit * (1 - e), ramp(e, clear, 1));
        // The lower parts close first, the cap last.
        const [from, to] = TIME.close;
        const shut = ramp(t, from + (to - from) * 0.07 * i, from + (to - from) * (0.45 + (0.55 * i) / (all.length - 1)));
        body.position.copy(at).divideScalar(unit);
        body.position.z = lerp(body.position.z, 0, shut) + Math.sin(t * 26 + i * 1.3) * 1.4 * (p === 1 ? 1 - shut : 0) * ramp(t, start + TIME.piece, start + TIME.piece + 0.05);
        const turn = 1 - ramp(p, 0.1, 0.95);
        body.quaternion.slerpQuaternions(flat, tilt.setFromEuler(new Euler(1.1 * (i % 2 ? 1 : -1), 1.5, 0.5)), turn * ramp(p, 0, 0.25));
        const scale = lerp(shrink, 1, ramp(p, 0.08, 0.85));
        body.scale.set(scale, scale, scale * ramp(p, -0.04, 0.14));
        if (name === "spring") body.scale.z *= lerp(1, 0.46, Math.max(shut, 0.0001)) * (1 - 0.3 * pressed * shut);
        const own = ramp(p, 0.4, 1);
        for (const { material, color, metalness } of tones) {
          material.color.lerpColors(INK, color, own);
          material.metalness = metalness * own;
        }
      });
      if (pressed) {
        parts.cap.position.z -= CAP.travel * pressed;
        parts.stem.position.z -= CAP.travel * 0.6 * pressed;
      }
      const lit = ramp(t, ...TIME.lit) * (1 - 0.55 * ramp(t, TIME.enter + 0.05, TIME.enter + 0.2));
      const burst = ramp(t, TIME.press, TIME.enter) * (1 - ramp(t, TIME.enter + 0.02, TIME.enter + 0.16));
      const shine = lit * (0.55 + 0.45 * Math.max(beat, burst));
      key.light = shine + burst;
      glow.mesh.position.set(where.x, where.y, 1 - wall);
      glow.mesh.scale.set(210 * unit * (1 + 0.5 * burst), 220 * unit * (1 + 0.5 * burst), 1);
      glow.strength = shine * 0.3 + burst * 0.24;
      lamp.position.set(where.x - 60 * unit, where.y - 6 * unit, 34 * unit);
      lamp.intensity = shine * 200 + burst * 600;
    },
    dispose() {
      all.forEach(({ tones }) => tones.forEach(({ material }) => material.dispose()));
      key.dispose();
      glow.dispose();
    },
  };
}
