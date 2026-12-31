/**
 * The moments of the story. They say what happens in which order and how the parts
 * overlap; how much scrolling each part takes is set below, for phones on its own.
 * The hero is pinned until TIME.pin; from there it scrolls away and About rises.
 */
export const TIME = {
  /** He turns to his name, raises his hand, holds, and snaps. */
  turn: [0.02, 0.2],
  raise: [0.2, 0.325],
  wind: 0.345,
  /** From here on the snap plays by itself, at its natural speed. */
  snap: 0.39,
  /** Until here the page is flat. The ripple of the snap makes the letters solid, one after the other. */
  solid: [0.39, 0.55],
  /** The ripple runs over the name. */
  ripple: [0.39, 0.55],
  /** The red field draws itself together into the full stop. */
  field: [0.4, 0.64],
  /** The camera leaves him. From `gone` on he is not drawn at all. */
  leave: [0.5, 0.68],
  gone: 0.684,
  /** The camera comes round to the end of the name. */
  aim: [0.7, 0.98],
  /** The full stop leaves the name, turns into a card and lies ready beside the last letter. */
  dot: [0.7, 0.98],
  /** Until here it is drawn back. Then it is thrown along the name, and cuts every letter in two. */
  go: 1.06,
  /** It reaches the first J. */
  hit: 1.5,
  pin: 1.6,
  /** The pieces turn into the headline of About. */
  land: [1.7, 2.26],
  /** From here on the card follows the page itself. */
  page: 2.2,
  end: 2.85,
} as const;

/** Screens of scrolling, and the moment that belongs to them. In between it runs evenly. */
type Beats = readonly (readonly [screens: number, moment: number])[];
const WIDE: Beats = [[0, 0], [0.312, TIME.snap], [1.522, TIME.pin], [1.522 + TIME.end - TIME.pin, TIME.end]];
const PHONE: Beats = [
  [0, 0],
  // He stands still.
  [0.15, TIME.turn[0]],
  // His hand rises.
  [0.5, TIME.snap],
  // The snap, and the finished pose.
  [0.85, TIME.field[0]],
  // The red field becomes the full stop, and he leaves.
  [1.1, TIME.gone],
  // The full stop comes out of the name.
  [1.4, TIME.go],
  // It rolls along the name.
  [1.85, TIME.pin],
  [2.85, TIME.end],
];

/**
 * Phones: one swipe covers a whole screen in a blink. The page always follows the
 * thumb, but the story never runs through these parts in less than this many
 * seconds, down and up. Then it catches up.
 */
const LEAST = [
  { from: 0, to: 0.15, down: 0.1, up: 0.05 },
  { from: 0.15, to: 0.5, down: 0.38, up: 0.3 },
  { from: 0.5, to: 0.85, down: 0.76, up: 0.26 },
  { from: 0.85, to: 1.1, down: 0.5, up: 0.35 },
];
/** Elsewhere: screens per second while it catches up, and how fast it gets there. */
const FASTEST = 4;
const GAIN = 9;
/** This far below the hero there is nothing left to catch up with. */
const PAST = 0.5;
/** Scrolling up, the story waits here until his fingers are back. */
const FINGERS = 0.472;
/**
 * The ripple belongs to the snap, so on phones it runs by itself too: it starts as the fingers
 * meet and has crossed the name before the red field moves. `from` and `back` = screens where it
 * starts and where it is taken back, `wait` = seconds until the fingers meet, `speed` = moments
 * per second, `length` = until the last letter is calm again.
 */
const WAVE = { from: 0.5, back: 0.48, wait: 0.17, speed: 0.32, length: 0.3 };
/** Wide screens: the same, measured from the moment of the snap. However slowly the page is scrolled, the plain page is never left half open. */
const WIDE_WAVE = { wait: 0.1, speed: 0.36, length: 0.26 };

const read = (beats: Beats, value: number, from: 0 | 1) => {
  const to = 1 - from;
  let i = 1;
  while (i < beats.length - 1 && beats[i][from] < value) i++;
  const [a, b] = [beats[i - 1], beats[i]];
  return a[to] + ((b[to] - a[to]) * (value - a[from])) / (b[from] - a[from]);
};

export type StoryState = {
  now: number;
  /** The moment for the ripple and what it stirs. */
  wave: number;
  /** The scroll position, following the real one softly. */
  scroll: number;
  /** False on screens where the page is shown without the story. */
  playing: boolean;
  /** Set by the view while the snap is not fully taken back. */
  snapped: boolean;
};

/**
 * Ties one number to the scroll position. Everything in the scene is worked out
 * from it, so it runs backwards too. This is the only smoothing there is: it takes
 * the steps out of a mouse wheel, and touch, which is smooth already, gets less of it.
 */
