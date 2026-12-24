/** The turn opening, in story time (0.366 = the shot, the same moment as in the approved version). */
export const BEAT = {
  /** Frame 1 takes over from the photo. */
  start: 0.05,
  /** The letters gain thickness while the head turns. */
  solid: [0.05, 0.11],
  /** The first and the last frame. From the last one on the figure stands completely still. */
  frames: [0.05, 0.27],
  /** The figure grows from its place on the page to its place behind the pistol. Later than the draw, so the hand is seen leaving the pocket. */
  approach: [0.165, 0.27],
  /** The pistol can be seen: the hand starts to leave the pocket. */
  draw: 0.116,
  laser: [0.212, 0.224],
  /** The dot travels over PORTFOLIO, from the T to the last O. */
  sweep: [0.22, 0.262],
  /** After the shot the camera leaves the figure and joins the approved path. From the end on, everything is the approved version. */
  handoff: [0.367, 0.41],
} as const;

/** Before this moment nothing has moved, so the opening can still be chosen without a jump. */
export const CHOOSE = 0.03;
