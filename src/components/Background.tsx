import type { CSSProperties } from "react";
import { education, jobs, type Entry } from "@/data/background";
import { DollScene } from "./DollScene";

/** How tall each doll is, as a share of the largest. */
const SIZES = [1, 0.84, 0.69, 0.56, 0.44];

function Stage({ of: { years, title, text, look }, index }: { of: Entry; index: number }) {
  return (
    <>
      <div className="doll" style={{ "--size": SIZES[index] } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small still of the doll, for before and without the 3D ones */}
        <img src={`/images/dolls/${look.word.toLowerCase()}.webp`} alt="" loading="lazy" decoding="async" />
      </div>
      <div className="doll-text">
        <p className="years">{years}</p>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </>
  );
}

/**
 * Where I have worked and what I studied, as dolls inside dolls: each project was a bigger one of the same kind, and
 * the degree is the smallest, inside all of them. On wide screens they stand in a row, the first on the left.
 */
export function Background() {
  return (
    <section className="background" id="background" aria-label="Experience and education">
      <div className="background-page">
        <div className="jobs">
          <div className="jobs-head">
            <h2>Experience</h2>
            <p>Software Developer since May 2025. One job, and every part of it grew out of the one before.</p>
          </div>
          <ol>
            {jobs.map((job, i) => <li key={job.title} className="rung"><Stage of={job} index={i} /></li>)}
          </ol>
        </div>
        <div className="education">
          <h2>Education</h2>
          <div className="rung"><Stage of={education} index={jobs.length} /></div>
        </div>
        <span className="trail" aria-hidden="true" />
      </div>
      <DollScene />
    </section>
  );
}
