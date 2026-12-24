import { Contact } from "@/components/Contact";
import { Opening } from "@/components/Opening";
import { ProjectStop } from "@/components/ProjectStop";
import { Rooms } from "@/components/Rooms";
import { site } from "@/config/site";
import { projects } from "@/data/projects";

/** Step 1: the opening, one project and the end. The rest of the room follows once these are approved. */
export default function Home() {
  return (
    <main id="main">
      <Opening />
      <Rooms />
      <ProjectStop id="work" project={projects[0]} />
      <section className="stop" data-cut="name" data-kind="name" aria-label={site.name}>
        <div className="stop-frame" />
      </section>
      <Contact />
    </main>
  );
}
