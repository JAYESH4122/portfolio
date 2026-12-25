import Link from "next/link";
import type { CSSProperties } from "react";
import { projects, type Project } from "@/data/projects";
import { fitTitle } from "@/data/title-fit";
import { Arrow } from "./Icons";
import { PosterPile } from "./PosterPile";
import { ProjectArt } from "./ProjectArt";
import { Stamp } from "./Stamp";

const TONES = ["paper", "ink", "red"] as const;
const toneOf = (i: number) => TONES[i % TONES.length];

function Poster({ project, index }: { project: Project; index: number }) {
  const { lines, width } = fitTitle(project.title);
  return (
    <li className="sheet" data-tone={toneOf(index)} data-side={index % 2 ? "left" : "right"} data-art={project.art}>
      <div className="sheet-edge" />
      <div className="sheet-shade" />
      <article className="sheet-face">
        <div className="sheet-art"><ProjectArt name={project.art} /></div>
        <h3 style={{ "--fit": width, "--lines": lines.length } as CSSProperties}>
          <span>{lines.map((line) => <span key={line}>{line} </span>)}</span>
        </h3>
        <div className="sheet-text">
          <p className="sheet-summary">{project.summary}</p>
          <p className="sheet-tech">{project.tech.join(", ")}</p>
          <p className="sheet-links">
            <Link href={`/work/${project.slug}`} className="sheet-open">See {project.title} <Arrow /></Link>
            {project.links?.map(({ label, href }) => (
              <a key={href} href={href} aria-label={`${label}: ${project.title}`}>{label}</a>
            ))}
          </p>
        </div>
      </article>
    </li>
  );
}

/** Every project is a poster as large as the window. The last sheet is the visitor's. */
export function Posters() {
  return (
    <PosterPile projects={projects.length}>
      {projects.map((project, i) => <Poster key={project.slug} project={project} index={i} />)}
      <li className="sheet sheet-next" data-tone={toneOf(projects.length - 1) === "ink" ? "paper" : "ink"}>
        <div className="sheet-edge" />
        <div className="sheet-shade" />
        <div className="sheet-face">
          <Link href="/#contact"><Stamp lines={["The next one", "is yours"]} /></Link>
        </div>
      </li>
    </PosterPile>
  );
}
