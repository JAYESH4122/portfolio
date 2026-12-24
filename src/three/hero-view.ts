import { MathUtils, Scene, type WebGLRenderer } from "three";
import type { StoryMode } from "@/config/site";
import { SHOT, type StoryState } from "@/story/hero-story";
import { createFigure } from "./figure";
import { createShotScene } from "./shot-scene";
import type { View } from "./stage";
import { WindowCamera } from "./window-camera";

const { damp } = MathUtils;

/** How far each HTML layer sits behind (-) or in front of (+) the page, as a share of the photo's relief. */
const LAYERS: [selector: string, depth: number][] = [
  [".hero-title h1", -1.1],
  [".portrait-shadow", -0.7],
  [".hero-stamp", 1.5],
  [".hero-grid", -0.9],
];

export async function createHeroView(
  hero: HTMLElement,
  renderer: WebGLRenderer,
  state: StoryState,
  mode: StoryMode,
  still: boolean,
): Promise<View> {
  const image = hero.querySelector<HTMLImageElement>(".portrait img")!;
  const camera = new WindowCamera();
  const photo = new Scene();
  const figure = await createFigure(image, camera.distance);
  photo.add(figure.mesh);

  // The second act loads behind the first, and its shaders are ready before it is needed.
  let shot: Awaited<ReturnType<typeof createShotScene>> | undefined;
  let disposed = false;
  const box = { width: 1, height: 1 };
  const border = hero.querySelector<HTMLElement>(".hero-border")!;
  const loadShot = async () => {
    const next = await createShotScene(renderer, mode);
    if (disposed) return next.dispose();
    next.place(box.width, box.height, border.offsetHeight);
    await renderer.compileAsync(next.scene, camera);
    if (disposed) return next.dispose();
    shot = next;
    hero.dataset.shot = "ready";
  };

  const layers = LAYERS.map(([selector, depth]) => ({ element: hero.querySelector<HTMLElement>(selector)!, depth }));
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let relief = 0;
  let before = 0;
  let loading = false;

  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = 1 - (event.clientY / window.innerHeight) * 2;
  };
  const leave = () => {
    pointer.x = pointer.y = 0;
  };
  if (!still) {
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
  }

  return {
    element: hero,
    resize({ width, height }) {
      box.width = width;
      box.height = height;
      camera.setSize(width, height);
      relief = figure.place(hero.getBoundingClientRect()) * 0.2;
      shot?.place(width, height, border.offsetHeight);
    },
    render(_renderer, time, delta) {
      if (!loading) {
        loading = true;
        loadShot().catch((error) => console.info("The shot scene could not load.", error));
      }
      if (!still) {
        eased.x = damp(eased.x, pointer.x, 2.6, delta);
        eased.y = damp(eased.y, pointer.y, 2.6, delta);
      }
      const life = still ? 0 : state.alive;
      const breath = Math.sin(time * 0.8) * Math.min(time / 3, 1) * life;
      const sway = Math.sin(time * 0.37) * Math.min(time / 3, 1) * life;
      const x = eased.x * 90 * life + sway * 26;
      const y = eased.y * 42 * life + breath * 16;

      // One flash per pass, forwards only, and never when a link jumps straight past it.
      if (before < SHOT && state.now >= SHOT && state.now - before < 0.06) shot?.fire();
      before = state.now;

      // Until the second act is ready the photo stays, so there is never an empty page.
      const act = state.swap && shot ? "two" : "one";
      if (hero.dataset.act !== act) hero.dataset.act = act;

      if (state.swap && shot) {
        const kick = shot.update(state, time, delta, still) ?? 0;
        camera.look(x + kick * 22, y - kick * 12);
        renderer.render(shot.scene, camera);
      } else {
        camera.look(x, y);
        figure.relief = relief * (1 + breath * 0.08);
        renderer.render(photo, camera);
      }

      for (const { element, depth } of layers) {
        const z = relief * depth;
        const shift = -z / (camera.distance - z);
        element.style.setProperty("--px", `${(x * shift).toFixed(2)}px`);
        element.style.setProperty("--py", `${(-y * shift).toFixed(2)}px`);
      }
    },
    dispose() {
      disposed = true;
      delete hero.dataset.act;
      delete hero.dataset.shot;
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      layers.forEach(({ element }) => {
        element.style.removeProperty("--px");
        element.style.removeProperty("--py");
      });
      figure.dispose();
      shot?.dispose();
    },
  };
}
