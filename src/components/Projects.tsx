import Image from "next/image";
import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { projects, type Project } from "@/data/projects";
import { Drawer } from "./Drawer";
import { Arrow } from "./Icons";
import { ProjectArt } from "./ProjectArt";

/** What there is to see of a project: a screenshot, or a drawing where there is no screen. */
export function Preview({ project: { screenshot, art }, sizes, preload }: { project: Project; sizes: string; preload?: boolean }) {
  if (screenshot) return <Image src={screenshot.image} alt={screenshot.alt} sizes={sizes} preload={preload} />;
  return art && <ProjectArt name={art} />;
}

/** The preview and the title have names of their own, so on a click they move to their places on the project page. */
function Panels({ shown }: { shown: Project[] }) {
  return (
    <>
      {shown.map((project, i) => (
        <li key={project.slug} className="panel" style={{ "--k": i } as CSSProperties}>
          <ViewTransition name={`project-${project.slug}`} share="poster" default="none">
            <div className="panel-view"><Preview project={project} sizes="(min-width: 900px) 56vw, 92vw" /></div>
          </ViewTransition>
          <div className="panel-text">
            <ViewTransition name={`title-${project.slug}`} share="poster-title" default="none">
              <h3><Link href={`/work/${project.slug}`}>{project.title}<span className="panel-stop" aria-hidden="true">.</span> <Arrow /></Link></h3>
            </ViewTransition>
            <p>{project.summary}</p>
          </div>
        </li>
      ))}
    </>
  );
}

/** All of them, one beside the other. */
export function ProjectGrid() {
  return <ul className="panels"><Panels shown={projects} /></ul>;
}

/** The first few as cards in a drawer, for the home page. */
export function ProjectDrawer({ most }: { most: number }) {
  const shown = projects.slice(0, most);
  return <Drawer count={shown.length}><Panels shown={shown} /></Drawer>;
}
