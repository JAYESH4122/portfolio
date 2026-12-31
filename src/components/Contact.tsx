import { site } from "@/config/site";
import { CARD_H, CARD_W, WAVE } from "@/three/card-wave";

/** What the card leaves behind on its way down, the last one first. globals.css says where each one hangs. */
const TRAIL = [1, 2, 3, 4];

/**
 * The end of the story: the card comes down once more, grows, and lies there as a calling card,
 * the full stop of the headline. Until it has landed, page-path.ts keeps `data-away` on it.
 */
export function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <h2 id="contact-title">
        <span>Let’s build </span>
        <span>something </span>
        <span>meaningful</span>
      </h2>
      <div className="landing">
        {TRAIL.map((step) => <span key={step} className="landing-trail" aria-hidden="true" />)}
        <address className="calling-card">
          <p>
            Based in {site.location}
            <br />
            {site.availability}
          </p>
          <div>
            <a className="contact-email" href={`mailto:${site.email}`}>{site.email}</a>
            <a href={site.github}>{site.github.replace("https://", "")}</a>
            {site.linkedin && <a href={site.linkedin}>{site.linkedin.replace("https://www.", "")}</a>}
          </div>
          {/* What the flying card has on its red side, in the same place. It fades as the words come. */}
          <svg className="calling-back" viewBox={`${-CARD_W / 2} ${-CARD_H / 2} ${CARD_W} ${CARD_H}`} preserveAspectRatio="none" aria-hidden="true">
            <rect x={27 - CARD_W / 2} y={27 - CARD_H / 2} width={CARD_W - 54} height={CARD_H - 54} strokeWidth="9" />
            <svg x={46 - CARD_W / 2} y={46 - CARD_H / 2} width={CARD_W - 92} height={CARD_H - 92} viewBox={`${46 - CARD_W / 2} ${46 - CARD_H / 2} ${CARD_W - 92} ${CARD_H - 92}`}>
              {WAVE.map(({ size, turn, line }, i) => (
                <rect key={turn} x={-size / 2} y={-size / 2} width={size} height={size} transform={`rotate(${turn})`} strokeWidth={line} fill={i ? "none" : "currentColor"} />
              ))}
            </svg>
          </svg>
        </address>
      </div>
    </section>
  );
}
