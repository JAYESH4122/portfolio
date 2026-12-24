import { site } from "@/config/site";
import { Arrow } from "./Icons";
import { Portrait } from "./Portrait";
import { Stamp } from "./Stamp";

export function Hero() {
  return (
    <section className="stop" id="hero" aria-labelledby="hero-title">
      <div className="stop-pair">
      <div className="stop-view hero" data-scene="hero">
        <div className="hero-copy">
          <p className="label">01 / Hero — Standby</p>
          <div className="hero-title">
            <h1 id="hero-title">
              <span>Jayesh<span className="name-dot">.</span>PJ </span>
              <span>Portfolio</span>
            </h1>
            <Stamp className="hero-stamp" lines={["Full-stack", "developer"]} note={site.availability} />
          </div>
          <p className="tagline"><span aria-hidden="true">+ </span>{site.tagline}</p>
          <p className="role">{site.role} • {site.location}</p>
        </div>
        <Portrait />
        <a className="scroll-cue" href="#about">
          <span>Scroll <Arrow down /></span>
        </a>
      </div>
      {/* The pistol only ever appears once the portrait has left. It says nothing that needs reading. */}
      <div className="stop-gap" aria-hidden="true" />
      </div>
      <div className="stop-view" data-scene="gun" aria-hidden="true" />
    </section>
  );
}
