import Link from "next/link";
import { ViewTransition } from "react";
import { projects } from "@/data/projects";
import { CardTilt } from "./CardTilt";
import { ProjectArt } from "./ProjectArt";
import { Stamp } from "./Stamp";

/** Two in a row, a wide one and a narrow one, changing sides. The closing card always has a row of its own. */
export function ProjectGrid() {
  return (
    <CardTilt>
      {projects.map(({ slug, art, title, summary, tech }) => (
        <li key={slug} className="card">
          <ViewTransition name={`art-${slug}`} share="poster-art" default="none"><ProjectArt name={art} /></ViewTransition>
          <div className="card-text">
            <ViewTransition name={`title-${slug}`} share="poster-title" default="none">
              <h3><Link href={`/work/${slug}`}>{title}</Link></h3>
            </ViewTransition>
            <p>{summary}</p>
            <p className="card-tech">{tech.join(", ")}</p>
          </div>
        </li>
      ))}
      <li className="card card-next">
        <Link href="/#contact">
          <Stamp lines={["The next one", "is yours"]} />
        </Link>
      </li>
    </CardTilt>
  );
}
