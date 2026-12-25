/**
 * Story time is counted in screens of scrolling. `--pace` in globals.css is how many
 * screens one unit really takes: 1 on wide screens, less on phones. The hero is
 * pinned until TIME.pin; from there it scrolls away and About rises.
 *
 * Up to the snap there is less to see than after it, so that part takes less
 * scrolling: `--units` in globals.css is TIME.pin without what is saved there.
 */
export const TIME = {
  /** He turns to his name, raises his hand, holds, and snaps. */
  turn: [0.02, 0.2],
  raise: [0.2, 0.325],
  wind: 0.345,
  /** From here on the snap plays by itself, at its natural speed. */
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

/**
 * Ties one number to the scroll position. Everything in the scene is worked out
 * from it, so it runs backwards too. This is the only smoothing there is: it takes
 * the steps out of a mouse wheel, and touch, which is smooth already, gets less of it.
 */
export function createHeroStory(track: HTMLElement, hero: HTMLElement) {
  const state: StoryState = { now: 0, scroll: 0, playing: false };
  const cue = hero.querySelector<HTMLElement>(".scroll-cue")!;
  // Very short screens get the still hero: globals.css drops the pin at the same height.
  const tall = window.matchMedia("(min-height: 501px)");
  const touch = window.matchMedia("(pointer: coarse)");
  let [unit, lead, top] = [1, 1, 0];
  let last = 0;

  const measure = () => {
    const units = parseFloat(getComputedStyle(track).getPropertyValue("--units"));
    unit = (track.offsetHeight - hero.offsetHeight) / units;
    lead = 1 - (TIME.pin - units) / TIME.snap;
    top = track.getBoundingClientRect().top + window.scrollY;
    state.playing = tall.matches;
    if (!state.playing) state.now = 0;
  };
  /** Scroll position of a moment. */
  const scrollOf = (t: number) => top + unit * (t < TIME.snap ? t * lead : t - TIME.snap * (1 - lead));
  const timeOf = (scroll: number) => {
    const s = Math.max(0, (scroll - top) / unit);
    return Math.min(TIME.end, s < TIME.snap * lead ? s / lead : s + TIME.snap * (1 - lead));
  };
  measure();
  window.addEventListener("resize", measure);

  return {
    state,
    scrollOf,
    /** Once per frame. `time` in milliseconds. */
    step(time: number) {
      const passed = Math.min(100, time - last);
      if (passed <= 0) return;
      last = time;
      if (!state.playing) return;
      const follow = 1 - Math.exp(-passed / (touch.matches ? 30 : 75));
      const goal = window.scrollY;
      const scroll = state.scroll + (goal - state.scroll) * follow;
      state.scroll = Math.abs(goal - scroll) < 0.4 ? goal : scroll;
      state.now = timeOf(state.scroll);
      const seen = Math.min(1, Math.max(0, 1 - (state.now - 0.01) / 0.08));
      cue.style.opacity = seen === 1 ? "" : String(seen);
      cue.style.visibility = seen ? "" : "hidden";
    },
    /** After the page has changed its height. */
    refresh: measure,
    dispose() {
      window.removeEventListener("resize", measure);
      cue.style.opacity = cue.style.visibility = "";
      Object.assign(state, { now: 0, scroll: 0, playing: false });
    },
  };
}
