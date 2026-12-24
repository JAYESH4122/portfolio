"use client";

import type { CSSProperties, PointerEvent, ReactNode } from "react";

const LIMIT = 7;

/** The grid of cards. Under a mouse each card leans a few degrees towards the pointer. */
export function CardTilt({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const lean = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== "mouse") return;
    const over = (event.target as Element).closest<HTMLElement>(".card");
    for (const card of event.currentTarget.children as HTMLCollectionOf<HTMLElement>) {
      if (card !== over || event.type === "pointerleave") {
        card.style.removeProperty("--lean-x");
        card.style.removeProperty("--lean-y");
        continue;
      }
      const box = card.getBoundingClientRect();
      card.style.setProperty("--lean-x", (((event.clientY - box.top) / box.height - 0.5) * -2 * LIMIT).toFixed(2));
      card.style.setProperty("--lean-y", (((event.clientX - box.left) / box.width - 0.5) * 2 * LIMIT).toFixed(2));
    }
  };
  return <ul className="cards" style={style} onPointerMove={lean} onPointerLeave={lean}>{children}</ul>;
}
