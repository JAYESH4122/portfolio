import type { CSSProperties } from "react";
import { site, STORY_MODE } from "@/config/site";
import { EXTRA } from "@/story/pace";
import { HeroScene } from "./HeroScene";
import { Arrow, Crosshair } from "./Icons";
import { Portrait } from "./Portrait";
import { Stamp } from "./Stamp";

/** The share of the story in which the hero is pinned (globals.css), and the hold before the shot. */
const PIN = 0.8;
const AIM = 0.35;
const round = (value: number) => Math.round(value * 1000) / 1000;

export function Hero() {
  const aiming = STORY_MODE === "shot";
  return (
    <div className="hero-track" style={{ "--pin": round(PIN + EXTRA), "--aim": round(AIM + EXTRA) } as CSSProperties}>
      <section className="hero" id="hero" aria-labelledby="hero-title">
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
        <HeroScene />
        <a className="scroll-cue" href="#aim">
          {aiming && <Crosshair />}
          <span>{aiming ? "Scroll to aim" : "Scroll down"} <Arrow down /></span>
        </a>
        <div className="hero-border" aria-hidden="true" />
      </section>
      <div id="aim" />
      <noscript>
        <style>{".hero-track { height: auto; }"}</style>
      </noscript>
    </div>
  );
}
