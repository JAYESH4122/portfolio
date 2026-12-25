import Link from "next/link";
import { projects } from "@/data/projects";
import { Arrow } from "./Icons";
import { ProjectDrawer } from "./Projects";
import { RipStage } from "./RipStage";
import { Stamp } from "./Stamp";

/** As many as fit on one screen. */
const SHOWN = 4;

/** One shot opens the sheet, and every project is there at once. */
export function Work() {
  return (
    <section className="work" id="work" aria-labelledby="work-title">
      <RipStage cover={<h2 id="work-title"><span>Selected </span><span>projects</span></h2>}>
        <ProjectDrawer most={SHOWN} />
      </RipStage>
      <div className="work-end">
        <Link href="/#contact" className="work-stamp"><Stamp lines={["The next one", "is yours"]} /></Link>
        {projects.length > SHOWN && <Link href="/work" className="text-link">View all work <Arrow /></Link>}
      </div>
    </section>
  );
}
