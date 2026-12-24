import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { StoryMode } from "@/config/site";

/**
 * Story time runs from 0 to 1 over `--screens` screens of scrolling. The hero is
 * pinned until `--pin`; after that it scrolls away while the bullet dives ahead
 * of the About section. Both variables live in globals.css.
 */
const END = 1.12;
const SHOT = 0.425;
const HIT = 0.75;
/** Moments that also play something in real time when passed going forwards. */
export const CUES = { shot: SHOT, hit: HIT };
/** The wall the bullet breaks: distance along the flight in screen widths, height as a share of the canvas. */
export const WALL = { at: 2.1, y: 0.02 };

const START = {
  now: 0,
  /** 0 = photo, 1 = what is behind the panel. */
  swap: 0,
  laser: 0,
  /** Breathing and pointer parallax: 1 = on, 0 = everything holds still. */
  alive: 1,
  slide: 0,
  casing: 0,
  smoke: 0,
  /** Millimetres the bullet has left its starting place. */
  leave: 0,
  /** 0 = camera stays with the pistol, 1 = camera goes with the bullet. */
  follow: 0,
  /** Size of the bullet: 0 = as fired, `close` = close-up, `small` = beside the text. */
  close: 0,
  small: 0,
  /** Distance flown, in screen widths. */
  travel: 0,
  /** Place on screen, from the centre, as a share of its size. */
  x: 0,
  y: WALL.y,
  yaw: 0,
  /** 0 = flies right, 1 = points down. */
  turn: 0,
  trail: 0,
  ripple: 0,
  grid: 1,
  breach: 0,
};
export type StoryState = typeof START;

const PHASES: Record<StoryMode, [from: number, name: string][]> = {
  shot: [[0, "Standby"], [0.255, "Aim"], [0.35, "Hold"], [SHOT, "Shot"], [0.47, "Slow motion"], [HIT, "Breach"]],
  clean: [[0, "Standby"], [0.255, "Line up"], [0.35, "Hold"], [SHOT, "Go"], [0.47, "Slow motion"], [HIT, "Breach"]],
};

/** Ties the hero to the scroll position. Every value depends only on where the page is, so it runs backwards too. */
export function createHeroStory(track: HTMLElement, hero: HTMLElement, mode: StoryMode, still: boolean) {
  gsap.registerPlugin(ScrollTrigger);
  const state: StoryState = { ...START };
  const phase = hero.querySelector<HTMLElement>("[data-phase]")!;
  const media = gsap.matchMedia();
  const last = still ? 0.5 : END;

  // Very short screens get the still hero: globals.css drops the pin at the same height.
  media.add("(min-height: 501px)", () => {
    const pin = () => parseFloat(getComputedStyle(track).getPropertyValue("--pin"));
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: track,
        start: () => `top top+=${parseFloat(getComputedStyle(hero).top)}`,
        end: () => `+=${((track.offsetHeight - hero.offsetHeight) / pin()) * last}`,
        scrub: still ? true : 0.5,
        invalidateOnRefresh: true,
      },
      onUpdate() {
        const name = PHASES[mode].findLast(([from]) => state.now >= from)![1];
        if (phase.textContent !== name) phase.textContent = name;
      },
    });
    const to = (at: number, until: number, values: { [K in keyof StoryState]?: number | (() => number) }, ease = "none") =>
      timeline.to(state, { ...values, duration: until - at, ease }, at);

    /** The bullet comes down on the line between the two skill lists, or beside the text on a phone. */
    const lane = () => {
      const line = document.querySelector("#expertise .skills:last-child")?.getBoundingClientRect();
      return line && innerWidth >= 900 ? line.left / hero.offsetWidth - 0.5 : 0.41;
    };

    const panel = hero.querySelector(".hero-panel");
    to(0, last, { now: last });
    timeline.to(hero.querySelector(".scroll-cue"), { autoAlpha: 0, duration: 0.03 }, 0.12);

    if (still) {
      // Reduced motion: plain fades instead of slides and wipes, and the story ends with the shot.
      timeline.to(hero, { "--copy": 0, duration: 0.05 }, 0.17);
      timeline.fromTo(panel, { xPercent: 0, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.025, immediateRender: false }, 0.23);
      timeline.to(panel, { autoAlpha: 0, duration: 0.025 }, 0.26);
    } else {
      timeline.to(hero, { "--slide": 1, duration: 0.085, ease: "power2.in" }, 0.15);
      timeline.fromTo(panel, { xPercent: 101, autoAlpha: 1 }, { xPercent: 0, duration: 0.032, ease: "power2.inOut" }, 0.222);
      timeline.to(panel, { xPercent: -101, duration: 0.032, ease: "power2.inOut" }, 0.257);
    }
    timeline.set(state, { swap: 1 }, 0.2555);
    to(0.298, 0.343, { laser: 1 }, "power1.in");
    to(0.32, 0.35, { alive: 0 });

    // The shot: the slide snaps back and returns while casing and bullet leave.
    to(SHOT, SHOT + 0.006, { slide: 1 });
    to(SHOT + 0.012, SHOT + 0.03, { slide: 0 }, "power1.inOut");
    to(SHOT + 0.004, SHOT + 0.074, { casing: 1 });
    to(SHOT + 0.002, 0.46, { leave: 66 }, "power1.in");
    to(SHOT + 0.006, 0.45, { smoke: 1 });

    if (!still) {
      // Slow motion: the camera closes in on the bullet and flies along.
      to(0.46, 0.53, { follow: 1, close: 1 }, "power2.inOut");
      to(0.46, 0.53, { travel: 0.4 }, "power1.in");
      to(0.53, HIT, { travel: WALL.at });
      to(0.47, 0.53, { trail: 1 });
      to(0.49, 0.56, { ripple: 1, alive: 0.6 });
      to(0.55, 0.65, { yaw: 0.16 }, "sine.inOut");
      to(0.65, 0.74, { yaw: 0 }, "sine.inOut");

      // Breach: a short, slow push through the wall, then everything is let go.
      to(HIT, 0.93, { breach: 1 }, "power1.inOut");
      to(HIT, 0.81, { travel: WALL.at + 0.1 });
      to(0.81, 0.9, { travel: WALL.at + 0.42 }, "power1.inOut");
      to(0.79, 0.86, { ripple: 0, grid: 0 });
      to(0.8, 0.92, { small: 1, trail: 0.7 }, "power2.inOut");

      // It turns down and leads the page to the About section.
      to(0.82, 0.92, { x: lane }, "power1.inOut");
      to(0.86, 0.92, { turn: 1 }, "sine.inOut");
      to(0.81, 0.86, { y: 0.07 }, "sine.out");
      to(0.86, 0.93, { y: -0.27 }, "power1.in");
      to(0.93, 1, { y: -0.2 }, "sine.inOut");
      to(1, END, { y: -0.75 }, "power1.in");
    }

    return () => {
      Object.assign(state, START);
      phase.textContent = "Standby";
      hero.style.removeProperty("--slide");
      hero.style.removeProperty("--copy");
    };
  });

  return { state, dispose: () => media.revert() };
}
