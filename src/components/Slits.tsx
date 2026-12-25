"use client";

import Link from "next/link";
import { useEffect, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";

export type Slit = { slug: string; tone: string; name: ReactNode; summary: string; view: ReactNode };

/**
 * All projects as lines on one sheet. The paper tears open along one of them at a time and
 * the project shows behind it: the one under the mouse, or the one tapped or reached with Tab.
 */
export function Slits({ items }: { items: Slit[] }) {
  const [open, setOpen] = useState(-1);
  // The first one opens by itself, once the page is there: this is how the sheet works.
  useEffect(() => {
    const timer = setTimeout(() => setOpen((now) => (now < 0 ? 0 : now)), 450);
    return () => clearTimeout(timer);
  }, []);
  return (
    <ul className="slits">
      {items.map(({ slug, tone, name, summary, view }, i) => {
        const choose = () => setOpen(i);
        return (
          <li
            key={slug}
            className="slit"
            data-tone={tone}
            data-open={open === i || undefined}
            onPointerEnter={(event: PointerEvent) => event.pointerType === "mouse" && choose()}
            onFocus={(event: FocusEvent) => event.target.matches(":focus-visible") && choose()}
          >
            <Link
              href={`/work/${slug}`}
              className="slit-link"
              // The first tap looks behind the paper, the second one goes there.
              onClick={(event: MouseEvent) => {
                if (open === i) return;
                event.preventDefault();
                choose();
              }}
            >
              <span className="slit-line">{name}<span className="slit-summary">{summary}</span></span>
              <span className="slit-gap"><span className="slit-room">{view}</span></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
