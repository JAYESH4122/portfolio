import { MathUtils } from "three";

export type V3 = [number, number, number];

/** 0 before `from`, 1 after `to`, smooth in between. */
export const ramp = (t: number, from: number, to: number) => MathUtils.smootherstep(t, from, to);
/** The same with a hard start and a long, soft end. */
export const settle = (t: number, from: number, to: number) => 1 - (1 - MathUtils.clamp((t - from) / (to - from), 0, 1)) ** 3;

/** Same numbers every time, so the scene is identical on every visit and in both directions. */
export function random(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/**
 * A smooth curve through keys of [time, ...values]. It never swings past a key
 * (monotone cubic), so a camera on it cannot overshoot into a letter.
 */
export function curve(keys: number[][]) {
  const n = keys.length;
  const size = keys[0].length - 1;
  const slopes = keys.map((key, i) =>
    Array.from({ length: size }, (_, c) => {
      if (i === 0 || i === n - 1) return 0;
      const before = (key[c + 1] - keys[i - 1][c + 1]) / (key[0] - keys[i - 1][0]);
      const after = (keys[i + 1][c + 1] - key[c + 1]) / (keys[i + 1][0] - key[0]);
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    }),
  );
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    const i = keys.findIndex((key) => key[0] > t) - 1;
    const h = keys[i + 1][0] - keys[i][0];
    const s = (t - keys[i][0]) / h;
    const [s2, s3] = [s * s, s * s * s];
    return slopes[i].map(
      (_, c) =>
        (2 * s3 - 3 * s2 + 1) * keys[i][c + 1] +
        (s3 - 2 * s2 + s) * h * slopes[i][c] +
        (3 * s2 - 2 * s3) * keys[i + 1][c + 1] +
        (s3 - s2) * h * slopes[i + 1][c],
    );
  };
}
