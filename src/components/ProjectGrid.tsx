import Link from "next/link";
import { projects } from "@/data/projects";
import { CardTilt } from "./CardTilt";
import { ProjectArt } from "./ProjectArt";
import { Stamp } from "./Stamp";

/** Two in a row, a wide one and a narrow one, changing sides. The closing card always has a row of its own. */
export function ProjectGrid() {
  return (
    <CardTilt>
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
      <li className="card card-next">
        <Link href="/#contact">
          <Stamp lines={["The next one", "is yours"]} />
        </Link>
      </li>
    </CardTilt>
  );
}
