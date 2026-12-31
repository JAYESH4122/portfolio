import { navLinks, site } from "@/config/site";
import { HeroScene } from "./HeroScene";
import { Portrait } from "./Portrait";

/**
 * The page opens as the plainest portfolio there is: a menu, a greeting, two buttons and a photo
 * in a box. Nothing gives away what the snap does to it. The stage underneath is never seen as
 * HTML: it is the layout the scene is measured from, and what the snap reveals.
 */
export function Hero() {
  return (
    <div className="hero-track">
      <section className="hero" id="hero" aria-labelledby="hero-title">
        <div className="stage" aria-hidden="true">
          <div className="hero-field" />
          <div className="portrait-stage" />
          <div className="hero-copy">
            <p className="title"><span className="name">Jayesh<span className="name-dot">.</span>PJ</span></p>
            <p className="role">{site.role}</p>
          </div>
        </div>
        <div className="plain">
          <nav className="plain-nav" aria-label="Sections">
            <span className="plain-logo">{site.name}</span>
            <ul>
              {navLinks.map(({ label, href }) => (
                <li key={href}><a href={href.slice(1)}>{label}</a></li>
              ))}
            </ul>
          </nav>
          <div className="plain-copy">
            <p className="plain-hello">Hello, I&rsquo;m</p>
            <h1 id="hero-title">{site.name}</h1>
            <p className="plain-role">{site.role}</p>
            <p className="plain-about">{site.about}</p>
            <p className="plain-actions">
              <a className="plain-button" href="#work">View my work</a>
              <a className="plain-button quiet" href="#contact">Contact me</a>
            </p>
          </div>
          <div className="plain-photo" />
        </div>
        <Portrait />
        <HeroScene />
        {/* The lower edge of the photo's box: it lies over the scene, so he ends there like any cropped picture. */}
        <div className="plain-mat" aria-hidden="true" />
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
