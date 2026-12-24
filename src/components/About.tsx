import { site, skills } from "@/config/site";

export function About() {
  return (
    <section className="stop" id="about" aria-labelledby="about-title">
      <div className="stop-view about" data-scene="about">
        <p className="label">02 — / Manifesto &amp; about</p>
        <h2 id="about-title" className="stop-title solid">
          {site.manifesto.map((line) => <span key={line}>{line} </span>)}
        </h2>
        <div className="about-text">
          <p className="body">{site.about}</p>
          <p className="body">{site.availability}, based in India.</p>
        </div>
        <div className="seal" aria-hidden="true" />
      </div>
    </section>
  );
}

function Skills({ side, title, items }: { side: "frontend" | "backend"; title: string; items: string[] }) {
  return (
    <div className="stop-view skills" data-scene={side}>
      <p className="label">Expertise</p>
      <h3 className="stop-title solid">{title}</h3>
      <ul className="solid">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

export function Expertise() {
  return (
    <section className="stop" id="expertise" aria-label="Expertise">
      <div className="stop-pair">
        <Skills side="frontend" title="Frontend" items={skills.frontend} />
        <div className="stop-gap" />
      </div>
      <Skills side="backend" title="Backend & tools" items={skills.backend} />
    </section>
  );
}
