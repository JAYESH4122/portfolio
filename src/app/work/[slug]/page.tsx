import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Arrow } from "@/components/Icons";
import { ProjectArt } from "@/components/ProjectArt";
import { site } from "@/config/site";
import { projects, toneOf } from "@/data/projects";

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

export default async function ProjectPage({ params }: PageProps<"/work/[slug]">) {
  const { project, next } = await find(params);
  const { slug, title, summary, art, about = [], tech, role, links = [], screenshot } = project;
  return (
    <main id="main" className="project">
      <div className="project-head">
        <Link href="/work" className="text-link back"><Arrow /> All work</Link>
        <ViewTransition name={`title-${slug}`} share="poster-title" default="none"><h1>{title}</h1></ViewTransition>
        <p className="project-summary">{summary}</p>
      </div>
      <div className={screenshot ? "shot" : "shot shot-art"} data-tone={toneOf(project)}>
        <ViewTransition name={`project-${slug}`} share="poster" default="none">
          {screenshot ? (
            <Image src={screenshot.image} alt={screenshot.alt} preload sizes="(min-width: 900px) 64vw, 100vw" />
          ) : (
            <div className="shot-back" />
          )}
        </ViewTransition>
        {!screenshot && <ViewTransition name={`art-${slug}`} share="poster-art" default="none"><ProjectArt name={art} /></ViewTransition>}
      </div>
      <div className="project-facts">
        {about.map((text) => <p key={text} className="body">{text}</p>)}
        <dl>
          {role && (
            <div>
              <dt>Role</dt>
              <dd>{role}</dd>
            </div>
          )}
          <div>
            <dt>Built with</dt>
            {tech.map((item) => <dd key={item}>{item}</dd>)}
          </div>
          {links.length > 0 && (
            <div>
              <dt>Links</dt>
              {links.map(({ label, href }) => <dd key={href}><a href={href}>{label}</a></dd>)}
            </div>
          )}
        </dl>
      </div>
      <Link href={`/work/${next.slug}`} className="next-project">
        <span className="label">Next project</span>
        <span className="next-title">{next.title} <Arrow /></span>
      </Link>
    </main>
  );
}
