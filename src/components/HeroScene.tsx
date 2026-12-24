"use client";

import { useEffect, useRef } from "react";

/** Adds depth to the hero once the page has loaded. Without WebGL the still photo simply stays. */
export function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const hero = canvas.parentElement!;
    let cancelled = false;
    let dispose = () => {};

    const start = async () => {
      const [{ Stage }, { createHeroView }] = await Promise.all([import("@/three/stage"), import("@/three/hero-view")]);
      if (cancelled) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const stage = new Stage(
        canvas,
        () => (hero.dataset.scene = "ready"),
        () => delete hero.dataset.scene,
      );
      dispose = () => stage.dispose();
      const view = await createHeroView(hero, still);
      if (cancelled) return view.dispose();
      stage.add(view);
    };
    const run = () => start().catch((error) => {
      dispose();
      console.info("3D is off, showing the still hero.", error);
    });

    // Text and photo first: wait for the load event, then for a quiet moment.
    let idle = 0;
    const queue = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 1500 });
      else setTimeout(run, 200);
    };
    if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", queue);
      if (idle) window.cancelIdleCallback(idle);
      dispose();
      delete hero.dataset.scene;
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
