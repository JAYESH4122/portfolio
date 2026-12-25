"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Tells its content how far it has come through the window: --p goes from 0, when its top
 * is at `from`, to 1, when its bottom is at `to` (shares of the window's height).
 * Without scripts or motion --p stays unset, and the styles fall back to the finished state.
 */
export function Scrub({ from = 0.92, to = 0.62, className, children }: { from?: number; to?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const element = ref.current!;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      const view = window.innerHeight;
      // Something at the very end of the page may never get as far as `to`.
      const left = document.documentElement.scrollHeight - view - window.scrollY;
      const start = from * view;
      const end = Math.max(to * view - height, Math.min(start - 1, top - left));
      element.style.setProperty("--p", Math.min(1, Math.max(0, (start - top) / (start - end))).toFixed(4));
    };
    const queue = () => {
      frame ||= requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [from, to]);
  return <div ref={ref} className={className}>{children}</div>;
}
