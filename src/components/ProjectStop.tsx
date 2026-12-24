import Link from "next/link";
import type { Project } from "@/data/projects";
import { Arrow } from "./Icons";

/** One project in the dark. `data-cut` names its silhouette in public/shadows; Rooms draws the room behind it. */
export function ProjectStop({ project, id }: { project: Project; id?: string }) {
  return (
    <section className="stop" id={id} data-cut={project.slug} data-kind="project" aria-labelledby={`stop-${project.slug}`}>
      <div className="stop-frame">
        <div className="stop-copy">
          <h2 id={`stop-${project.slug}`}>{project.title}</h2>
          <p className="line">{project.summary}</p>
          <p className="tech">{project.tech.join(", ")}</p>
          <Link href={`/work/${project.slug}`} className="text-link">View project <Arrow /></Link>
        </div>
      </div>
    </section>
  );
}
