"use client";

import { useEffect, useRef } from "react";
import { education, jobs } from "@/data/background";

/** The dolls in 3D, over the stills of them, which stay where WebGL is missing. They come out of each other as they come into view. */
export function DollScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const section = canvas.closest<HTMLElement>(".background")!;
    const stages = [...section.querySelectorAll<HTMLElement>(".rung")];
    const places = stages.map((stage) => stage.querySelector<HTMLElement>(".doll")!);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heard = new AbortController();
    let gone = false;
    let dispose = () => {};

    const start = async () => {
      const [{ Stage }, { createDollsView }] = await Promise.all([import("@/three/stage"), import("@/three/dolls-view"), document.fonts.ready]);
      if (gone) return;
      const end = () => {
        delete section.dataset.scene;
        heard.abort();
      };
      const stage = new Stage(canvas, section, () => (section.dataset.scene = "ready"), end);
      dispose = () => {
        end();
        stage.dispose();
      };
      // Who is already reading keeps the text: then they are all out from the start.
      const packed = !calm && section.getBoundingClientRect().top > window.innerHeight * 0.7;
      const made = createDollsView(stage.renderer, canvas, places, [...jobs, education].map(({ look }) => look), getComputedStyle(section.querySelector("h2")!).fontFamily, {
        calm, packed, onOut: (index) => (stages[index].dataset.out = ""),
      });
      made.view.resize(canvas.getBoundingClientRect());
      await made.warm();
      if (gone) return made.view.dispose();
      stage.add(made.view);
      const { signal } = heard;
      section.addEventListener("pointermove", (event) => event.pointerType !== "touch" && made.point(event.clientX, event.clientY), { signal });
      places.forEach((place, i) => place.addEventListener("click", () => made.press(i), { signal }));
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      start().catch(() => dispose());
    }, { rootMargin: "150% 0px" });
    near.observe(section);
    return () => {
      gone = true;
      near.disconnect();
      dispose();
    };
  }, []);

  return <canvas ref={ref} className="doll-scene" aria-hidden="true" />;
}