export function createHeroStory(track: HTMLElement, hero: HTMLElement) {
  const state: StoryState = { now: 0, wave: 0, scroll: 0, playing: false, snapped: false };
  const cue = hero.querySelector<HTMLElement>(".scroll-cue")!;
  // Very short screens get the still hero: globals.css drops the pin at the same height.
  const tall = window.matchMedia("(min-height: 501px)");
  const wide = window.matchMedia("(min-width: 900px)");
  const touch = window.matchMedia("(pointer: coarse)");
  let beats = WIDE;
  let [screen, top] = [1, 0];
  let last = 0;
  /** Phones: where the story is, in screens, how fast it moves, and how much it is catching up, 0 to 1. */
  let at = -1;
  let speed = 0;
  let late = 0;
  /** Phones: seconds the ripple has been running, and whether it should be. */
  let rippled = 0;
  let rippling = false;

  const measure = () => {
    beats = wide.matches ? WIDE : PHONE;
    screen = (track.offsetHeight - hero.offsetHeight) / read(beats, TIME.pin, 1);
    top = track.getBoundingClientRect().top + window.scrollY;
    state.playing = tall.matches;
    if (!state.playing) state.now = state.wave = 0;
  };
  /** Scroll position of a moment. */
  const scrollOf = (t: number) => top + screen * read(beats, t, 1);
  const timeOf = (screens: number) => Math.min(TIME.end, read(beats, Math.max(0, screens), 0));
  measure();
  // Coming back from a project, the page is already scrolled: start there instead of playing up to it.
  state.scroll = window.scrollY;
  window.addEventListener("resize", measure);

  /** Moves the story towards the scroll position `goal`, both in screens. */
  const follow = (goal: number, seconds: number) => {
    const pinned = read(beats, TIME.pin, 1);
    if (at < 0 || (goal > pinned + PAST && at < pinned)) {
      at = goal;
      speed = late = 0;
      return;
    }
    const step = 0.004;
    for (let left = seconds; left > 0; left -= step) {
      const h = Math.min(step, left);
      const gap = goal - at;
      if (Math.abs(gap) < 0.0005) {
        at = goal;
        speed = late = 0;
        return;
      }
      const down = gap > 0;
      const part = LEAST.find(({ from, to }) => (down ? at >= from && at < to : at > from && at <= to));
      const most = part ? (part.to - part.from) / (down ? part.down : part.up) : FASTEST;
      const wanted = Math.abs(gap) / (0.03 + 0.09 * late);
      late = wanted > most ? 1 : Math.max(0, late - h / 0.5);
      speed = Math.min(wanted, most, late ? Math.max(speed, 0) + GAIN * h : Infinity);
      at += (down ? 1 : -1) * Math.min(speed * h, Math.abs(gap));
      if (!down && state.snapped && goal < FINGERS && at < FINGERS) at = FINGERS;
    }
  };

  return {
    state,
    scrollOf,
    /** Once per frame. `time` in milliseconds. */
    step(time: number) {
      const passed = Math.min(100, time - last);
      const real = Math.min(250, time - last);
      if (passed <= 0) return;
      last = time;
      if (!state.playing) return;
      const goal = window.scrollY;
      const scroll = state.scroll + (goal - state.scroll) * (1 - Math.exp(-passed / (touch.matches ? 30 : 75)));
      state.scroll = Math.abs(goal - scroll) < 0.4 ? goal : scroll;
      if (beats === PHONE) {
        follow(Math.max(0, (goal - top) / screen), real / 1000);
        state.now = timeOf(at);
        if (at >= WAVE.from) rippling = true;
        else if (at < WAVE.back) rippling = false;
        const whole = WAVE.wait + WAVE.length / WAVE.speed;
        // Coming from far below there is no ripple to be seen.
        if (at > 1.2) rippled = whole;
        else rippled = Math.min(whole, Math.max(0, rippled + (real / 1000) * (rippling ? 1 : -3)));
        const wave = TIME.ripple[0] + Math.max(0, rippled - WAVE.wait) * WAVE.speed;
        state.wave = rippled ? wave : Math.min(state.now, TIME.ripple[0]);
      } else {
        at = -1;
        const now = (state.now = timeOf((state.scroll - top) / screen));
        const whole = WIDE_WAVE.wait + WIDE_WAVE.length / WIDE_WAVE.speed;
        // Coming from further down there is no wave to be seen.
        if (now > TIME.ripple[0] + WIDE_WAVE.length) rippled = whole;
        else rippled = Math.min(whole, Math.max(0, rippled + (real / 1000) * (now >= TIME.snap ? 1 : -3)));
        // Scrolling can hurry it, never hold it back.
        state.wave = rippled ? Math.max(now, TIME.ripple[0] + Math.max(0, rippled - WIDE_WAVE.wait) * WIDE_WAVE.speed) : now;
      }
      const seen = Math.min(1, Math.max(0, 1 - (state.now - 0.01) / 0.08));
      cue.style.opacity = seen === 1 ? "" : String(seen);
      cue.style.visibility = seen ? "" : "hidden";
    },
    /** After the page has changed its height. */
    refresh: measure,
    dispose() {
      window.removeEventListener("resize", measure);
      cue.style.opacity = cue.style.visibility = "";
      Object.assign(state, { now: 0, wave: 0, scroll: 0, playing: false });
    },
  };
}
