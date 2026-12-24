import { site, skills } from "@/config/site";
import { RoundStamp } from "./Stamp";

function SkillList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="skills">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

export function About() {
  return (
    <section className="about" id="about" aria-labelledby="about-title">
      <div className="about-copy">
        <p className="label">02 — / Manifesto &amp; about</p>
        <h2 id="about-title">
          {site.manifesto.map((line) => <span key={line}>{line} </span>)}
        </h2>
        <p className="body">{site.about}</p>
        <p className="body">{site.availability}, based in India.</p>
      </div>
      <RoundStamp />
      <div className="expertise" id="expertise">
        <SkillList title="Frontend" items={skills.frontend} />
        <SkillList title="Backend & tools" items={skills.backend} />
      </div>
    </section>
  );
}
