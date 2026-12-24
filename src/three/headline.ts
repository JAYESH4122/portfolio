import { Group, Mesh, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import { TIME } from "@/story/hero-story";
import { contentScroll } from "@/story/page-path";
import type { createInk } from "./ink";
import { createLetter, measureLetters, type Letter } from "./letters";
import { ramp, random } from "./motion";
import { createKeyLight } from "./studio";

const [FROM, TO] = TIME.land;
const FALL = 0.062;

/**
 * The About headline, landing letter by letter. It lives in plain page space, so
 * each letter ends exactly on the real text, which then takes over line by line.
 */
export function createHeadline(heading: HTMLElement, ink: ReturnType<typeof createInk>, environment: Texture, distance: number) {
  const scene = new Scene();
  scene.environment = environment;
  const size = parseFloat(getComputedStyle(heading).fontSize);
  const light = createKeyLight(distance, distance * 0.6);
  const paper = new Mesh(new PlaneGeometry(distance * 4, distance * 4), new ShadowMaterial({ color: "#111111", opacity: 0.16 }));
  paper.position.z = -size * 0.05;
  paper.receiveShadow = true;
  const group = new Group();
  scene.add(light, paper, group);

  const rand = random(913);
  const lines = [...heading.children] as HTMLElement[];
  const letters: (Letter & { line: number; a: number; b: number; c: number; start: number })[] = [];
  const materials = lines.map((element, line) => {
    const material = ink.clone();
    for (const box of measureLetters(element)) {
      // Stored relative to the document, because About moves while the letters fall.
      const letter = createLetter({ ...box, top: box.top + contentScroll() }, size, size * 0.16, material.material);
      group.add(letter.mesh);
      letters.push({ ...letter, line, a: rand(), b: rand(), c: rand(), start: 0 });
    }
    return material;
  });
  letters.forEach((letter, i) => (letter.start = FROM + ((TO - FROM - FALL) * i) / (letters.length - 1)));
  const landed = lines.map((_, line) => Math.max(...letters.filter((l) => l.line === line).map((l) => l.start)) + FALL);
  const progress = (i: number, t: number) => (t - letters[i].start) / FALL;

  return {
    scene,
    /** Every piece ends in a letter; with more pieces than letters, some letters take two. */
    progress: (piece: number, t: number) => Math.min(1, Math.max(0, progress(piece % letters.length, t))),
    active: (t: number) => t > FROM && t < TO,
    /** `from(i)` = where piece i is on screen now, in page units from the centre. */
    update(t: number, toPage: (left: number, top: number) => [number, number], from: (index: number) => [number, number]) {
      lines.forEach((element, line) => {
        // Hidden only while its letters are on their way, never when the story does not play.
        const text = t > TIME.hit && t < landed[line] ? "0" : "";
        if (element.style.opacity !== text) element.style.opacity = text;
        materials[line].solid = 1 - ramp(t, landed[line] - 0.018, landed[line] - 0.002);
      });
      letters.forEach((letter, i) => {
        const p = progress(i, t);
        const { mesh, a, b, c } = letter;
        mesh.visible = p > 0 && t < landed[letter.line];
        if (!mesh.visible) return;
        const q = 1 - Math.min(1, p);
        const [x, y] = toPage(letter.x, letter.y - window.scrollY);
        const [fx, fy] = from(i);
        const away = q * q * (3 - 2 * q);
        mesh.position.set(x + (fx - x) * away, y + (fy - y) * away, away * size * (1.2 + 2 * c));
        mesh.rotation.set((a - 0.5) * 7 * away, (b - 0.5) * 7 * away, (c - 0.5) * 6 * away);
        const grow = ramp(p, 0, 0.3);
        mesh.scale.set(grow, grow, grow * (0.12 + 0.88 * ramp(q, 0, 0.3)));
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
