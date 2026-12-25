import type { Metadata } from "next";
import { ViewTransition, type CSSProperties } from "react";
import { PageNav } from "@/components/PageNav";
import { Name, Preview } from "@/components/Projects";
import { Slits } from "@/components/Slits";
import { site } from "@/config/site";
import { projects } from "@/data/projects";
import { tornSheet } from "@/story/torn";

export const metadata: Metadata = { title: `All projects — ${site.name}` };

export default function WorkPage() {
  return (
    <main id="main" className="index">
      <PageNav back="/#work" all={false} />
      <h1>All projects</h1>
      <Slits
        items={projects.map((project, i) => ({
          slug: project.slug,
          tone: project.tone,
          summary: project.summary,
          name: (
            <ViewTransition name={`title-${project.slug}`} share="poster-title" default="none">
              <span className="slit-name"><Name>{project.title}</Name></span>
            </ViewTransition>
          ),
          view: (
            <span className="slit-edge" style={{ "--torn": tornSheet(i * 97 + 5, 20), "--fibre": tornSheet(i * 97 + 5, 20, true, 7) } as CSSProperties}>
              <ViewTransition name={`project-${project.slug}`} share="poster" default="none">
                <span className="slit-view"><Preview project={project} sizes="100vw" /></span>
              </ViewTransition>
            </span>
          ),
        }))}
      />
    </main>
  );
}
