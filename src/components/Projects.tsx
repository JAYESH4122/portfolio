import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { projects, type Project } from "@/data/projects";
import { Arrow } from "./Icons";
import { ProjectArt } from "./ProjectArt";

/** What there is to see of a project: a screenshot, or a drawing where there is no screen. */
export function Preview({ project: { screenshot, art }, sizes, preload }: { project: Project; sizes: string; preload?: boolean }) {
  if (screenshot) return <Image src={screenshot.image} alt={screenshot.alt} sizes={sizes} preload={preload} />;
  return art && <ProjectArt name={art} />;
}

/** The preview and the title have names of their own, so on a click they move to their places on the project page. */
export function Projects({ most }: { most?: number }) {
  return (
    <ul className="panels">
      {projects.slice(0, most).map((project) => (
        <li key={project.slug} className="panel">
          <ViewTransition name={`project-${project.slug}`} share="poster" default="none">
            <div className="panel-view"><Preview project={project} sizes="(min-width: 900px) 50vw, 45vw" /></div>
          </ViewTransition>
          <div className="panel-text">
            <ViewTransition name={`title-${project.slug}`} share="poster-title" default="none">
              <h3><Link href={`/work/${project.slug}`}>{project.title} <Arrow /></Link></h3>
            </ViewTransition>
            <p>{project.summary}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
