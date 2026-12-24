import { site, STORY_MODE } from "@/config/site";
import { HeroScene } from "./HeroScene";
import { Arrow, Crosshair } from "./Icons";
import { Portrait } from "./Portrait";
import { Stamp } from "./Stamp";

export function Hero() {
  const aiming = STORY_MODE === "shot";
  return (
    <div className="hero-track">
      <section className="hero" id="hero" aria-labelledby="hero-title">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-copy">
          <p className="label">01 / Hero — <span data-phase>Standby</span></p>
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
        <HeroScene />
        <a className="scroll-cue" href="#aim">
          {aiming && <Crosshair />}
          <span>{aiming ? "Scroll to aim" : "Scroll down"} <Arrow down /></span>
        </a>
        <div className="hero-panel" aria-hidden="true" />
        <div className="hero-border" aria-hidden="true" />
      </section>
      <div id="aim" />
      <noscript>
        <style>{".hero-track { height: auto; }"}</style>
      </noscript>
    </div>
  );
}
