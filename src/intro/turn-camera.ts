import { curve, ramp } from "@/three/motion";
import { BEAT } from "./timing";

/**
 * [time, eye x y z, look x y z, roll], in the units of flight-path.ts: page pixels
 * of a 1440 x 900 window. The last O is at -45, the muzzle at 178 (phone 122).
 */
const DESKTOP = [
  [0.11, 30, 6, 1450, 22, 2, 0, 0],
  [0.19, 190, 14, 1410, 140, 0, 0, 0],
  [0.27, 660, 0, 1430, 450, -84, 0, 0],
  [0.35, 730, 40, 1190, 458, -78, 0, 0],
  [0.366, 730, 40, 1186, 458, -78, 0, 0],
];
const PHONE = [
  [0.11, -350, -424, 3130, -350, -426, 0, 0],
  [0.165, -400, -416, 3100, -404, -420, 0, 0],
  [0.19, -330, -390, 3110, -350, -396, 0, -0.04],
  [0.27, 500, -146, 3860, 386, -168, 0, -0.28],
  [0.35, 520, -146, 3600, 392, -166, 0, -0.31],
  [0.366, 520, -146, 3590, 392, -166, 0, -0.31],
];

type Layout = { phone: boolean; unit: number; distance: number; aspect: number; x: (v: number) => number; y: (v: number) => number };

/** The camera of the turn. It starts where the page is and ends on the approved path. */
export function createTurnCamera({ phone, unit, distance, aspect, x, y }: Layout) {
  // A window narrower than the design steps back a little, as on the approved path.
  const back = phone ? 1 : Math.min(1.45, Math.max(1, 1.6 / aspect));
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const path = curve([
    [0, ...rest],
    [BEAT.start, ...rest],
    ...(phone ? PHONE : DESKTOP).map(([t, ex, ey, ez, lx, ly, lz, roll]) => [
      t,
      x(lx) + (ex - lx) * unit * back,
      y(ly) + (ey - ly) * unit * back,
      (lz + (ez - lz) * back) * unit,
      x(lx),
      y(ly),
      lz * unit,
      roll,
    ]),
  ]);
  return (t: number, approved: number[]) => {
    const leave = ramp(t, ...BEAT.handoff);
    if (leave === 1) return approved;
    const own = path(t);
    return own.map((value, i) => value + (approved[i] - value) * leave);
  };
}
