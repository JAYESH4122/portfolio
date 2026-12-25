/**
 * The opening of Work: a sheet lies over all projects, one shot goes across, and the
 * paper unzips behind it. The sheet is cut into upright strips above and below the tear;
 * every strip is only moved and slanted, so together they bend like paper and stay cheap.
 * No three.js in here, so the sheet also opens when there is no 3D.
 */

import { rough } from "./torn";

/** Screens of scrolling: the bullet comes in, it leaves again, the cards behind the sheet come to the front one by one, and all of it. */
export const RIP = { enter: 0.08, exit: 0.5, browse: [0.86, 1.6], screens: 1.7 } as const;
/** How far behind the bullet the sheet is completely gone, in widths of the window. */
const TAIL = 0.62;
/** From here on everything is open. */
export const OPENED = RIP.enter + (RIP.exit - RIP.enter) * (1 + TAIL) + 0.02;

/** The tear rises a little on its way, right through the heading, as shares of the visible height. */
const LINE = [0.535, 0.465];
/** Room for the torn edge and its shadow. */
const EDGE = 16;
const SHADE = 54;

/** Height of the tear at `x`, from the top of the sheet. */
export const tearLine = (x: number, width: number, view: number) => (LINE[0] + (LINE[1] - LINE[0]) * (x / width)) * view;

