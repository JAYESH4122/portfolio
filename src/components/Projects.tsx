import Image from "next/image";
import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { projects, type Project } from "@/data/projects";
import { Drawer } from "./Drawer";
import { ProjectArt } from "./ProjectArt";

/** What there is to see of a project: a screenshot, or a drawing where there is no screen. */
export function Preview({ project: { screenshot, art }, sizes, preload }: { project: Project; sizes: string; preload?: boolean }) {
  if (screenshot) return <Image src={screenshot.image} alt={screenshot.alt} sizes={sizes} preload={preload} />;
  return art && <ProjectArt name={art} />;
}

/** A name with the red full stop from the hero, which never stands in a line of its own. */
export function Name({ children }: { children: string }) {
  const words = children.split(" ");
  const last = words.pop();
  return <>{words.map((word) => `${word} `)}<span className="name-end">{last}<span className="stop" aria-hidden="true">.</span></span></>;
}

/**
 * A project as a folder: its colour, a tab with its name, and the preview inside. All three
 * have names of their own, so on a click the folder opens into the project's page.
 */
export function Folder({ project, sizes, line = project.summary, heading: Heading = "h3" }: { project: Project; sizes: string; line?: string; heading?: "h2" | "h3" }) {
  const { slug, title } = project;
  return (
    <>
      <ViewTransition name={`paper-${slug}`} share="paper" default="none"><div className="folder-paper" /></ViewTransition>
      <div className="folder-tab">
        <ViewTransition name={`title-${slug}`} share="poster-title" default="none">
          <Heading><Link href={`/work/${slug}`}><Name>{title}</Name></Link></Heading>
        </ViewTransition>
      </div>
      <p className="folder-line">{line}</p>
      <ViewTransition name={`project-${slug}`} share="poster" default="none">
        <div className="folder-view"><Preview project={project} sizes={sizes} /></div>
      </ViewTransition>
      <Link href={`/work/${slug}`} className="folder-cover" tabIndex={-1} aria-hidden="true" />
    </>
  );
}

/** The first few as folders in a drawer, for the home page. */
export function ProjectDrawer({ most }: { most: number }) {
  const shown = projects.slice(0, most);
  return (
    <Drawer count={shown.length}>
      {shown.map((project, i) => (
        <li key={project.slug} id={`work-${project.slug}`} className="panel folder" data-tone={project.tone} data-end={i === 0 ? "left" : i === shown.length - 1 ? "right" : undefined} style={{ "--k": i, "--share": i / Math.max(1, shown.length - 1) } as CSSProperties}>
          <Folder project={project} sizes="(min-width: 900px) 56vw, 92vw" />
        </li>
      ))}
    </Drawer>
  );
}
