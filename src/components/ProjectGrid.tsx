import Link from "next/link";
import { projects } from "@/data/projects";
import { ProjectArt } from "./ProjectArt";

export function ProjectGrid() {
  return (
    <ul className="cards">
      {projects.map((project) => (
        <li key={project.slug} className="card">
          <ProjectArt name={project.art} />
          <div className="card-text">
            <h3><Link href={`/work/${project.slug}`}>{project.title}</Link></h3>
            <p>{project.summary}</p>
            <p className="card-tech">{project.tech.join(", ")}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
