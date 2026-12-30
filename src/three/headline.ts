import { DirectionalLight, Group, Mesh, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import { TIME } from "@/story/hero-story";
import { contentScroll } from "@/story/page-path";
import { pixelate } from "./cells";
import type { createInk } from "./ink";
import { createLetter, measureLetters, type Letter } from "./letters";
import { ramp } from "./motion";
import { createKeyLight } from "./studio";

const [FROM, TO] = TIME.land;
/** How long one letter takes, from its first pixel on its way until it is whole. */
const FORM = 0.32;

/** A place in the headline a pixel flies to: relative to the document, with the moment it is wanted. */
export type Goal = { x: number; y: number; w: number; h: number; start: number };
/** The text cursor on the page: its centre and size. */
export type CursorPlace = { x: number; y: number; w: number; h: number };

/**
 * The About headline, typed letter by letter out of the pixels of my name. It lives in plain
 * page space, so each letter ends exactly on the real text, which then takes over line by line.
 */
export function createHeadline(heading: HTMLElement, ink: ReturnType<typeof createInk>, environment: Texture, distance: number, cursorRight: number) {
  const scene = new Scene();
  scene.environment = environment;
  const size = parseFloat(getComputedStyle(heading).fontSize);
  const thick = size * 0.16;
  const light = createKeyLight(distance, distance * 0.6);
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  const paper = new Mesh(new PlaneGeometry(distance * 6, distance * 6), new ShadowMaterial({ color: "#111111", opacity: 0.17, depthWrite: false }));
  paper.receiveShadow = true;
  paper.renderOrder = -1;
  const group = new Group();
  scene.add(light, fill, paper, group);

  const lines = [...heading.children] as HTMLElement[];
  const letters: (Letter & { line: number; start: number })[] = [];
  const materials = lines.map((element, line) => {
    const material = ink.clone();
    for (const box of measureLetters(element)) {
      // Stored relative to the document, because About moves while it is typed.
      const letter = createLetter({ ...box, top: box.top + contentScroll() }, size, thick, material.material);
      group.add(letter.mesh);
      letters.push({ ...letter, line, start: 0 });
    }
    return material;
  });
  const step = (TO - FROM - FORM) / (letters.length - 1);
  letters.forEach((letter, i) => (letter.start = FROM + step * i));
  const landed = lines.map((_, line) => Math.max(...letters.filter((l) => l.line === line).map((l) => l.start)) + FORM);

  // --- The cursor: always just behind the letter that is being typed.
  const tallest = Math.max(...letters.map(({ height }) => height));
  const [w, h] = [tallest * 0.2, tallest * 1.16];
  const middle = lines.map((_, line) => {
    const { y } = letters.find((letter) => letter.line === line && letter.height > tallest * 0.9)!;
    return y;
  });
  const gap = tallest * 0.1 + w / 2;
  const stops = letters.map((letter) => ({ at: letter.start + 0.2, x: letter.x + letter.width / 2 + gap, line: letter.line }));
  stops[stops.length - 1].x = Math.min(stops[stops.length - 1].x, cursorRight - w / 2);
  stops.unshift({ at: FROM + 0.2 - step, x: letters[0].x - letters[0].width / 2, line: 0 });

  return {
    scene,
    thick,
    /** Pixels for the letters: never more than `most`, so every one of them has something to fly there. */
    goals(most: number): Goal[] {
      let cell = tallest / 11;
      for (;;) {
        const all = letters.flatMap((letter) => pixelate(letter, cell).map((pixel) => ({ ...pixel, x: letter.x + pixel.x, y: letter.y - pixel.y, start: letter.start })));
        if (all.length <= most) return all;
        cell *= 1.06;
      }
    },
    active: (t: number) => t >= TIME.over && t < TIME.page,
    /** Where the cursor stands while it types. */
    cursor(t: number): CursorPlace {
      const next = stops.findIndex(({ at }) => at > t);
      const [a, b] = next === 0 ? [stops[0], stops[0]] : next < 0 ? [stops[stops.length - 1], stops[stops.length - 1]] : [stops[next - 1], stops[next]];
      const share = a === b ? 0 : ramp((t - a.at) / (b.at - a.at), 0.1, 0.9);
      // A cursor does not glide into the next line: it is there.
      const jump = a.line !== b.line;
      const x = jump ? (share < 0.5 ? a.x : letters.find(({ line }) => line === b.line)!.x - w) : a.x + (b.x - a.x) * share;
      return { x, y: middle[jump && share >= 0.5 ? b.line : a.line], w, h };
    },
    /** `floor` = where the wall is in this space, while the pixels are still in front of it. */
    update(t: number, toPage: (left: number, top: number) => [number, number], floor: number) {
      paper.position.z = floor + (-size * 0.05 - thick - floor) * ramp(t, TIME.over, FROM + 0.1);
      lines.forEach((element, line) => {
        // Hidden only while its letters are typed, never when the story does not play.
        const text = t > TIME.hit && t < landed[line] ? "0" : "";
        if (element.style.opacity !== text) element.style.opacity = text;
        materials[line].solid = 1 - ramp(t, landed[line] - 0.08, landed[line] - 0.01);
      });
      letters.forEach(({ mesh, x, y, start, line }) => {
        const p = (t - start) / FORM;
        mesh.visible = p > 0.76 && t < landed[line];
        if (!mesh.visible) return;
        mesh.position.set(...toPage(x, y - window.scrollY), 0);
        mesh.scale.z = 1 - 0.85 * ramp(t, landed[line] - 0.08, landed[line]);
      });
    },
    show() {
      lines.forEach((element) => (element.style.opacity = ""));
    },
    dispose() {
      this.show();
      letters.forEach(({ mesh }) => mesh.geometry.dispose());
      materials.forEach(({ material }) => material.dispose());
      paper.geometry.dispose();
      paper.material.dispose();
      light.dispose();
    },
  };
}
