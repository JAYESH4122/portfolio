/** Small helpers for motion that builds slowly, releases, and settles. */

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Starts and lands with no velocity and no acceleration: a heavy object. */
export const heavy = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Sudden release, long settle. */
export const release = (t: number) => 1 - (1 - t) ** 4;

export type Ease = (t: number) => number;
export const ramp = (p: number, from: number, to: number, ease: Ease = heavy) => ease(clamp01((p - from) / (to - from)));

/**
 * Smooth curve through [progress, value] keys that never overshoots them
 * (monotone cubic), so nothing bounces.
 */
export function track(keys: readonly (readonly [number, number])[]) {
  const n = keys.length;
  const slope = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]));
  const tangent = keys.map((_, i) => {
    if (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0) return 0;
    return (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  return (x: number) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const t = (x - keys[i][0]) / h;
    const a = t * t * (3 - 2 * t);
    const b = t * (1 - t) * (1 - t) * h;
    const c = t * t * (t - 1) * h;
    return mix(keys[i][1], keys[i + 1][1], a) + b * tangent[i] + c * tangent[i + 1];
  };
}
