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
  /** He is gone: the camera steps back, so there is room for the pistol next to (on a phone: below) the letters. */
  room: [0.224, 0.25],
  /** The pieces: from the first one that leaves its letter to the last one that locks. */
  build: [0.224, 0.309],
  /** How long one piece is on its way. */
  piece: 0.04,
  /** The camera goes to the open chamber (on a phone the pistol comes along to its place) and waits there for the dot. */
  load: [0.303, 0.3185],
  /** It joins the approved path. From the end on, everything is the approved version. */
  handoff: [0.322, 0.33],
  /** The red dot leaves the name and drops into the open chamber. Clean mode: it flies alone, and takes its time. */
  dot: [0.31, 0.321],
  dotAlone: [0.25, 0.318],
  /** The slide closes over it. */
  close: [0.3215, 0.3265],
  /** The last O turns out of the bullet's way. */
  door: [0.31, 0.33],
  laser: [0.3265, 0.3298],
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
