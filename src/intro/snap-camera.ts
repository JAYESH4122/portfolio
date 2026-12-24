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
};

/** From the page, past him, to the letters. It starts where the page is and ends on the approved path. */
export function createSnapCamera({ phone, width, height, distance, border, words, person }: Layout) {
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
  const path = curve([
    [0, ...rest],
    [SNAP.start, ...rest],
    [SNAP.solid[1], ...both],
    [SNAP.leave[0], ...both],
    // On a phone mostly up at first, so his hand is not cut off at the side while he can still be seen.
    ...(phone ? [[0.203, ...both.map((v, i) => v + (alone[i] - v) * [0.1, 0.62, 0.45, 0.1, 0.62, 0, 0][i])]] : []),
    [SNAP.leave[1], ...alone],
    [SNAP.handoff[1], ...alone],
  ]);
  return (t: number, approved: number[]) => {
    const join = ramp(t, ...SNAP.handoff);
    if (join === 1) return approved;
    return path(t).map((value, i) => value + (approved[i] - value) * join);
  };
}
