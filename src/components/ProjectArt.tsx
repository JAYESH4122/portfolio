import type { ReactNode } from "react";

/*
  One flat drawing per project: solid ink, one thing in red. `currentColor` is the
  ink, so a drawing turns with its card. `data-target` marks what the bullet hits.
*/
const SEAL = `M${Array.from({ length: 32 }, (_, i) => {
  const [angle, r] = [(i / 32) * Math.PI * 2, i % 2 ? 37 : 43];
  return `${(160 + Math.cos(angle) * r).toFixed(1)} ${(142 + Math.sin(angle) * r).toFixed(1)}`;
}).join("L")}Z`;

const drawings = {
  /** A shirt on a hanger, with the price tag. On its poster the cord reaches up to the edge of the sheet. */
  shirt: {
    view: "38 10 254 212",
    lines: (
    <>
      <path d="M160 13V-600" stroke="currentColor" strokeWidth="2" />
      <path d="M160 48c0-9 13-11 13-22a13 13 0 0 0-26 0" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <path d="M160 46 236 84l44 46-34 30-20-18v78H94v-78l-20 18-34-30 44-46Z" fill="currentColor" />
      <path d="M134 60c4 22 48 22 52 0" fill="none" stroke="var(--under)" strokeWidth="5" />
      <path d="M160 82v138" stroke="var(--under)" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" />
      <path d="m226 150 20 22" stroke="var(--red)" strokeWidth="3" />
      <path data-target d="m238 172 16-8 28 34-22 19-28-34Z" fill="var(--red)" />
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
      <circle data-target cx="221" cy="65" r="13" fill="var(--red)" />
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
      <path data-target d="m106 118 104 14-3 20-104-14Z" fill="var(--red)" />
      <path d="m216 46-4 30 30 4Z" fill="var(--under)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </>
    ),
  },
  /** Two passes without a name or a face, and the seal that brings them together. */
  passes: {
    view: "12 14 296 206",
    lines: (
    <>
      {["rotate(-9 92 116)", "translate(136 0) rotate(9 92 116)"].map((place) => (
        <g key={place} transform={place}>
          <rect x="36" y="30" width="112" height="172" rx="9" fill="currentColor" />
          <rect x="76" y="40" width="32" height="7" rx="3.5" fill="var(--under)" />
          <path d="M52 60h80v78H52z" fill="var(--under)" />
          <g fill="currentColor">
            <circle cx="92" cy="90" r="19" />
            <path d="M60 139v-1c0-18 12-28 32-28s32 10 32 28v1Z" />
          </g>
          <path d="M66 84h52v10H66z" fill="var(--under)" />
          <path d="M52 156h80M52 174h48" stroke="var(--under)" strokeWidth="7" />
        </g>
      ))}
      <g data-target>
        <path d={SEAL} fill="var(--red)" stroke="var(--under)" strokeWidth="6" strokeLinejoin="round" />
        <circle cx="160" cy="142" r="29" fill="none" stroke="var(--under)" strokeWidth="2.5" />
        <path d="m146 143 10 10 19-22" fill="none" stroke="var(--under)" strokeWidth="7" />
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
