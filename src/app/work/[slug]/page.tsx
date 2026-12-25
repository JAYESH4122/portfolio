import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ViewTransition, type CSSProperties } from "react";
import { CaseStage } from "@/components/CaseStage";
import { Arrow } from "@/components/Icons";
import { PageNav } from "@/components/PageNav";
import { Folder, Name, Preview } from "@/components/Projects";
import { Scrub } from "@/components/Scrub";
import { site } from "@/config/site";
import { projects } from "@/data/projects";
import { logoOf } from "@/data/skills";
import { tornSheet } from "@/story/torn";

/** Only the projects in the data file exist; anything else is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => projects.map(({ slug }) => ({ slug }));

const find = async (params: Promise<{ slug: string }>) => {
  const { slug } = await params;
  const index = projects.findIndex((project) => project.slug === slug);
  if (index < 0) notFound();
  return { project: projects[index], next: projects[(index + 1) % projects.length] };
};

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { project } = await find(params);
  return { title: `${project.title} — ${site.name}`, description: project.summary };
}

/** A drawing stands in the middle of a canvas of this size; see ProjectArt.tsx. */
const DRAWING: [number, number] = [1600, 1000];

export default async function ProjectPage({ params }: PageProps<"/work/[slug]">) {
  const { project, next } = await find(params);
  const { slug, title, summary, tone, about: [lead, ...more] = [], tech, role, links = [], screenshot, focus = [] } = project;
  const canvas: [number, number] = screenshot ? [screenshot.image.width, screenshot.image.height] : DRAWING;
  return (
    <main id="main" className="case" data-tone={tone}>
      <CaseStage
        canvas={canvas}
        focus={focus}
        head={
          <>
            <ViewTransition name={`paper-${slug}`} share="paper" default="none"><div className="case-paper" /></ViewTransition>
            <PageNav back={`/#work-${slug}`} />
            <div className="case-title">
              <ViewTransition name={`title-${slug}`} share="poster-title" default="none"><h1><Name>{title}</Name></h1></ViewTransition>
              <p>{summary}</p>
            </div>
          </>
        }
      >
        <ViewTransition name={`project-${slug}`} share="poster" default="none">
          <div className="case-frame">
            <div className="case-image" style={{ aspectRatio: `${canvas[0]} / ${canvas[1]}` }}><Preview project={project} sizes="(min-width: 900px) 150vw, 300vw" preload /></div>
            <div className="case-mark" aria-hidden="true" />
          </div>
        </ViewTransition>
      </CaseStage>

      <div className="case-body" style={{ "--torn": tornSheet(31, 18, false), "--fibre": tornSheet(31, 18, false, 6) } as CSSProperties}>
        {lead && (
          <Scrub className="case-lead" from={0.9} to={0.55}>
            {/* The words take their ink one after the other. */}
            <p style={{ "--words": lead.split(" ").length } as CSSProperties}>
              {lead.split(" ").map((word, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{word} </span>)}
            </p>
            {more.map((text) => <p key={text} className="case-more">{text}</p>)}
          </Scrub>
        )}
        <Scrub className="case-facts" from={0.95} to={0.8}>
          {role && <p className="case-more">{role}</p>}
          <ul className="case-tech" aria-label="Built with" style={{ "--count": tech.length } as CSSProperties}>
            {tech.map((name, i) => {
              const Logo = logoOf(name);
              return <li key={name} style={{ "--i": i } as CSSProperties}>{Logo && <Logo aria-hidden="true" />}{name}</li>;
            })}
          </ul>
          {links.length > 0 && (
            <p className="case-links">
              {links.map(({ label, href }) => <a key={href} href={href}><span>{label}</span> <Arrow /></a>)}
            </p>
          )}
        </Scrub>
      </div>

      <Scrub className="case-next" from={1} to={1}>
        <div className="folder" data-tone={next.tone} data-end="left">
          <Folder project={next} sizes="(min-width: 900px) 70vw, 100vw" line="Next project" heading="h2" />
        </div>
      </Scrub>
    </main>
  );
}
