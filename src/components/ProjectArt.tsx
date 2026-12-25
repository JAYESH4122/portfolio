import type { ReactNode } from "react";

/*
  One flat drawing per project: solid ink, one thing in red. `currentColor` is the
  ink, so a drawing turns with its card.
*/
const drawings = {
  /** A radar that has found one. */
  radar: {
    view: "56 8 208 208",
    lines: (
    <>
      <circle cx="160" cy="112" r="104" fill="currentColor" />
      <g fill="none" stroke="var(--under)" strokeWidth="2.5">
        <circle cx="160" cy="112" r="78" />
        <circle cx="160" cy="112" r="50" />
        <circle cx="160" cy="112" r="22" />
        <path d="M160 14v196M62 112h196" strokeWidth="1.5" />
      </g>
      <path d="M160 112 208 15a108 108 0 0 1 51 52Z" fill="var(--under)" />
      <circle cx="221" cy="65" r="13" fill="var(--red)" />
      <g fill="var(--under)">
        <circle cx="112" cy="84" r="4.5" />
        <circle cx="130" cy="168" r="4.5" />
        <circle cx="204" cy="150" r="4.5" />
      </g>
    </>
    ),
  },
} satisfies Record<string, { view: string; lines: ReactNode }>;

export type ArtName = keyof typeof drawings;

export function ProjectArt({ name }: { name: ArtName }) {
  const { view, lines } = drawings[name];
  return <svg className="art" viewBox={view} aria-hidden="true">{lines}</svg>;
}
