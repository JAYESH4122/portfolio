import type { Metadata } from "next";
import { About } from "@/components/About";
import { Portrait } from "@/components/Portrait";
import { Stamp } from "@/components/Stamp";
import { StoryboardLab } from "@/components/StoryboardLab";
import { site } from "@/config/site";

/** Review page for the step 4B storyboards. Not linked from the site; removed before launch. */
export const metadata: Metadata = { title: "Storyboard — review", robots: { index: false, follow: false } };

export default function StoryboardPage() {
  return (
    <main id="main">
      <section className="hero" style={{ position: "relative", top: 0 }}>
        <div className="hero-copy">
          <p className="label">01 / Hero — <span>Standby</span></p>
          <div className="hero-title">
            <h1 id="hero-title">
              <span>Jayesh <span aria-hidden="true">/</span> PJ </span>
              <span>Portfolio</span>
            </h1>
            <Stamp className="hero-stamp" lines={["Full-stack", "developer"]} note={site.availability} />
          </div>
          <p className="tagline"><span aria-hidden="true">+ </span>{site.tagline}</p>
          <p className="role">{site.role} • {site.location}</p>
        </div>
        <Portrait />
        <div className="hero-border" aria-hidden="true" />
      </section>
      <About />
      <StoryboardLab />
    </main>
  );
}
