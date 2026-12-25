"use client";

import { useEffect, useRef, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { clearPile, isPile, measureTargets, paintPile, pileHold, pileScreens, restScroll } from "@/story/posters";

/**
 * Keeps the posters in view and turns them with the scroll position. As soon as the
 * bullet flies, page-path.ts takes over (data-led), so both move as one.
 */
export function PosterPile({ projects, children }: { projects: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = ref.current!;
    let targets: ReturnType<typeof measureTargets> = [];
    let active = false;
    let frame = 0;
    const paint = () => {
      frame = 0;
      if (!active || "led" in stage.dataset) return;
      const { held, extra } = pileHold(stage);
      paintPile(stage, (held / extra) * pileScreens(projects), targets);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const measure = () => {
      active = isPile(stage);
      if (active) targets = measureTargets(stage);
      else clearPile(stage);
      queue();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(stage.firstElementChild!);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, [projects]);

  /** Tabbing to a link on a poster that is covered brings that poster up. */
  const reveal = (event: FocusEvent<HTMLUListElement>) => {
    const stage = ref.current!;
    if (!event.target.matches(":focus-visible") || !isPile(stage)) return;
    const sheet = event.target.closest(".sheet");
    const i = [...event.currentTarget.children].indexOf(sheet!);
    window.scrollTo({ top: restScroll(stage, i, projects), behavior: "instant" });
  };

  return (
    <div ref={ref} className="pile-track" style={{ "--screens": pileScreens(projects) } as CSSProperties}>
      <ul className="pile" onFocus={reveal}>{children}</ul>
    </div>
  );
}
