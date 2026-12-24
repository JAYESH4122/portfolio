import { MathUtils, Scene } from "three";
import { createFigure } from "./figure";
import type { View } from "./stage";
import { WindowCamera } from "./window-camera";

const { damp } = MathUtils;

/** How far each HTML layer sits behind (-) or in front of (+) the page, as a share of the photo's relief. */
const LAYERS: [selector: string, depth: number][] = [
  [".hero-title h1", -1.1],
  [".portrait-shadow", -0.7],
  [".hero-stamp", 1.5],
];

export async function createHeroView(hero: HTMLElement, still: boolean): Promise<View> {
  const image = hero.querySelector<HTMLImageElement>(".portrait img")!;
  const camera = new WindowCamera();
  const scene = new Scene();
  const figure = await createFigure(image, camera.distance);
  scene.add(figure.mesh);

  const layers = LAYERS.map(([selector, depth]) => ({ element: hero.querySelector<HTMLElement>(selector)!, depth }));
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let relief = 0;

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
      camera.setSize(width, height);
      relief = figure.place(hero.getBoundingClientRect()) * 0.2;
    },
    render(renderer, time, delta) {
      if (!still) {
        eased.x = damp(eased.x, pointer.x, 2.6, delta);
        eased.y = damp(eased.y, pointer.y, 2.6, delta);
      }
      const breath = still ? 0 : Math.sin(time * 0.8) * Math.min(time / 3, 1);
      const sway = still ? 0 : Math.sin(time * 0.37) * Math.min(time / 3, 1);
      const x = eased.x * 90 + sway * 26;
      const y = eased.y * 42 + breath * 16;
      camera.look(x, y);
      figure.relief = relief * (1 + breath * 0.08);
      renderer.render(scene, camera);

      for (const { element, depth } of layers) {
        const z = relief * depth;
        const shift = -z / (camera.distance - z);
        element.style.translate = `${(x * shift).toFixed(2)}px ${(-y * shift).toFixed(2)}px`;
      }
    },
    dispose() {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      layers.forEach(({ element }) => element.style.removeProperty("translate"));
      figure.dispose();
    },
  };
}
