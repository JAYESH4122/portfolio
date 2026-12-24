import type { ReactNode } from "react";

/*
  One flat drawing per project: solid ink, one thing in red. `currentColor` is the
  ink, so a drawing turns with its card.
*/
const drawings = {
  /** A shirt on a hanger, with the price tag. */
  shirt: {
    view: "38 10 254 212",
    lines: (
    <>
      <path d="M160 48c0-9 13-11 13-22a13 13 0 0 0-26 0" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <path d="M160 46 236 84l44 46-34 30-20-18v78H94v-78l-20 18-34-30 44-46Z" fill="currentColor" />
      <path d="M134 60c4 22 48 22 52 0" fill="none" stroke="var(--under)" strokeWidth="5" />
      <path d="M160 82v138" stroke="var(--under)" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" />
      <path d="m226 150 20 22" stroke="var(--red)" strokeWidth="3" />
      <path d="m238 172 16-8 28 34-22 19-28-34Z" fill="var(--red)" />
      <circle cx="248" cy="177" r="3.4" fill="var(--under)" />
    </>
    ),
  },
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
  /** A pile of notes; the one that needs another look is marked. */
  notes: {
    view: "56 18 212 208",
    lines: (
    <>
      <g fill="var(--under)" stroke="currentColor" strokeWidth="5">
        <path d="m66 66 148-34 38 150-148 38Z" />
        <path d="m84 44 152-8 8 156-152 8Z" />
      </g>
      <path d="m96 30 120 16 26 34-16 124-150-20Z" fill="currentColor" />
      <path d="m114 68 70 9M110 96l100 13M106 154l80 11" stroke="var(--under)" strokeWidth="6" strokeLinecap="round" />
      <path d="m106 118 104 14-3 20-104-14Z" fill="var(--red)" />
      <path d="m216 46-4 30 30 4Z" fill="var(--under)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </>
    ),
  },
  /** Two people without a face, and the one who knows both. */
  people: {
    view: "4 36 312 184",
    lines: (
    <>
      <g fill="currentColor">
        <circle cx="70" cy="82" r="36" />
        <path d="M6 220c0-58 24-92 64-92s64 34 64 92Z" />
        <circle cx="250" cy="82" r="36" />
        <path d="M186 220c0-58 24-92 64-92s64 34 64 92Z" />
      </g>
      <path d="M28 70h84v18H28zM208 70h84v18h-84z" fill="var(--under)" />
      <g fill="var(--red)" stroke="var(--under)" strokeWidth="6">
        <path d="M94 226c0-66 26-104 66-104s66 38 66 104Z" />
        <circle cx="160" cy="80" r="40" />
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
