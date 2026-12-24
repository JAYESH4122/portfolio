import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { EXTRA, SLOW } from "./pace";

/**
 * Story time runs from 0 to 1 over `--screens` screens of scrolling. The hero is
 * pinned until `--pin`; from there it scrolls away and About rises. Both
 * variables live in globals.css; "snap" moves the pin in Hero.tsx.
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
  /** From here on the bullet follows the page itself. */
  page: 0.93,
  end: 1.09,
} as const;

export type StoryState = {
  now: number;
  /** The scroll position, following the real one softly. */
  scroll: number;
  /** False on screens where the page is shown without the story. */
  playing: boolean;
};

/** Ties one number to the scroll position. Everything in the scene is worked out from it, so it runs backwards too. */
export function createHeroStory(track: HTMLElement, hero: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger);
  // On a slow device the picture must still catch up with the scroll in real time.
  gsap.ticker.lagSmoothing(0);
  const state: StoryState = { now: 0, scroll: 0, playing: false };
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
          end: () => `+=${((track.offsetHeight - hero.offsetHeight) / pin()) * (TIME.end + EXTRA)}`,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      })
      .fromTo(state, { now: 0 }, { now: SLOW.from, duration: SLOW.from }, 0)
      .fromTo(state, { now: SLOW.from }, { now: SLOW.to, duration: SLOW.to - SLOW.from + EXTRA, immediateRender: false })
      .fromTo(state, { now: SLOW.to }, { now: TIME.end, duration: TIME.end - SLOW.to, immediateRender: false })
      .to(hero.querySelector(".scroll-cue"), { autoAlpha: 0, duration: 0.05 }, 0.01);
    gsap.fromTo(state, { scroll: 0 }, {
      scroll: () => ScrollTrigger.maxScroll(window),
      ease: "none",
      scrollTrigger: { start: 0, end: "max", scrub: 0.5, invalidateOnRefresh: true },
    });
    state.playing = true;
    return () => {
      Object.assign(state, { now: 0, scroll: 0, playing: false });
    };
  });

  return {
    state,
    /** After the page has changed its height. */
    refresh: () => ScrollTrigger.refresh(),
    dispose: () => media.revert(),
  };
}
