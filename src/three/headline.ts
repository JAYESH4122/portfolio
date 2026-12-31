import { DirectionalLight, Group, Mesh, PlaneGeometry, Scene, ShadowMaterial, Vector3, type Quaternion, type Texture } from "three";
import { TIME } from "@/story/hero-story";
import { contentScroll } from "@/story/page-path";
import type { createInk } from "./ink";
import { createLetter, measureLetters } from "./letters";
import { ramp } from "./motion";
import { createKeyLight } from "./studio";

const [FROM, TO] = TIME.land;
/** How long one card takes from the air to its place. */
const DEAL = 0.34;
/** A letter lies this far above its card. */
const PRINT = 0.7;

/** A card of the headline: where it ends, relative to the document, and when it is on its way. */
export type DealtLetter = { x: number; y: number; w: number; h: number; start: number; takes: number };
/** Where the Jack ends up: its centre and size. */
export type Seat = { x: number; y: number; w: number; h: number };

/**
 * The About headline, dealt letter by letter. It lives in plain page space, so each
 * letter ends exactly on the real text, which then takes over line by line.
 */
export function createHeadline(heading: HTMLElement, ink: ReturnType<typeof createInk>, environment: Texture, distance: number, edge: number) {
  const scene = new Scene();
  scene.environment = environment;
  const size = parseFloat(getComputedStyle(heading).fontSize);
  const light = createKeyLight(distance, distance * 0.6);
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  const paper = new Mesh(new PlaneGeometry(distance * 6, distance * 6), new ShadowMaterial({ color: "#111111", opacity: 0.17, depthWrite: false }));
  paper.receiveShadow = true;
  paper.renderOrder = -1;
  const group = new Group();
  scene.add(light, fill, paper, group);

  // The letters are printed on their cards, so they are the flat ink of the page all the time.
  const { material } = ink.clone();
  const lines = [...heading.children] as HTMLElement[];
  const letters = lines.flatMap((element, line) =>
    measureLetters(element).map((box) => {
      // Stored relative to the document, because About moves while it is dealt.
      const letter = createLetter({ ...box, top: box.top + contentScroll() }, size, 4, material);
      letter.mesh.castShadow = letter.mesh.receiveShadow = false;
      group.add(letter.mesh);
      return { ...letter, line };
    }),
  );
  const step = (TO - FROM - DEAL) / (letters.length - 1);
  const landed = lines.map((_, line) => FROM + step * letters.findLastIndex((letter) => letter.line === line) + DEAL);
  const tallest = Math.max(...letters.map(({ height }) => height));
  const middle = lines.map((_, line) => letters.find((letter) => letter.line === line && letter.height > tallest * 0.9)!.y);
  const dealt = letters.map(({ x, width, line }, i): DealtLetter => ({ x, y: middle[line], w: width + tallest * 0.09, h: tallest * 1.2, start: FROM + step * i, takes: DEAL }));

  // The Jack sits down behind the last letter, as large as there is room for.
  const final = letters[letters.length - 1];
  const room = edge - (final.x + final.width / 2) - tallest * 0.16;
  const w = Math.min(tallest * 0.72, Math.max(room, tallest * 0.36));
  const seat: Seat = { x: Math.min(final.x + final.width / 2 + tallest * 0.16 + w / 2, edge - w / 2), y: middle[lines.length - 1], w, h: w * 1.4 };

  let now = 0;
  const offset = new Vector3();
  return {
    scene,
    dealt,
    seat,
    active: (t: number) => t >= TIME.over && t < TIME.page,
    /** `floor` = where the wall is in this space, while the cards are still in front of it. */
    update(t: number, floor: number) {
      now = t;
      paper.position.z = floor + (-1.5 - floor) * ramp(t, TIME.over, FROM + 0.12);
      lines.forEach((element, line) => {
        // Hidden only while its letters are dealt, never when the story does not play.
        const text = t > TIME.blow && t < landed[line] ? "0" : "";
        if (element.style.opacity !== text) element.style.opacity = text;
      });
    },
    /** Puts a letter on its card, once that shows its face. */
    print(i: number, card: { place: Vector3; turn: Quaternion; h: number }, shown: boolean) {
      const { mesh, y, line } = letters[i];
      mesh.visible = shown && now < landed[line];
      if (!mesh.visible) return;
      const k = card.h / dealt[i].h;
      mesh.position.copy(card.place).add(offset.set(0, (dealt[i].y - y) * k, PRINT).applyQuaternion(card.turn));
      mesh.quaternion.copy(card.turn);
      mesh.scale.set(k, k, 0.02);
    },
    show() {
      lines.forEach((element) => (element.style.opacity = ""));
    },
    dispose() {
      this.show();
      letters.forEach(({ mesh }) => mesh.geometry.dispose());
      material.dispose();
      paper.geometry.dispose();
      paper.material.dispose();
      light.dispose();
    },
  };
}
