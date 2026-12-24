import { Box3, BufferGeometry, Color, Euler, Group, MathUtils, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { createGun } from "@/three/gun";
import { ramp } from "@/three/motion";
import { SNAP } from "./snap-timing";

const { clamp } = MathUtils;

type Side = "near" | "far" | "whole";
type From = "front" | "back" | "below" | "muzzle";
/** [parts of the pistol, which half of them, the letter it comes from, the side it locks in from]. Letters count from the J of JAYESH. */
type Plan = [parts: string[], side: Side, letter: number, from: From][];

/** Thick parts are cut down the middle, so every piece is thin. The far half always locks first. */
const DESKTOP: Plan = [
  [["frame"], "far", 16, "back"],
  [["grip"], "far", 14, "back"],
  [["barrel"], "whole", 8, "muzzle"],
  [["frame", "small"], "near", 15, "front"],
  [["grip"], "near", 17, "front"],
  [["base"], "whole", 11, "below"],
  [["core"], "far", 7, "back"],
  [["panel"], "far", 12, "back"],
  [["core"], "near", 5, "front"],
  [["panel"], "near", 10, "front"],
  [["plate"], "far", 4, "back"],
  [["laser"], "whole", 9, "below"],
  [["plate", "sights"], "near", 3, "front"],
];
const PHONE: Plan = [
  [["frame", "small"], "whole", 16, "back"],
  [["grip", "panel"], "far", 14, "back"],
  [["barrel"], "whole", 17, "muzzle"],
  [["grip", "panel"], "near", 15, "front"],
  [["base"], "whole", 11, "below"],
  [["core", "plate"], "far", 13, "back"],
  [["laser"], "whole", 12, "below"],
  [["core", "plate", "sights"], "near", 8, "front"],
];
/** The way in, for the last stretch. */
const WAY: Record<From, [number, number, number]> = {
  front: [0, 0, 1], back: [0, 0, -1], below: [0.1, -1, 0.1], muzzle: [-1, 0, 0.1],
};
/** Parts that ride on the slide, which stays open until the dot is in. */
const ON_SLIDE = ["core", "plate", "sights"];
const INK = new Color("#131313");

/** Slow start, fast middle, and still moving when it hits its place. */
const drive = (p: number) => p * p * (2.2 - 1.2 * p);

/** One half of a part. Everything on the other side of the middle is pressed flat onto it, which closes the cut. */
function half(geometry: BufferGeometry, side: Side) {
  if (side === "whole") return geometry;
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    position.setZ(i, side === "near" ? Math.max(0, z) : Math.min(0, z));
  }
  return geometry;
}

export type Block = { left: number; right: number; top: number; bottom: number };
type Donor = { x: number; y: number; height: number };

/**
 * The approved pistol, taken apart. Locked together, the pieces are the pistol
 * itself, so the change to the real one cannot be seen.
 */
