import { DirectionalLight, Group, Mesh, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import { TIME } from "@/story/hero-story";
import { contentScroll } from "@/story/page-path";
import { pixelate } from "./cells";
import type { createInk } from "./ink";
import { createLetter, measureLetters, type Letter } from "./letters";
import { ramp } from "./motion";
import { createKeyLight } from "./studio";

const [FROM, TO] = TIME.land;
/** How long one letter takes, from its first ember on its way until it is whole. */
const FORM = 0.32;

/** A place in the headline an ember flies to: relative to the document, with the moment it is wanted. */
export type Goal = { x: number; y: number; w: number; h: number; start: number };
/** The full stop at the end of the headline: its centre, relative to the document, and its size. The last ember lands here. */
export type Seat = { x: number; y: number; w: number; h: number };

/**
 * The About headline, written letter by letter with the embers of my name. It lives in plain
 * page space, so each letter ends exactly on the real text, which then takes over line by line.
 */
export function createHeadline(heading: HTMLElement, ink: ReturnType<typeof createInk>, environment: Texture, distance: number) {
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
      // Stored relative to the document, because About moves while it is written.
      const letter = createLetter({ ...box, top: box.top + contentScroll() }, size, thick, material.material);
      group.add(letter.mesh);
      letters.push({ ...letter, line, start: 0 });
    }
    return material;
  });
  const step = (TO - FROM - FORM) / (letters.length - 1);
  letters.forEach((letter, i) => (letter.start = FROM + step * i));
  const landed = lines.map((_, line) => Math.max(...letters.filter((l) => l.line === line).map((l) => l.start)) + FORM);

  const tallest = Math.max(...letters.map(({ height }) => height));
  const final = letters[letters.length - 1];
  const seat: Seat = { x: final.x, y: final.y, w: final.width, h: final.height };

  return {
    scene,
    thick,
    seat,
    /** Places in all letters but the full stop: never more than `most`, so each of them gets an ember. */
    goals(most: number): Goal[] {
      let cell = tallest / 11;
      for (;;) {
        const all = letters.slice(0, -1).flatMap((letter) => pixelate(letter, cell).map((pixel) => ({ ...pixel, x: letter.x + pixel.x, y: letter.y - pixel.y, start: letter.start })));
        if (all.length <= most) return all;
        cell *= 1.06;
      }
    },
    active: (t: number) => t >= TIME.over && t < TIME.page,
    /** `floor` = where the wall is in this space, while the embers are still in front of it. */
    update(t: number, toPage: (left: number, top: number) => [number, number], floor: number) {
      paper.position.z = floor + (-size * 0.05 - thick - floor) * ramp(t, TIME.over, FROM + 0.1);
      lines.forEach((element, line) => {
        // Hidden only while its letters are written, never when the story does not play.
        const text = t > TIME.burn[1] && t < landed[line] ? "0" : "";
        if (element.style.opacity !== text) element.style.opacity = text;
        materials[line].solid = 1 - ramp(t, landed[line] - 0.08, landed[line] - 0.01);
      });
      letters.forEach(({ mesh, x, y, start, line }) => {
        const p = (t - start) / FORM;
        mesh.visible = p > 0.76 && t < landed[line] && mesh !== final.mesh;
        if (!mesh.visible) return;
        mesh.position.set(...toPage(x, y - contentScroll()), 0);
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
