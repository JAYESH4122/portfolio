import type { Vector3 } from "three";
import { curve, ramp } from "@/three/motion";
import { SNAP } from "./snap-timing";

type Layout = {
  phone: boolean; width: number; height: number; distance: number;
  /** Height of the black border at the bottom of the hero. */
  border: number;
  /** Edges of the two lines of the headline, on the page. */
  words: { left: number; right: number; top: number; bottom: number };
  /** The furthest his hand or body reaches to the left, and the top of his head. */
  person: { left: number; top: number };
  /** The muzzle where the approved shot is fired, and page units per millimetre of the pistol. */
  muzzle: Vector3; mm: number;
  /** The approved camera at the moment the pistol is loaded. */
  approved: number[];
};

/** The pistol in millimetres, seen from its muzzle: how far it reaches to the right and down. */
const PISTOL = { long: 188, low: 125, middle: 52 };

/** From the page, past him, to the letters. It starts where the page is and ends on the approved path. */
export function createSnapCamera({ phone, width, height, distance, border, words, person, muzzle, mm, approved }: Layout) {
  const rest = [0, 0, distance, 0, 0, 0, 0];
  // He and the headline, both whole, from slightly to the right, so the letters show their depth.
  const both = phone
    ? [0.1 * width, 0.045 * height, distance, 0, 0, 0, 0]
    : [0.085 * width, 0.02 * height, distance * 1.02, 0, 0, 0, 0];

  // The letters alone. Whatever the window, the edge of the picture stays clear of him.
  const wide = words.right - words.left;
  const tall = words.top - words.bottom;
  let alone: number[];
  if (phone) {
    // He stands below the headline, so the camera comes closer and he drops out at the bottom.
    const share = Math.min(0.7, (wide * 0.68) / width);
    const half = (height / 2) * share;
    const x = words.right - (width / 2) * share * 0.93;
    const y = Math.max((words.top + words.bottom) / 2, person.top + half - border * share + 0.02 * height);
    alone = [x + 0.1 * width, y + 0.02 * height, distance * share, x, y, 0, 0];
  } else {
    // He stands to the right of it, so the camera moves left until he is out.
    const share = Math.max(tall / ((height - border) * 0.92), wide / (width * 0.8));
    // On a very wide screen he is far away, and the letters can stand in the middle.
    const x = Math.min(person.left - 0.03 * width - (width / 2) * share, (words.left + words.right) / 2);
    const y = (words.top + words.bottom) / 2 - (border / 2) * share;
    alone = [x + 0.07 * width, y + 0.02 * height, distance * share, x, y, 0, 0];
  }
  // The letters and the pistol that is made of them.
  let build: number[];
  const spot = muzzle.clone();
  if (phone) {
    // There is no room beside the headline, so the pistol is built below it, where he stood.
    const share = Math.max(0.7, (1.3 * tall + 175 * mm) / (0.955 * height - border));
    const x = words.right - (width / 2) * share * 0.95;
    const top = words.top + 0.045 * height * share;
    const low = top - (height - border) * share;
    build = [x + 0.05 * width, top - (height / 2) * share, distance * share, x, top - (height / 2) * share, 0, 0];
    spot.x = x - (PISTOL.long / 2) * mm;
    spot.y = (words.bottom - 0.3 * tall + low) / 2 + PISTOL.middle * mm;
  } else {
    // All of the headline if it fits, but the letters always keep more than 40 percent of the picture.
    const right = muzzle.x + PISTOL.long * mm + 0.075 * width;
    const fits = Math.min((right - words.left) / (width * 0.97), Math.sqrt((wide * tall) / (0.46 * width * (height - border))));
    // Nor may the grip, which ends level with the letters, dip under the border.
    const share = Math.max(fits, (tall * 1.13) / (height - border));
    const x = right - (width / 2) * share;
    const y = (words.top + words.bottom) / 2 - (border / 2) * share;
    build = [x + 0.08 * width, y + 0.03 * height, distance * share, x, y, 0, 0];
  }
  // Almost the approved picture, moved over and a step back, so the chamber is in it.
  const load = [...approved];
  for (const i of [0, 1, 2]) load[i] += (approved[i] - approved[i + 3]) * (phone ? 0.16 : 0.12);
  for (const i of [0, 3]) load[i] += (phone ? 128 : 95) * mm;
  if (phone) load[6] *= 0.5;
  const path = curve([
    [0, ...rest],
    [SNAP.start, ...rest],
    [SNAP.solid[1], ...both],
    [SNAP.leave[0], ...both],
    // On a phone mostly up at first, so his hand is not cut off at the side while he can still be seen.
    ...(phone ? [[0.203, ...both.map((v, i) => v + (alone[i] - v) * [0.1, 0.62, 0.45, 0.1, 0.62, 0, 0][i])]] : []),
    [SNAP.leave[1], ...alone],
    [SNAP.room[0], ...alone],
    [SNAP.room[1], ...build],
    [SNAP.load[0], ...build],
    [SNAP.load[1], ...load],
    [SNAP.handoff[1], ...load],
  ]);
  return {
    /** Where the muzzle is while the pistol is built. */
    spot,
    pose(t: number, approved: number[]) {
      const join = ramp(t, ...SNAP.handoff);
      if (join === 1) return approved;
      return path(t).map((value, i) => value + (approved[i] - value) * join);
    },
  };
}
