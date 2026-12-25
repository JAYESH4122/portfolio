/**
 * The pile of posters in Work. It stands still while the bullet hits the red thing
 * in each drawing; the paper tears open there and the next poster is behind it.
 * Everything is worked out from one number: how far the pile has been scrolled, in screens.
 * No three.js in here, so the posters also turn when there is no 3D.
 */

type Point = [x: number, y: number];

/** Screens until the first hit; from there one screen per poster. */
const FIRST = 0.62;
/** How long a hole takes to become the whole next poster. */
const OPEN = 0.46;
/** After the last hit: the stamp comes down, then the pile is let go. */
const PRESS = 0.6;
const END = 0.85;

/** Moment at which project `i` is hit. */
export const hitAt = (i: number) => FIRST + i;
export const pressAt = (projects: number) => hitAt(projects - 1) + PRESS;
/** How many screens the pile stands still. */
export const pileScreens = (projects: number) => hitAt(projects - 1) + END;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const settle = (value: number) => 1 - (1 - clamp(value)) ** 3;

/** The outline of a hole, different for every poster: [angle, unevenness, length of the crack, width of the torn edge]. */
const POINTS = 56;
const tears = new Map<number, number[][]>();
function tear(seed: number) {
  let known = tears.get(seed);
  if (!known) {
    let state = 71 + seed * 977;
    const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
    known = Array.from({ length: POINTS }, (_, i) => [((i + rand() * 0.7) / POINTS) * Math.PI * 2, rand(), i % 7 === seed % 7 ? 0.6 + rand() : 0, rand()]);
    tears.set(seed, known);
  }
  return known;
}

/** `edge` = how far the torn edge reaches out, `shift` = how far the shadow of the paper above falls into the hole. */
function hole(seed: number, [x, y]: Point, radius: number, edge: number, shift: number) {
  const young = Math.exp(-radius / 140);
  const points = tear(seed).map(([angle, uneven, crack, width]) => {
    const r = radius * (1 + uneven * 0.13 + crack * (0.07 + 0.8 * young)) + edge * (0.35 + width);
    return `${(x - shift + Math.cos(angle) * r).toFixed(1)}px ${(y + shift + Math.sin(angle) * r).toFixed(1)}px`;
  });
  return `polygon(${points.join(",")})`;
}

const pileOf = (stage: HTMLElement) => stage.firstElementChild as HTMLElement;
const sheetsOf = (stage: HTMLElement) => [...pileOf(stage).children] as HTMLElement[];

/** False where the posters simply follow one another: reduced motion, very short screens. */
export const isPile = (stage: HTMLElement) => getComputedStyle(pileOf(stage)).position === "sticky";

/** How far the pile has been held in view, and how far it can be, in pixels. */
export function pileHold(stage: HTMLElement) {
  const pile = pileOf(stage);
  return { held: pile.getBoundingClientRect().top - stage.getBoundingClientRect().top, extra: stage.offsetHeight - pile.offsetHeight };
}

/** What the bullet aims at on every poster, from the top left corner of the pile. */
export function measureTargets(stage: HTMLElement): Point[] {
  const origin = pileOf(stage).getBoundingClientRect();
  return sheetsOf(stage).flatMap((sheet) => {
    const art = sheet.querySelector<SVGElement>(".art");
    if (!art) return [];
    // In its final place, whatever it is doing right now.
    const pose = ["--in", "--knock"].map((name) => [name, sheet.style.getPropertyValue(name)]);
    pose.forEach(([name]) => sheet.style.removeProperty(name));
    const box = (art.querySelector("[data-target]") ?? art).getBoundingClientRect();
    pose.forEach(([name, value]) => value && sheet.style.setProperty(name, value));
    return [[box.left + box.width / 2 - origin.left, box.top + box.height / 2 - origin.top] as Point];
  });
}

/** Puts the pile in the state that belongs to a moment. */
export function paintPile(stage: HTMLElement, now: number, targets: Point[]) {
  const { offsetWidth: width, offsetHeight: height } = pileOf(stage);
  const sheets = sheetsOf(stage);
  sheets.forEach((sheet, i) => {
    const since = now - hitAt(i);
    const knock = i < targets.length && since > 0 && since < 0.5 ? Math.exp(-since * 9) * Math.sin(since * 34) * 1.6 : 0;
    set(sheet, "--knock", knock);
    if (!i) return;
    const target = targets[i - 1];
    const open = clamp((now - hitAt(i - 1)) / OPEN);
    const state = open === 0 ? "closed" : open === 1 ? "open" : "opening";
    if (sheet.dataset.state !== state) sheet.dataset.state = state;
    set(sheet, "--in", settle(open));
    if (state !== "opening") return;
    const reach = Math.hypot(Math.max(target[0], width - target[0]), Math.max(target[1], height - target[1]));
    // A bullet hole at once, then the tear.
    const radius = 15 * clamp(open / 0.03) + reach * open ** 2.1;
    const [edge, shade, face] = sheet.children as HTMLCollectionOf<HTMLElement>;
    edge.style.clipPath = hole(i, target, radius, 4 + Math.min(26, radius * 0.09), 0);
    shade.style.clipPath = hole(i, target, radius, 0, 0);
    face.style.clipPath = hole(i, target, radius, 0, Math.min(11, radius * 0.05));
  });
  set(sheets[sheets.length - 1], "--press", settle((now - pressAt(targets.length) + 0.06) / 0.07));
}

function set(element: HTMLElement, name: string, value: number) {
  const text = String(Math.round(value * 1000) / 1000);
  if (element.style.getPropertyValue(name) !== text) element.style.setProperty(name, text);
}

/** Back to what the style sheet says. */
export function clearPile(stage: HTMLElement) {
  for (const sheet of sheetsOf(stage)) {
    ["--in", "--knock", "--press"].forEach((name) => sheet.style.removeProperty(name));
    delete sheet.dataset.state;
    for (const layer of sheet.children as HTMLCollectionOf<HTMLElement>) layer.style.removeProperty("clip-path");
  }
}

/** Scroll position at which poster `i` lies on top, complete and not yet hit. */
export function restScroll(stage: HTMLElement, i: number, projects: number) {
  const { extra } = pileHold(stage);
  const outer = stage.closest<HTMLElement>(".hold");
  const inner = outer?.firstElementChild as HTMLElement | undefined;
  // About may still be held in view above: that way has to be scrolled, too.
  const ahead = outer && inner ? outer.offsetHeight - inner.offsetHeight - (inner.getBoundingClientRect().top - outer.getBoundingClientRect().top) : 0;
  const moment = i === 0 ? 0 : i >= projects ? pressAt(projects) + 0.05 : hitAt(i - 1) + OPEN + 0.04;
  return stage.getBoundingClientRect().top + window.scrollY + ahead + (extra * moment) / pileScreens(projects);
}
