import { site } from "@/config/site";
import { HeroScene } from "./HeroScene";
import { Portrait } from "./Portrait";

/** My name, what I do, and me. The red field is the full stop, enlarged: the story draws it back together. */
export function Hero() {
  return (
    <div className="hero-track">
      <section className="hero" id="hero" aria-labelledby="hero-title">
        <div className="hero-field" aria-hidden="true" />
        <Portrait />
        <div className="hero-copy">
          <h1 id="hero-title"><span className="name">Jayesh<span className="name-dot">.</span>PJ</span></h1>
          <p className="role">{site.role}</p>
        </div>
        <HeroScene />
        <div className="load" aria-hidden="true">
          <span className="load-line" />
          <span className="load-text label">Loading <span className="load-number">0</span>%</span>
        </div>
        <a className="scroll-cue" href="#about" aria-label="Scroll down">
          <span className="scroll-line" aria-hidden="true" />
          <span className="label" aria-hidden="true">Scroll</span>
        </a>
      </section>
      <noscript>
        <style>{".hero-track { height: auto; }"}</style>
      </noscript>
    </div>
  );
}