type Strip = { top: HTMLElement; bottom: HTMLElement };
export type Rip = {
  width: number;
  paint: (tip: number) => void;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** False where the projects simply follow the heading: reduced motion, very short screens. */
export const isHeld = (track: HTMLElement) => getComputedStyle(track.firstElementChild!).position === "sticky";

/** How far the section has been held in view, and how far it can be, in pixels. */
export function ripHold(track: HTMLElement) {
  const stage = track.firstElementChild as HTMLElement;
  return { held: stage.getBoundingClientRect().top - track.getBoundingClientRect().top, extra: track.offsetHeight - stage.offsetHeight };
}

/** Without a bullet to follow: how far the tear has come, in pixels. Goes on beyond the window until all is open. */
export const tipAt = (now: number, width: number) => ((now - RIP.enter) / (RIP.exit - RIP.enter)) * width;

/** How far the cards have been gone through, 0 to 1, at a share of the hold. */
export const browsed = (share: number) => clamp((share * RIP.screens - RIP.browse[0]) / (RIP.browse[1] - RIP.browse[0]));

/** Cuts the sheet for the current size of the window. */
export function cutSheet(track: HTMLElement): Rip {
  const stage = track.firstElementChild as HTMLElement;
  const sheet = stage.querySelector<HTMLElement>(".cover-sheet")!;
  const strips = stage.querySelector<HTMLElement>(".cover-strips")!;
  const panels = [...stage.querySelectorAll<HTMLElement>(".panel")];
  const { offsetWidth: width, offsetHeight: height } = stage;
  const count = width < 900 ? 10 : 18;
  const each = Math.ceil(width / count);
  const view = Math.min(height, window.innerHeight);
  const line = (x: number) => tearLine(x, width, view);
  const step = width < 900 ? 9 : 15;

  const make = (name: string, parent: HTMLElement) => {
    const element = document.createElement("div");
    element.className = name;
    parent.append(element);
    return element;
  };
  strips.replaceChildren();
  const cut: Strip[] = Array.from({ length: count }, (_, i) => {
    const from = i * each;
    // One pixel more than needed, so no gap shows between two strips.
    const wide = each + 1;
    const xs = [from];
    for (let k = Math.floor(from / step) + 1; k * step < from + wide; k++) xs.push(k * step);
    xs.push(from + wide);
    const torn = (x: number) => {
      const k = Math.floor(x / step);
      const t = x / step - k;
      const at = (n: number) => (rough(n) - 0.5) * step * 1.5 + (rough(n * 7 + 3) > 0.86 ? step * 1.1 : 0);
      return line(x) + at(k) * (1 - t) + at(k + 1) * t;
    };
    const fibre = (x: number) => 3 + rough(Math.round(x / step) + 91) * (EDGE - 3);
    const half = (side: 1 | -1) => {
      const strip = make(side === 1 ? "strip strip-top" : "strip strip-bottom", strips);
      strip.style.cssText = `left:${from}px;width:${wide}px`;
      const far = side === 1 ? 0 : height;
      const outline = (more: (x: number) => number) =>
        `polygon(0 ${far}px,${wide}px ${far}px,${[...xs].reverse().map((x) => `${x - from}px ${(torn(x) + side * more(x)).toFixed(1)}px`).join(",")})`;
      if (side === 1) {
        const shade = make("strip-shade", strip);
        shade.style.cssText = `top:${line(from) - 8}px;height:${SHADE}px;transform:skewY(${Math.atan((line(each) - line(0)) / each)}rad)`;
      }
      make("strip-edge", strip).style.clipPath = outline((x) => fibre(x) + (side === 1 ? 0 : 5));
      const face = make("strip-face", strip);
      // The lower half reaches a little under the upper one, so nothing shows before it is torn.
      face.style.clipPath = outline(() => (side === 1 ? 0 : 5));
      const copy = sheet.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      copy.style.cssText = `left:${-from}px;width:${width}px`;
      face.append(copy);
      return strip;
    };
    return { bottom: half(-1), top: half(1) };
  });

  // The cards get up one after the other as the tear passes.
  const middles = panels.map((_, i) => (width * i * 0.55) / panels.length);
  let last = NaN;
  return {
    width,
    paint(tip) {
      if (tip === last) return;
      last = tip;
      const state = tip <= 0 ? "closed" : tip >= width * (1 + TAIL) ? "open" : "opening";
      if (stage.dataset.state !== state) stage.dataset.state = state;
      panels.forEach((panel, i) => {
        const value = 1 - (1 - clamp((tip - middles[i]) / (width * 0.55))) ** 3;
        panel.style.setProperty("--in", value.toFixed(3));
      });
      if (state !== "opening") return;
      const gap = (x: number) => clamp((tip - x) / (width * TAIL)) ** 1.55;
      cut.forEach(({ top, bottom }, i) => {
        const [a, b] = [i * each, (i + 1) * each];
        const [ga, gb] = [gap(a), gap(b)];
        // Ahead of the bullet the upper strip shows the whole sheet: a cut would be seen as a fine line.
        top.classList.toggle("is-whole", ga === 0);
        bottom.classList.toggle("is-whole", ga === 0);
        const pose = (strip: HTMLElement, reach: (x: number) => number) => {
          const [from, to] = [ga * reach(a), gb * reach(b)];
          strip.style.transform = `translateY(${from.toFixed(2)}px) skewY(${Math.atan((to - from) / each).toFixed(5)}rad)`;
          strip.style.setProperty("--torn", `${Math.min(each + 1, Math.max(0, tip - a)).toFixed(1)}px`);
        };
        pose(top, (x) => -(line(x) + SHADE + 30));
        (top.firstElementChild as HTMLElement).style.opacity = Math.min(1, ga * 9).toFixed(2);
        pose(bottom, (x) => height - line(x) + EDGE + 30);
      });
    },
  };
}

/** Back to what the style sheet says. */
export function mendSheet(track: HTMLElement) {
  const stage = track.firstElementChild as HTMLElement;
  delete stage.dataset.state;
  stage.querySelector(".cover-strips")!.replaceChildren();
  stage.querySelectorAll<HTMLElement>(".panel").forEach((panel) => panel.style.removeProperty("--in"));
}

/** Scroll position at which all projects lie open. `card` = which one is in front, from 0, the first, to 1, the last. */
export function openScroll(track: HTMLElement, card = 0) {
  const outer = track.closest<HTMLElement>(".hold");
  const inner = outer?.firstElementChild as HTMLElement | undefined;
  // About may still be held in view above: that way has to be scrolled, too.
  const ahead = outer && inner ? outer.offsetHeight - inner.offsetHeight - (inner.getBoundingClientRect().top - outer.getBoundingClientRect().top) : 0;
  const share = card ? RIP.browse[0] + (RIP.browse[1] - RIP.browse[0]) * card : OPENED;
  return track.getBoundingClientRect().top + window.scrollY + ahead + (ripHold(track).extra * share) / RIP.screens;
}
