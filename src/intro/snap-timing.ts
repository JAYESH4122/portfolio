/** The snap opening, in story time (0.366 = the shot, as in the approved version). */
export const SNAP = {
  /** The photo on the page hands over to the frames. */
  start: 0.05,
  /** The letters gain depth while he turns to them. */
  solid: [0.05, 0.13],
  /** The breathing and the pointer come to rest before the snap. */
  calm: [0.115, 0.135],
  /** The ripple starts, on the frame in which the fingers let go. */
  snap: 0.1795,
  /** The ripple crosses the headline. */
  ripple: [0.1795, 0.226],
  /** The camera leaves him. At the end he is completely out of the frame. */
  leave: [0.18, 0.22],
  /** From here on he is not drawn at all, and only from here on the pistol may be. */
  gone: 0.222,
  /** The camera joins the approved path. From the end on, everything is the approved version. */
  handoff: [0.24, 0.33],
  /** The pistol comes in on its own. Stands in for the assembly out of the letters (next step). */
  enter: [0.25, 0.318],
  laser: [0.31, 0.328],
} as const;

/** Before this moment nothing has moved, so the opening can still be chosen without a jump. */
export const CHOOSE = 0.03;

/** The photo for a moment of the story, numbered as the desktop files are. One at a time, never two. */
const FROM: [time: number, frame: number][] = [
  // He turns: slow at first, slow at the end.
  ...Array.from({ length: 14 }, (_, i): [number, number] => {
    const s = i / 14;
    return [SNAP.start + (SNAP.solid[1] - SNAP.start) * (s + 0.09 * Math.sin(2 * Math.PI * s)), i + 2];
  }),
  // The hand rises ...
  ...Array.from({ length: 9 }, (_, i): [number, number] => [0.13 + 0.0025 * i, i + 16]),
  // ... holds ...
  [0.1525, 25], [0.157, 26], [0.162, 27], [0.168, 28], [0.173, 29],
  // ... and snaps.
  [SNAP.snap, 30], [0.183, 31], [0.187, 32],
];
export const frameAt = (t: number) => FROM.reduce((frame, [time, number]) => (t >= time ? number : frame), 1);
