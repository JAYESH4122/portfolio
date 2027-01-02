import { education, jobs, type Entry } from "@/data/background";

function Entries({ of }: { of: Entry[] }) {
  return (
    <ol>
      {of.map(({ years, title, place, text }) => (
        <li key={years + title}>
          <p className="years">{years}</p>
          <div>
            <h3>{title}</h3>
            <p>{place}</p>
            {text && <p className="entry-text">{text}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Where I have worked and what I studied, on either side of the line the card draws. */
export function Background() {
  return (
    <section className="background" id="background" aria-label="Experience and education">
      <div className="background-page">
        <div className="jobs">
          <h2>Experience</h2>
          <Entries of={jobs} />
        </div>
        <div className="education">
          <h2>Education</h2>
          <Entries of={education} />
        </div>
        <span className="trail" aria-hidden="true" />
      </div>
    </section>
  );
}
