import { TIME } from "@/story/hero-story";
import type { PhotoSet } from "./frames";

const within = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The speed of the clips the photos come from. */
const PER_SECOND = 24;

/**
 * Which photo belongs to a moment. Up to the snap the scroll position decides. The
 * snap itself is a movement of a third of a second, so it plays on its own clock:
 * forwards once its point is reached, backwards when that is scrolled back past.
 */
export function createPose(set: PhotoSet) {
  const count = set.snap[1] - set.snap[0] + 1;
  let played = 0;

  const scrolled = (t: number) => {
    const pick = ([first, last]: readonly [number, number], share: number) => first + Math.min(last - first, Math.floor(share * (last - first + 1)));
    if (t < TIME.turn[0]) return 0;
    if (t >= TIME.wind) return pick(set.wind, within(t, TIME.wind, TIME.snap));
    if (!set.turn) return pick(set.raise, within(t, TIME.turn[0], TIME.raise[1]));
    if (t >= TIME.raise[0]) return pick(set.raise, within(t, ...TIME.raise));
    // Slow at first, slow at the end.
    const s = within(t, ...TIME.turn);
    return pick(set.turn, s - 0.06 * Math.sin(2 * Math.PI * s));
  };

  return {
    /** Moves the clock on. True while the snap is playing. */
    step(t: number, seconds: number) {
      const goal = t >= TIME.snap ? 1 : 0;
      // Far from the snap there is nothing left to play: a fast scroll never sees a late photo.
      if (t < TIME.wind - 0.02) played = 0;
      else if (t > TIME.snap + 0.14) played = 1;
      else if (played !== goal) {
        const step = (seconds * PER_SECOND) / count;
        played = goal ? Math.min(1, played + step) : Math.max(0, played - step);
      }
      return played !== goal;
    },
    /** Counts from 1; 0 = still the photo of the page. */
    photo: (t: number) => (played > 0 ? set.snap[0] + Math.min(count - 1, Math.floor(played * count)) : scrolled(Math.min(t, TIME.snap - 0.0001))),
  };
}
