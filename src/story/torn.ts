/** Uneven, and the same on every visit. */
export const rough = (i: number) => {
  const value = Math.sin(i * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * A sheet that was torn off at the top, and at the bottom if `both`, as a clip-path.
 * `depth` = how deep the tears go in pixels, `out` = how far the pale fibres reach beyond.
 */
export function tornSheet(seed: number, depth: number, both = true, out = 0) {
  const steps = 44;
  const edge = (side: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const uneven = rough(seed + i * 3 + side * 211) * depth * 0.7 + (rough(seed + i * 7 + side) > 0.8 ? depth * 0.3 : 0);
      return [((i / steps) * 100).toFixed(1), Math.max(0, uneven + 6 - out * (0.4 + rough(seed + i * 5) * 0.6))] as const;
    });
  const top = edge(1).map(([x, y]) => `${x}% ${y.toFixed(1)}px`);
  const bottom = both ? edge(2).reverse().map(([x, y]) => `${x}% calc(100% - ${y.toFixed(1)}px)`) : ["100% 100%", "0% 100%"];
  return `polygon(${[...top, ...bottom].join(",")})`;
}
