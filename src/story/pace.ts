import { HERO_INTRO } from "@/config/site";

/**
 * "snap" has more to show than the approved opening, so this stretch of the story
 * takes twice the scrolling. What comes after it only starts later.
 */
export const SLOW = HERO_INTRO === "snap" ? { from: 0.17, to: 0.33, times: 2 } : { from: 0, to: 0, times: 1 };
/** Scrolling added by it, in story time. */
export const EXTRA = (SLOW.to - SLOW.from) * (SLOW.times - 1);
