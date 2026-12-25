"use client";

import { useEffect, useRef } from "react";
import { STORY_MODE } from "@/config/site";

/** Adds depth and the scroll story once the page has loaded. Without WebGL the still hero simply stays. */
export function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  // The header has no logo and no paper of its own while the hero, which shows both, is behind it.
  useEffect(() => {
    const header = document.querySelector("header")!;
    const watch = new IntersectionObserver(([entry]) => header.toggleAttribute("data-past", !entry.isIntersecting), { rootMargin: `-${header.offsetHeight}px 0px 0px` });
    watch.observe(ref.current!.closest(".hero")!);
    return () => {
      watch.disconnect();
      header.removeAttribute("data-past");
    };
  }, []);

  useEffect(() => {
    // Reduced motion keeps the still hero: a flying camera has no calm version. globals.css drops the pin.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const hero = canvas.parentElement!;
    const track = hero.parentElement!;
    let cancelled = false;
    let dispose = () => {};

    const start = async () => {
      const [{ Stage }, { createHeroView }, { createHeroStory }] = await Promise.all([
        import("@/three/stage"),
        import("@/hero/hero-view"),
        import("@/story/hero-story"),
      ]);
      if (cancelled) return;
      const stage = new Stage(
        canvas,
        hero.closest("main")!,
        () => (hero.dataset.scene = "ready"),
        () => standDown(),
      );
      const story = createHeroStory(track, hero);
      dispose = () => {
        story.dispose();
        stage.dispose();
      };
      const view = await createHeroView(hero, canvas, stage.renderer, story, STORY_MODE);
      if (cancelled) return view.dispose();
      stage.add(view);
    };
    /** Back to the plain hero, without the pin. */
    const standDown = () => {
      dispose();
      dispose = () => {};
      delete hero.dataset.scene;
      track.dataset.story = "off";
    };
    const run = () => start().catch((error) => {
      standDown();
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
