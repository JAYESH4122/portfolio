"use client";

import { useEffect, useRef } from "react";
import { STORY_MODE } from "@/config/site";
import { afterEntrance, endLoading, isLoading, showProgress } from "@/story/loader";

/**
 * Adds depth and the scroll story. On the first visit that happens behind the loading line (see loader.ts);
 * otherwise once the page has loaded. Without WebGL the still hero simply stays.
 */
export function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Reduced motion keeps the still hero: a flying camera has no calm version. globals.css drops the pin.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const hero = canvas.parentElement!;
    const track = hero.parentElement!;
    let cancelled = false;
    let dispose = () => {};
    let stopWaiting = () => {};
    const progress = (share: number) => showProgress(hero, share);

    const start = async () => {
      const [{ Stage }, { createHeroView }, { createHeroStory }] = await Promise.all([
        import("@/three/stage"),
        import("@/hero/hero-view"),
        import("@/story/hero-story"),
      ]);
      if (cancelled) return;
      progress(0.2);
      const stage = new Stage(
        canvas,
        hero.closest("main")!,
        () => (stopWaiting = afterEntrance(hero, () => (hero.dataset.scene = "ready"))),
        () => standDown(),
      );
      const story = createHeroStory(track, hero);
      dispose = () => {
        story.dispose();
        stage.dispose();
      };
      const view = await createHeroView(hero, canvas, stage.renderer, story, STORY_MODE, (share) => progress(0.2 + 0.4 * share));
      if (cancelled) return view.dispose();
      if (isLoading()) await stage.warm(view, () => isLoading() && !cancelled, (share) => progress(0.6 + 0.4 * share));
      if (cancelled) return view.dispose();
      progress(1);
      endLoading();
      stage.add(view);
    };
    /** Back to the plain hero, without the pin. */
    const standDown = () => {
      endLoading();
      stopWaiting();
      dispose();
      dispose = () => {};
      delete hero.dataset.scene;
      track.dataset.story = "off";
    };
    const run = () => start().catch((error) => {
      standDown();
      console.info("3D is off, showing the still hero.", error);
    });

    // Behind the loading line there is nothing to disturb. Otherwise text and photo come first: wait for the load event, then for a quiet moment.
    let idle = 0;
    const queue = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 1500 });
      else setTimeout(run, 200);
    };
    if (isLoading()) run();
    else if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", queue);
      if (idle) window.cancelIdleCallback(idle);
      stopWaiting();
      dispose();
      delete hero.dataset.scene;
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
