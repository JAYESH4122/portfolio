import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Story time is counted in screens of scrolling. `--pace` in globals.css is how many
 * screens one unit really takes: 1 on wide screens, less on phones. The hero is
 * pinned until TIME.pin; from there it scrolls away and About rises.
 */
export const TIME = {
  /** He turns to his name, raises his hand, holds, and snaps. */
  turn: [0.02, 0.2],
  raise: [0.2, 0.315],
  wind: 0.365,
  snap: 0.39,
  /** The letters gain thickness while he turns. */
  solid: [0.03, 0.2],
  /** The ripple runs over the name. */
  ripple: [0.39, 0.55],
  /** The red field draws itself together into the full stop. */
  field: [0.4, 0.64],
  /** The camera leaves him. From `gone` on he is not drawn at all, and only from there on the pistol may be. */
  leave: [0.5, 0.68],
  gone: 0.684,
  /** Room for the pistol next to the name (on a phone: below it). */
  room: [0.684, 0.8],
  /** The pieces: from the first that leaves its letter to the last that locks. `piece` = how long one is on its way. */
  build: [0.69, 1.12],
  piece: 0.19,
  /** To the open chamber; the dot leaves the name and drops in; the slide closes. */
  load: [1.13, 1.22],
  dot: [1.16, 1.27],
  /** Without a pistol the dot takes its time. */
  dotAlone: [0.75, 1.2],
  close: [1.275, 1.32],
  aim: [1.26, 1.35],
  laser: [1.32, 1.36],
  shot: 1.46,
  /** The bullet reaches the first J. */
  hit: 1.9,
  pin: 2,
  /** The pieces turn into the headline of About. */
  land: [2.1, 2.66],
  /** From here on the bullet follows the page itself. */
  page: 2.6,
  end: 3.25,
} as const;

export type StoryState = {
  now: number;
  /** The scroll position, following the real one softly. */
  scroll: number;
  /** False on screens where the page is shown without the story. */
  playing: boolean;
};

/** Pixels of scrolling for one unit of story time. */
export const unitOf = (track: HTMLElement, hero: HTMLElement) => (track.offsetHeight - hero.offsetHeight) / TIME.pin;

/** Ties one number to the scroll position. Everything in the scene is worked out from it, so it runs backwards too. */
export function createHeroStory(track: HTMLElement, hero: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger);
  // On a slow device the picture must still catch up with the scroll in real time.
  gsap.ticker.lagSmoothing(0);
  const state: StoryState = { now: 0, scroll: 0, playing: false };
  const media = gsap.matchMedia();

  // Very short screens get the still hero: globals.css drops the pin at the same height.
  media.add("(min-height: 501px)", () => {
    gsap
      .timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: track,
          start: "top top",
          end: () => `+=${unitOf(track, hero) * TIME.end}`,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      })
      .fromTo(state, { now: 0 }, { now: TIME.end, duration: TIME.end }, 0)
      .to(hero.querySelector(".scroll-cue"), { autoAlpha: 0, duration: 0.08 }, 0.01);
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
