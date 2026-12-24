import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { StoryMode } from "@/config/site";

/**
 * Story time runs from 0 to 1 over the whole pinned hero (4 screens on desktop).
 * Built so far: 0 to 0.5. `--story-length` in globals.css must hold the same end.
 */
const END = 0.5;
export const SHOT = 0.425;

export type StoryState = {
  /** 0 = photo, 1 = what is behind the panel. */
  swap: number;
  laser: number;
  /** Breathing and pointer parallax: 1 = on, 0 = everything holds still. */
  alive: number;
  slide: number;
  casing: number;
  bullet: number;
  now: number;
};

const PHASES: Record<StoryMode, [from: number, name: string][]> = {
  shot: [[0, "Standby"], [0.255, "Aim"], [0.35, "Hold"], [SHOT, "Shot"]],
  clean: [[0, "Standby"], [0.255, "Line up"], [0.35, "Hold"], [SHOT, "Go"]],
};

/** Ties the hero to the scroll position. Every value depends only on where the page is, so it runs backwards too. */
export function createHeroStory(track: HTMLElement, hero: HTMLElement, mode: StoryMode, still: boolean) {
  gsap.registerPlugin(ScrollTrigger);
  const state: StoryState = { swap: 0, laser: 0, alive: 1, slide: 0, casing: 0, bullet: 0, now: 0 };
  const phase = hero.querySelector<HTMLElement>("[data-phase]")!;
  const media = gsap.matchMedia();

  // Very short screens get the still hero: globals.css drops the pin at the same height.
  media.add("(min-height: 501px)", () => {
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: track,
        start: () => `top top+=${parseFloat(getComputedStyle(hero).top)}`,
        end: "bottom bottom",
        scrub: still ? true : 0.5,
        invalidateOnRefresh: true,
      },
      onUpdate() {
        const { now } = state;
        const name = PHASES[mode].findLast(([from]) => now >= from)![1];
        if (phase.textContent !== name) phase.textContent = name;
      },
    });
    const panel = hero.querySelector(".hero-panel");
    timeline.to(state, { now: END, duration: END }, 0);
    timeline.to(hero.querySelector(".scroll-cue"), { autoAlpha: 0, duration: 0.03 }, 0.12);

    if (still) {
      // Reduced motion: plain fades instead of slides and wipes.
      timeline.to(hero, { "--copy": 0, duration: 0.05 }, 0.17);
      timeline.fromTo(panel, { xPercent: 0, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.025, immediateRender: false }, 0.23);
      timeline.to(panel, { autoAlpha: 0, duration: 0.025 }, 0.26);
    } else {
      timeline.to(hero, { "--slide": 1, duration: 0.085, ease: "power2.in" }, 0.15);
      timeline.fromTo(panel, { xPercent: 101, autoAlpha: 1 }, { xPercent: 0, duration: 0.032, ease: "power2.inOut" }, 0.222);
      timeline.to(panel, { xPercent: -101, duration: 0.032, ease: "power2.inOut" }, 0.257);
    }
    timeline.set(state, { swap: 1 }, 0.2555);
    timeline.to(state, { laser: 1, duration: 0.045, ease: "power1.in" }, 0.298);
    timeline.to(state, { alive: 0, duration: 0.03 }, 0.32);
    // The shot: slide snaps back and returns while casing and bullet leave.
    timeline.to(state, { bullet: 1, duration: 0.068, ease: "power1.in" }, SHOT);
    timeline.to(state, { slide: 1, duration: 0.006 }, SHOT);
    timeline.to(state, { slide: 0, duration: 0.018, ease: "power1.inOut" }, SHOT + 0.012);
    timeline.to(state, { casing: 1, duration: 0.07 }, SHOT + 0.004);

    return () => {
      Object.assign(state, { swap: 0, laser: 0, alive: 1, slide: 0, casing: 0, bullet: 0, now: 0 });
      phase.textContent = "Standby";
      hero.style.removeProperty("--slide");
      hero.style.removeProperty("--copy");
    };
  });

  return { state, dispose: () => media.revert() };
}
