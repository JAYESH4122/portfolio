/** Widths of Anton's capitals, in thousandths of the font size. Lets a title fill its poster without measuring in the browser. */
const WIDTHS: Record<string, number> = {
  A: 485, B: 479, C: 474, D: 493, E: 412, F: 399, G: 485, H: 499, I: 227, J: 466, K: 472, L: 397, M: 746, N: 498, O: 486, P: 472, Q: 494, R: 477, S: 461,
  T: 396, U: 474, V: 469, W: 712, X: 484, Y: 446, Z: 410, " ": 234, "&": 520, "-": 311, ".": 229, "'": 214, "1": 331,
};
/** Longer titles are set in two lines. */
const LONGEST = 5.2;

const widthOf = (text: string) => [...text.toUpperCase()].reduce((sum, char) => sum + (WIDTHS[char] ?? 494), 0) / 1000;

/** The lines a title is set in, and the width of the widest one in em. */
export function fitTitle(title: string): { lines: string[]; width: number } {
  const words = title.split(" ");
  let best = { lines: [title], width: widthOf(title) };
  if (best.width <= LONGEST) return best;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map(widthOf));
    if (width < best.width) best = { lines, width };
  }
  return best;
}
