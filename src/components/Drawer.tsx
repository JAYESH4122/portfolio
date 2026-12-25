"use client";

import { useEffect, useRef, type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { browsed, isHeld, ripHold } from "@/story/rip";

/** Every card rests for a moment before the next one comes. */
const settled = (at: number) => {
  const i = Math.floor(at);
  const t = Math.min(1, Math.max(0, (at - i - 0.14) / 0.72));
  return i + t * t * (3 - 2 * t);
};

/**
 * The cards behind the sheet, standing in a drawer. One number, --a, says which of them is
 * in front (1.5 = between the second and the third); globals.css places every card from it.
 * It follows the scroll position. A card under the mouse, or one reached with Tab, comes first.
 */
export function Drawer({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const picked = useRef<number | null>(null);
  const wake = useRef(() => {});

  useEffect(() => {
    const drawer = ref.current!;
    const track = drawer.closest<HTMLElement>(".rip-track")!;
    const cards = [...drawer.children];
    let [at, frame, last] = [-1, 0, 0];
    const step = (now: number) => {
      frame = 0;
      if (!isHeld(track)) return;
      const { held, extra } = ripHold(track);
      const goal = picked.current ?? settled(browsed(held / extra) * (count - 1));
      const passed = Math.min(50, now - last || 16);
      last = now;
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-passed / 110));
      if (Math.abs(goal - at) < 0.002) at = goal;
      drawer.style.setProperty("--a", at.toFixed(4));
      cards.forEach((card, i) => card.classList.toggle("is-front", i === Math.round(at)));
      if (at !== goal) frame = requestAnimationFrame(step);
      else last = 0;
    };
    wake.current = () => {
      frame ||= requestAnimationFrame(step);
    };
    wake.current();
    window.addEventListener("scroll", wake.current, { passive: true });
    window.addEventListener("resize", wake.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake.current);
      window.removeEventListener("resize", wake.current);
    };
  }, [count]);

  const pick = (target: EventTarget, list: Element) => {
    const i = [...list.children].indexOf((target as Element).closest(".panel")!);
    if (i >= 0) picked.current = i;
    wake.current();
  };
  // Only a mouse that really moves: one that merely rests here must not change which folder a visitor came back to.
  const point = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType === "mouse" && (event.movementX || event.movementY)) pick(event.target, event.currentTarget);
  };
  const focus = (event: FocusEvent<HTMLUListElement>) => {
    if (event.target.matches(":focus-visible")) pick(event.target, event.currentTarget);
  };
  const drop = () => {
    picked.current = null;
    wake.current();
  };

  return (
    <ul ref={ref} className="panels" style={{ "--n": count } as CSSProperties} onPointerMove={point} onPointerLeave={drop} onFocus={focus} onBlur={drop}>
      {children}
    </ul>
  );
}
