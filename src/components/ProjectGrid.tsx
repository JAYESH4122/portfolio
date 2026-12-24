import Link from "next/link";
import { projects } from "@/data/projects";
import { CardTilt } from "./CardTilt";
import { ProjectArt } from "./ProjectArt";
import { Stamp } from "./Stamp";

/** Where the bullet went through: torn paper around ink. */
function Hole() {
  return (
    <svg className="card-hole" viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M-6.4-1.5-4.6-3.6-3.9-5.6-1.2-5.2 1-6.9 2.8-4.9 5.6-4.3 5.4-1.6 7.1.6 5 2.4 4.5 5 1.7 4.9-.6 6.6-2.4 4.7-5.3 4.3-5 1.7Z" fill="currentColor" />
      <path d="M1-6.9 1.6-9.2M7.1.6 9.3 1M-5.3 4.3-6.9 5.8" fill="none" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );
}

/** Two in a row, a wide one and a narrow one, changing sides. The closing card always has a row of its own. */
export function ProjectGrid() {
  return (
    <CardTilt>
      {projects.map((project) => (
        <li key={project.slug} className="card">
          <ProjectArt name={project.art} />
          <Hole />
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