export function createAssembly(gun: ReturnType<typeof createGun>, phone: boolean) {
  const { pistol } = gun;
  // The same mirrored millimetre space as the pistol.
  const group = new Group();
  group.visible = false;
  const pieces = (phone ? PHONE : DESKTOP).map(([parts, side, letter, from], i, plan) => {
    const body = new Group();
    const box = new Box3();
    const tones: { material: MeshStandardMaterial; color: Color; metalness: number }[] = [];
    pistol.group.traverse((source) => {
      if (!(source instanceof Mesh) || !parts.includes(source.name)) return;
      // Plates and panels exist once per side already.
      const paired = source.name === "plate" || source.name === "panel";
      if (paired && side !== "whole" && source.position.z > 0 !== (side === "near")) return;
      const solid = paired || ["base", "small", "sights"].includes(source.name);
      const geometry = half(source.geometry.clone(), solid ? "whole" : side);
      const { x, y, z } = source.position;
      geometry.translate(x - (ON_SLIDE.includes(source.name) ? pistol.travel : 0), y, z);
      const original = source.material as MeshStandardMaterial;
      const material = original.clone();
      tones.push({ material, color: original.color, metalness: original.metalness });
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      body.add(mesh);
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!);
    });
    const home = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    body.children.forEach((mesh) => (mesh as Mesh).geometry.translate(-home.x, -home.y, -home.z));
    group.add(body);
    const [first, last] = SNAP.build;
    const start = first + ((last - SNAP.piece - first) * i) / (plan.length - 1);
    return {
      body, tones, home, size, letter, from, start,
      a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(),
      turn: new Quaternion(), shrink: 1, clear: 0,
    };
  });
  const flat = new Quaternion();
  const at = new Vector3();

  /** Across the page the piece follows one curve; it only comes forward once it is clear of the letters. */
  const along = ({ a, b, c, d }: (typeof pieces)[number], e: number) => {
    const u = 1 - e;
    return at.set(0, 0, 0)
      .addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e)
      .addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
  };

  return {
    group,
    /** `muzzle` = where the muzzle is while the pistol is built, `mm` = page units per millimetre. */
    place(letters: Donor[], muzzle: Vector3, mm: number, back: number, words: Block, wide: number) {
      pieces.forEach((piece, i) => {
        const { home, size, letter, from, a, b, c, d } = piece;
        const donor = letters[letter];
        // Upright behind its letter, flat against the back.
        const long = size.x > size.y;
        piece.turn.setFromEuler(new Euler(0, 0, long ? Math.PI / 2 : 0));
        const [w, h] = long ? [size.y, size.x] : [size.x, size.y];
        piece.shrink = Math.min(1, wide / (w * mm), (donor.height * 0.94) / (h * mm));
        d.set(muzzle.x - home.x * mm, muzzle.y + home.y * mm, muzzle.z + home.z * mm);
        a.set(donor.x, donor.y, back - (size.z * mm) / 2);
        // The upper line lets go upwards, the lower one downwards. On a phone everything goes down.
        const up = !phone && letter < 9;
        const reach = donor.height * (phone ? (letter < 9 ? 1.7 : 1.1) : 0.95);
        b.set(a.x + (i % 2 ? 0.12 : 0.02) * donor.height, a.y + (up ? reach : -reach), a.z);
        const [wx, wy, wz] = WAY[from];
        c.set(d.x + wx * 75 * mm, d.y + wy * 75 * mm + (up ? 45 : -20) * mm, d.z + wz * 75 * mm);
        // Where on its way it has left the letters behind.
        piece.clear = 0;
        for (let e = 0; e <= 1; e += 0.02) {
          const { x, y } = along(piece, e);
          if (x < words.right && y < words.top && y > words.bottom) piece.clear = e;
        }
        piece.clear = Math.min(piece.clear, 0.72);
      });
    },
    update(t: number, muzzle: Vector3, mm: number) {
      group.position.copy(muzzle);
      group.scale.set(-mm, mm, mm);
      for (const piece of pieces) {
        const { body, tones, home, start, clear, a, c, d, turn, shrink } = piece;
        const p = clamp((t - start) / SNAP.piece, 0, 1);
        body.visible = p > 0;
        if (!body.visible) continue;
        const e = drive(p);
        along(piece, e);
        const forward = ramp(e, clear, 1);
        const wait = c.z - d.z;
        at.z = a.z + (d.z + wait * (1 - forward) * 0.6 - a.z) * forward;
        // Turned and full size before the last stretch: it locks in a straight line.
        const set = ramp(p, 0.08, 0.8);
        body.position.set(home.x - (at.x - d.x) / mm, home.y + (at.y - d.y) / mm, home.z + (at.z - d.z) / mm);
        body.quaternion.slerpQuaternions(turn, flat, set);
        const scale = shrink + (1 - shrink) * set;
        body.scale.set(scale, scale, scale * ramp(p, -0.04, 0.12));
        const steel = ramp(p, 0.45, 1);
        for (const { material, color, metalness } of tones) {
          material.color.lerpColors(INK, color, steel);
          material.metalness = metalness * steel;
        }
      }
    },
    dispose() {
      pieces.forEach(({ body, tones }) => {
        body.children.forEach((mesh) => (mesh as Mesh).geometry.dispose());
        tones.forEach(({ material }) => material.dispose());
      });
    },
  };
}
