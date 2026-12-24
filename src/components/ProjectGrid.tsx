import type { CSSProperties } from "react";
import Link from "next/link";
import { projects } from "@/data/projects";
import { Stamp } from "./Stamp";

/** Columns left in the last row, so the closing card always completes the grid. */
const remaining = (columns: number) => columns - (projects.length % columns);

export function ProjectGrid({ summaries = false }: { summaries?: boolean }) {
  const spans = { "--span-2": remaining(2), "--span-4": remaining(4) } as CSSProperties;
  return (
    <ul className="cards" style={spans}>
      {projects.map((project) => (
        <li key={project.slug} className="card">
          {summaries && <p className="card-summary">{project.summary}</p>}
          <h3>{project.title}</h3>
          <p className="card-tech">{project.tech.join(", ")}</p>
        </li>
      ))}
      <li className="card card-next">
        <Link href="/#contact">
          <Stamp lines={["The next one", "is yours"]} />
        </Link>
      </li>
    </ul>
  );
}
