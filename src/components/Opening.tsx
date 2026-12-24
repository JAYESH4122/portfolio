import { site } from "@/config/site";
import { Arrow } from "./Icons";
import { Name } from "./Name";
import { Portrait } from "./Portrait";

export function Opening() {
  return (
    <section className="opening" id="hero" aria-label={site.name}>
      <div className="opening-copy">
        <h1><Name /></h1>
        <p className="role">{site.role}</p>
      </div>
      <Portrait />
      <a className="scroll-cue" href="#work">Scroll <Arrow down /></a>
    </section>
  );
}
