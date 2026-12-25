import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { projects, toneOf, type Project } from "@/data/projects";
import { fitTitle } from "@/data/title-fit";
import { Arrow } from "./Icons";
import { ProjectArt } from "./ProjectArt";
import { RipStage } from "./RipStage";
import { Stamp } from "./Stamp";

/** As many as fit side by side. The others are one click away, under "View all work". */
const SHOWN = 4;

/** Colour, drawing and title each have a name of their own, so on a click they move to their places on the project page. */
function Panel({ project }: { project: Project }) {
  const { slug, title, art, summary, tech, links = [] } = project;
  const { lines, width } = fitTitle(title);
  return (
    <li className="panel" data-tone={toneOf(project)}>
      <ViewTransition name={`project-${slug}`} share="poster" default="none"><div className="panel-back" /></ViewTransition>
      <article className="panel-face">
        <ViewTransition name={`title-${slug}`} share="poster-title" default="none">
          <h3 style={{ "--fit": width, "--lines": lines.length } as CSSProperties}>
            <span>{lines.map((line) => <span key={line}>{line} </span>)}</span>
          </h3>
        </ViewTransition>
        <div className="panel-art">
          <ViewTransition name={`art-${slug}`} share="poster-art" default="none"><ProjectArt name={art} /></ViewTransition>
        </div>
        <div className="panel-text">
          <p className="panel-summary">{summary}</p>
          <p className="panel-tech">{tech.join(", ")}</p>
          <p className="panel-links">
            <Link href={`/work/${slug}`} className="panel-open">See {title} <Arrow /></Link>
            {links.map(({ label, href }) => (
              <a key={href} href={href} aria-label={`${label}: ${title}`}>{label}</a>
            ))}
          </p>
        </div>
      </article>
    </li>
  );
}

/** One shot opens the sheet, and every project is there at once. */
export function Work() {
  return (
    <section className="work" id="work" aria-labelledby="work-title">
      <RipStage cover={<h2 id="work-title"><span>Selected </span><span>projects</span></h2>}>
        <ul className="panels">
          {projects.slice(0, SHOWN).map((project) => <Panel key={project.slug} project={project} />)}
        </ul>
      </RipStage>
      <div className="work-end">
        <Link href="/#contact" className="work-stamp"><Stamp lines={["The next one", "is yours"]} /></Link>
        <Link href="/work" className="text-link">View all work <Arrow /></Link>
      </div>
    </section>
  );
}
