"use client";

import { useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { isHeld, RIP, ripHold } from "@/story/rip";

/**
 * The cards behind the sheet. They lie with their names up until the sheet is gone, then
 * they turn over (data-turned). Under the mouse a card tilts towards it. projects.css does the rest.
 */
export function Cards({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const cards = ref.current!;
    const track = cards.closest<HTMLElement>(".rip-track")!;
    const stage = track.firstElementChild as HTMLElement;
    const turn = () => {
      const { held, extra } = ripHold(track);
      cards.toggleAttribute("data-turned", !isHeld(track) || (stage.dataset.state === "open" && held / extra >= RIP.turn / RIP.screens));
    };
    // Back from a project the card is found the way it was left, it does not turn again.
    cards.toggleAttribute("data-still", true);
    const timer = setTimeout(() => cards.removeAttribute("data-still"), 700);
    turn();
    // After a quick scroll the bullet, and with it the sheet, comes a little later.
    const opened = new MutationObserver(turn);
    opened.observe(stage, { attributeFilter: ["data-state"] });
    window.addEventListener("scroll", turn, { passive: true });
    window.addEventListener("resize", turn);
    return () => {
      clearTimeout(timer);
      opened.disconnect();
      window.removeEventListener("scroll", turn);
      window.removeEventListener("resize", turn);
    };
  }, []);

  // Nothing moves where nobody can see it.
  useEffect(() => {
    const cards = ref.current!;
    const seen = new IntersectionObserver(([entry]) => cards.toggleAttribute("data-seen", entry.isIntersecting));
    seen.observe(cards);
    return () => seen.disconnect();
  }, []);

  const under = (target: EventTarget) => (target as Element).closest<HTMLElement>(".card");
  const tilt = (event: PointerEvent<HTMLUListElement>) => {
    const card = under(event.target);
    if (event.pointerType !== "mouse" || !card) return;
    // The place on the flat link above it, which does not tilt along.
    const { offsetX, offsetY } = event.nativeEvent;
    const { offsetWidth, offsetHeight } = event.target as HTMLElement;
    card.style.setProperty("--ry", `${((offsetX / offsetWidth - 0.5) * 20).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${((0.5 - offsetY / offsetHeight) * 16).toFixed(2)}deg`);
  };
  const rest = (event: PointerEvent<HTMLUListElement>) => {
    const card = under(event.target);
    if (!card || card.contains(event.relatedTarget as Node | null)) return;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
  };

  return <ul ref={ref} className="panels cards" onPointerMove={tilt} onPointerOut={rest}>{children}</ul>;
}
