import Image from "next/image";
import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { projects, type Project } from "@/data/projects";
import { cardFaces } from "./CardFaces";
import { Cards } from "./Cards";
import { Around, Arrow } from "./Icons";

/** The screenshot of a project. */
export function Preview({ project: { screenshot }, sizes, preload }: { project: Project; sizes: string; preload?: boolean }) {
  return <Image src={screenshot.image} alt={screenshot.alt} sizes={sizes} preload={preload} />;
}

/** A name with the red full stop from the hero, which never stands in a line of its own. */
export function Name({ children }: { children: string }) {
  const words = children.split(" ");
  const last = words.pop();
  return <>{words.map((word) => `${word} `)}<span className="name-end">{last}<span className="stop" aria-hidden="true">.</span></span></>;
}

/**
 * The next project, at the end of a project page, as a folder: its colour, a tab with its name,
 * and the preview inside. All three have names of their own, so on a click the folder opens
 * into the project's page.
 */
export function Folder({ project, sizes }: { project: Project; sizes: string }) {
  const { slug, title } = project;
  return (
    <>
      <ViewTransition name={`paper-${slug}`} share="paper" default="none"><div className="folder-paper" /></ViewTransition>
      <div className="folder-tab">
        <ViewTransition name={`title-${slug}`} share="poster-title" default="none">
          <h2><Link href={`/work/${slug}`}><Name>{title}</Name></Link></h2>
        </ViewTransition>
      </div>
      <p className="folder-line">Next project</p>
      <ViewTransition name={`project-${slug}`} share="poster" default="none">
        <div className="folder-view"><Preview project={project} sizes={sizes} /></div>
      </ViewTransition>
      <Link href={`/work/${slug}`} className="folder-cover" tabIndex={-1} aria-hidden="true" />
    </>
  );
}

/** Thickness of a card: this many sheets, one behind the other. */
const SHEETS = Array.from({ length: 13 }, (_, i) => i);

/** The projects that have a card, for the home page. */
export const carded = projects.filter(({ slug }) => slug in cardFaces);

/**
 * A slab with the website on its face, pieces of it standing off, and its name on the
 * back, which shows when a visitor flips it. Its colour, name and screen open into the project's page, like those of a folder.
 */
function Card({ project: { slug, title, summary, tone } }: { project: Project }) {
  const { screen, pieces } = cardFaces[slug];
  return (
    <li id={`work-${slug}`} className={`panel card card-${slug}`} data-tone={tone}>
      <div className="card-shade" aria-hidden="true" />
      <div className="card-turn">
        <div className="card-sway">
          <div className="card-tilt">
            <p className="card-back" aria-hidden="true"><span><Name>{title}</Name></span></p>
            {SHEETS.map((i) => <div key={i} className="card-sheet" style={{ "--i": i } as CSSProperties} aria-hidden="true" />)}
            <div className="card-face">
              <ViewTransition name={`paper-${slug}`} share="paper" default="none"><div className="card-paper" /></ViewTransition>
              <ViewTransition name={`project-${slug}`} share="poster" default="none"><div className="card-screen" aria-hidden="true">{screen}</div></ViewTransition>
              <div className="card-lip">
                <ViewTransition name={`title-${slug}`} share="poster-title" default="none">
                  <h3><Link href={`/work/${slug}`}><Name>{title}</Name></Link></h3>
                </ViewTransition>
                <p className="sr-only">{summary}</p>
                <span className="card-open" aria-hidden="true">Open project <Arrow /></span>
              </div>
            </div>
            <div className="card-pieces" aria-hidden="true">{pieces}</div>
          </div>
        </div>
      </div>
      <Link href={`/work/${slug}`} className="card-cover" tabIndex={-1} aria-hidden="true" />
      <button type="button" className="card-flip" aria-label={`Flip the ${title} card`} aria-pressed="false"><Around /> Flip</button>
    </li>
  );
}

export function ProjectCards() {
  return <Cards>{carded.map((project) => <Card key={project.slug} project={project} />)}</Cards>;
}
