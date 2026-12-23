"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { HeroScene } from "./scene";

interface Props {
  scene: HeroScene | null;
  sectionRef: RefObject<HTMLElement | null>;
  sliderRef: RefObject<HTMLInputElement | null>;
}

/** ?debug=1. The slider scrolls the page, so scroll stays the only source of progress. */
export default function DebugPanel({ scene, sectionRef, sliderRef }: Props) {
  const fpsRef = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    if (!scene) return;
    let frames = 0;
    let total = 0;
    scene.setContinuous(true, (ms) => {
      frames++;
      total += ms;
      if (total < 500) return;
      if (fpsRef.current) fpsRef.current.value = `${Math.round((frames * 1000) / total)} FPS`;
      frames = total = 0;
    });
    return () => scene.setContinuous(false);
  }, [scene]);

  return (
    <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-3 rounded bg-black/80 px-3 py-2 text-xs text-white tabular-nums">
      <output ref={fpsRef} className="w-14">
        – FPS
      </output>
      <input
        ref={sliderRef}
        type="range"
        min={0}
        max={1}
        step={0.001}
        defaultValue={0}
        aria-label="Progress"
        onInput={(event) => {
          const section = sectionRef.current;
          if (!section) return;
          const top = section.getBoundingClientRect().top + window.scrollY;
          const distance = section.offsetHeight - window.innerHeight;
          window.scrollTo({ top: top + distance * Number(event.currentTarget.value), behavior: "instant" });
        }}
      />
    </div>
  );
}
