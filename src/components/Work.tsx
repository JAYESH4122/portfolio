import Link from "next/link";
import { projects } from "@/data/projects";
import { Arrow } from "./Icons";

/** The gallery: one project per stop, each beside its own object. */
export function Work() {
  return (
    <section className="stop" id="work" aria-labelledby="work-title">
      <h2 id="work-title" className="sr-only">Selected projects</h2>
      {projects.map((project) => (
        <div key={project.slug} className="stop-pair">
          <article className="stop-view work-stop" data-scene={project.art}>
            <div className="stop-text">
              <p className="label">03 — / Selected work</p>
              <h3>{project.title}</h3>
              <p className="work-summary">{project.summary}</p>
              <p className="work-tech">{project.tech.join(", ")}</p>
              <p><Link href={`/work/${project.slug}`} className="text-link" aria-label={`View project: ${project.title}`}>View project <Arrow /></Link></p>
            </div>
          </article>
          <div className="stop-gap" />
        </div>
      ))}
      <div className="stop-view work-stop" data-scene="next">
        <div className="stop-text">
          <h3 className="solid">The next one is yours.</h3>
          <p><Link href="/#contact" className="send">Get in touch <Arrow /></Link></p>
          <p><Link href="/work" className="text-link">View all work <Arrow /></Link></p>
        </div>
      </div>
    </section>
  );
}
