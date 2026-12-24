import { Color, CustomToneMapping, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { View } from "@/three/stage";
import { aim } from "./camera";
import { createRig } from "./rig";
import type { Build, Station, Window } from "./station";
import { buildAbout } from "./stations/about";
import { buildContact } from "./stations/contact";
import { buildBack, buildFront } from "./stations/expertise";
import { buildGun, buildHero } from "./stations/hero";
import { buildBusts, buildDrawer, buildNext, buildRadar, buildShirt } from "./stations/work";
import { createDarkStudio, createSurfaces, GROUND } from "./surfaces";

/** The object for each value of `data-scene` in the page. */
const PLACES: Record<string, Build> = {
  hero: buildHero, gun: buildGun, about: buildAbout, frontend: buildFront, backend: buildBack,
  shirt: buildShirt, radar: buildRadar, notes: buildDrawer, people: buildBusts, next: buildNext, contact: buildContact,
};

type Stop = { view: HTMLElement; build: Build; station?: Station; loading?: Promise<void>; size?: string };

/**
 * One set, one canvas. Whichever section fills the window is on it; the next one
 * is built just before it is needed, and those further away are taken down.
 */
export async function createWorld(canvas: HTMLCanvasElement, renderer: WebGLRenderer): Promise<View> {
  await document.fonts.ready;
  const phone = window.innerWidth < 900;
  renderer.toneMapping = CustomToneMapping;
  // Nothing moves within a section yet, so its shadows are drawn once.
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const surfaces = await createSurfaces();
  const studio = createDarkStudio(renderer);
  const scene = new Scene();
  scene.background = new Color(GROUND);
  scene.environment = studio;
  const rig = createRig(surfaces, phone);
  scene.add(rig.group);
  const camera = new PerspectiveCamera();
  const stops: Stop[] = [...document.querySelectorAll<HTMLElement>("[data-scene]")].map((view) => ({ view, build: PLACES[view.dataset.scene!] }));
  let gone = false;

  const measure = (view: HTMLElement): Window => ({
    phone: window.innerWidth < 900,
    width: canvas.clientWidth,
    height: view.clientHeight,
    view,
    box(selector) {
      const page = view.getBoundingClientRect();
      const { left, top, width, height } = view.querySelector(selector)!.getBoundingClientRect();
      return { left: left - page.left, top: top - page.top, width, height };
    },
  });
  const drop = (stop: Stop) => {
    stop.station?.dispose();
    stop.station = undefined;
    delete stop.view.dataset.ready;
  };
  const prepare = (stop: Stop) => {
    const at = measure(stop.view);
    const size = `${at.width}x${at.height}`;
    if (stop.loading || (stop.station && stop.size === size)) return;
    drop(stop);
    stop.size = size;
    stop.loading = (async () => {
      const station = await stop.build({ renderer, surfaces, studio, window: at });
      if (gone) return station.dispose();
      stop.station = station;
    })()
      .catch((error) => console.info("This part stays plain text.", error))
      .finally(() => (stop.loading = undefined));
  };

  /** The section that fills the window. One that lies on top of another counts first. */
  const nearest = () => {
    let [best, far, at] = [0, Infinity, 0];
    stops.forEach(({ view }, i) => {
      const { top, bottom, height } = view.getBoundingClientRect();
      // A section taller than the window still fills it while its end has not passed.
      const off = top < 0 ? Math.max(0, canvas.clientHeight - bottom) / height : top / height;
      if (off <= far) [best, far, at] = [i, off, top];
    });
    return { index: best, off: far, top: at };
  };
  const look = () => {
    const { index, off, top } = nearest();
    const stop = stops[index];
    stops.forEach((other, i) => {
      if (Math.abs(i - index) <= 1) prepare(other);
      else if (other.station) drop(other);
    });
    // After the last section comes the footer: the set simply moves up with the page.
    const leaving = index === stops.length - 1 && top < 0;
    const shown = !stop.station ? 0 : leaving ? 1 : 1 - Math.min(1, Math.max(0, (off - 0.04) / 0.36));
    const text = shown.toFixed(2);
    if (canvas.style.opacity !== text) canvas.style.opacity = text;
    return { stop, top };
  };
  let last: Station | undefined;
  let lastTop = 0;
  /** How far the shot itself is moved over. */
  let slide = { x: 0, y: 0 };

  return {
    element: canvas,
    resize() {
      last = undefined;
    },
    render() {
      const { stop, top } = look();
      const { station, view } = stop;
      if (!station) return;
      const { width, height } = measure(view);
      if (station !== last) {
        stops.forEach((other) => other.station?.group.removeFromParent());
        scene.add(station.group);
        aim(camera, station.shot, width, height);
        slide = camera.view?.enabled ? { x: camera.view.offsetX, y: camera.view.offsetY } : { x: 0, y: 0 };
        station.settle?.(camera);
        rig.set(station.light, station.back, camera, station.floor !== false);
        scene.environmentIntensity = station.light.room ?? 1;
        scene.updateMatrixWorld(true);
        renderer.shadowMap.needsUpdate = true;
        view.dataset.ready = "";
      }
      [last, lastTop] = [station, top];
      // The picture belongs to its section, so it goes where that goes. The camera's window
      // moves for that, so sections taller than the window work as well.
      const tall = canvas.clientHeight;
      camera.setViewOffset(width, height, slide.x, slide.y - top, width, tall);
      renderer.setViewport(0, 0, width, tall);
      // No clipping needed: below the last section comes the footer, which covers the rest.
      renderer.setScissorTest(false);
      renderer.info.reset();
      renderer.render(scene, camera);
      canvas.dataset.calls = String(renderer.info.render.calls);
      canvas.dataset.triangles = String(renderer.info.render.triangles);
    },
    still: () => {
      const { stop, top } = look();
      return stop.station === last && top === lastTop;
    },
    dispose() {
      gone = true;
      stops.forEach(drop);
      rig.dispose();
      surfaces.dispose();
      studio.dispose();
    },
  };
}
