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
        <a className="scroll-cue" href="#about" aria-label="Scroll down">
          <svg viewBox="0 0 18 26" aria-hidden="true"><path d="M9 1v23M1 16l8 8 8-8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </a>
      </section>
      <noscript>
        <style>{".hero-track { height: auto; }"}</style>
      </noscript>
    </div>
  );
}
