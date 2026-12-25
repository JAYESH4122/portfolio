import type { Metadata } from "next";
import { ProjectGrid } from "@/components/Projects";
import { site } from "@/config/site";

export const metadata: Metadata = { title: `All work — ${site.name}` };

export default function WorkPage() {
  return (
    <main id="main">
      <section className="work-page">
        <h1>All projects</h1>
        <ProjectGrid />
      </section>
    </main>
  );
}
