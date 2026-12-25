"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { cutSheet, isHeld, mendSheet, openScroll, RIP, ripHold, tipAt, type Rip } from "@/story/rip";

/**
 * Holds the projects in view while the sheet above them is torn open by scrolling. As soon
 * as the bullet flies, page-path.ts says how far the tear has come (data-tip), so both move as one.
 */
export function RipStage({ cover, children }: { cover: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Back from a project the browser returns to where the visitor was: at once, not gliding there from the top.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    const reset = () => root.style.removeProperty("scroll-behavior");
    const timer = setTimeout(reset, 600);

    // "/#work" and "/#work-<project>" mean the open drawer, with that project in front, not the closed sheet above it.
    const track = ref.current!;
    const arrive = () => {
      if (!window.location.hash.startsWith("#work") || !isHeld(track)) return;
      const cards = [...track.querySelectorAll<HTMLElement>(".panel")];
      const i = Math.max(0, cards.findIndex(({ id }) => `#${id}` === window.location.hash));
      (track.firstElementChild as HTMLElement).dataset.state = "open";
      track.querySelector<HTMLElement>(".panels")!.style.setProperty("--a", String(i));
      window.scrollTo({ top: openScroll(track, i / Math.max(1, cards.length - 1)), behavior: "instant" });
    };
    // Next.js scrolls to the element itself right after this; ours has to be the last word.
    arrive();
    queueMicrotask(arrive);
    const frame = requestAnimationFrame(arrive);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      reset();
    };
  }, []);

  useEffect(() => {
    const track = ref.current!;
    let rip: Rip | null = null;
    let size = "";
    let frame = 0;
    const paint = () => {
      frame = 0;
      if (!rip) return;
      const { held, extra } = ripHold(track);
      rip.paint("tip" in track.dataset ? Number(track.dataset.tip) : tipAt((held / extra) * RIP.screens, rip.width));
    };
    const queue = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const measure = () => {
      const next = isHeld(track) ? `${track.offsetWidth}x${track.firstElementChild!.clientHeight}` : "";
      if (next !== size) {
        size = next;
        rip = next ? cutSheet(track) : null;
        if (!next) mendSheet(track);
      }
      paint();
    };
    const resized = new ResizeObserver(measure);
    resized.observe(track.firstElementChild!);
    // Runs in the same frame in which the bullet has moved.
    const led = new MutationObserver(paint);
    led.observe(track, { attributeFilter: ["data-tip"] });
    window.addEventListener("scroll", queue, { passive: true });
    // The sheet is cut from a copy of the heading, so its font has to be there.
    let gone = false;
    document.fonts.ready.then(() => {
      if (gone) return;
      size = "";
      measure();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      resized.disconnect();
      led.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, []);

  /** Tabbing to a project below the sheet opens the sheet. */
  const reveal = (event: FocusEvent<HTMLDivElement>) => {
    const track = ref.current!;
    if (!event.target.matches(":focus-visible") || !isHeld(track) || (track.firstElementChild as HTMLElement).dataset.state === "open") return;
    window.scrollTo({ top: openScroll(track), behavior: "instant" });
  };

  return (
    <div ref={ref} className="rip-track" style={{ "--screens": RIP.screens } as CSSProperties}>
      <div className="rip" onFocus={reveal}>
        {children}
        <div className="cover"><div className="cover-sheet">{cover}</div></div>
        <div className="cover-strips" aria-hidden="true" />
      </div>
    </div>
  );
}
