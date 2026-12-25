import { site } from "@/config/site";
import { skillGroups } from "@/data/skills";

/** What I stand for and what I work with. The bullet draws each line and stamps the logos onto the paper as it passes. */
export function About() {
  return (
    <section className="about" id="about" aria-labelledby="about-title">
      <div className="about-copy">
        <h2 id="about-title">
          {site.manifesto.map((line) => <span key={line}>{line} </span>)}
        </h2>
        <p className="body">{site.about}</p>
      </div>
      <div className="expertise" id="expertise">
        {skillGroups.map(({ title, skills }) => (
          <div key={title} className="skills">
            <h3>{title}</h3>
            <ul>
              {skills.map(({ name, Logo }) => (
                <li key={name}>
                  <Logo className="skill-logo" aria-hidden="true" />
                  {name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
