import type { Metadata } from "next";
import { ProjectGrid } from "@/components/ProjectGrid";
import { site } from "@/config/site";

export const metadata: Metadata = { title: `All work — ${site.name}` };

export default function WorkPage() {
  return (
    <main id="main">
      <section className="work work-page">
        <p className="label">All work</p>
        <div className="work-head"><h1>Projects</h1></div>
        <ProjectGrid summaries />
      </section>
    </main>
  );
}
