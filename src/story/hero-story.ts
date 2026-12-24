import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Story time runs from 0 to 1 over `--screens` screens of scrolling. The hero is
 * pinned until `--pin`; from there it scrolls away and About rises. Both
 * variables live in globals.css.
 */
export const TIME = {
  /** The letters gain thickness. */
  solid: [0.015, 0.12],
  /** The photo has left the frame before the pistol comes in. */
  photoGone: 0.205,
  enter: [0.215, 0.285],
  laser: [0.265, 0.288],
  shot: 0.366,
  /** The bullet reaches the first P. */
  hit: 0.715,
  /** The pieces turn into the About headline. */
  land: [0.825, 0.95],
  end: 1.02,
} as const;

export type StoryState = { now: number };

/** Ties one number to the scroll position. Everything in the scene is worked out from it, so it runs backwards too. */
export function createHeroStory(track: HTMLElement, hero: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger);
  // On a slow device the picture must still catch up with the scroll in real time.
  gsap.ticker.lagSmoothing(0);
  const state: StoryState = { now: 0 };
  const media = gsap.matchMedia();

  // Very short screens get the still hero: globals.css drops the pin at the same height.
  media.add("(min-height: 501px)", () => {
    const pin = () => parseFloat(getComputedStyle(track).getPropertyValue("--pin"));
    gsap
      .timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: track,
          start: () => `top top+=${parseFloat(getComputedStyle(hero).top)}`,
          end: () => `+=${((track.offsetHeight - hero.offsetHeight) / pin()) * TIME.end}`,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      })
      .to(state, { now: TIME.end, duration: TIME.end }, 0)
      .to(hero.querySelector(".scroll-cue"), { autoAlpha: 0, duration: 0.05 }, 0.01);
    return () => {
      state.now = 0;
    };
  });

  return { state, dispose: () => media.revert() };
}
