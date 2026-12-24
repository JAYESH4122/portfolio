import { Stage } from "@/three/stage";
import { createWorld } from "./world";

/** Puts the set behind the page. Without WebGL nothing happens and the page stays readable text on dark. */
export function startWorld(canvas: HTMLCanvasElement) {
  const root = document.documentElement;
  let gone = false;
  let stage: Stage | null = null;
  const stop = () => {
    gone = true;
    stage?.dispose();
    stage = null;
    delete root.dataset.world;
    document.querySelectorAll<HTMLElement>("[data-scene]").forEach((view) => delete view.dataset.ready);
  };
  const plain = (error?: unknown) => {
    stop();
    root.dataset.world = "off";
    console.info("3D is off, showing the page as text.", error ?? "");
  };
  (async () => {
    stage = new Stage(canvas, document.querySelector("main")!, () => (root.dataset.world = "on"), () => plain());
    const view = await createWorld(canvas, stage.renderer);
    if (gone || !stage) return view.dispose();
    stage.add(view);
  })().catch(plain);
  return stop;
}
