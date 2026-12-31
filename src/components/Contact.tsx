import { site } from "@/config/site";
import { CARD_W, WAVE } from "@/three/card-wave";

/** What the card sheds as it turns over, the nearest first. globals.css says where each one hangs. */
const TRAIL = [1, 2, 3, 4];

/** The last part of an address: what somebody is called there. */
const handle = (url: string) => url.split("/").pop();

/**
 * The end of the story: the card comes down once more, with its pattern up, and turns over. Its
 * other side is a calling card, the full stop of the headline. page-path.ts says how far it is,
 * in `data-card`: "away", then "back"; without it, it lies there turned over.
 */
export function Contact() {
  const [user, host] = site.email.split("@");
  const links = [
    { label: "GitHub", href: site.github },
    { label: "LinkedIn", href: site.linkedin },
  ];
  const half = CARD_W / 2;
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <h2 id="contact-title">
        <span>Let’s build </span>
        <span>something </span>
        <span>meaningful</span>
      </h2>
      <div className="landing">
        {TRAIL.map((step) => <span key={step} className="landing-trail" aria-hidden="true" />)}
        <span className="calling-shadow" aria-hidden="true" />
        <div className="calling">
          <address className="calling-card">
            <p className="calling-facts">
              <span>Based in {site.location}</span> <span>{site.availability}</span>
            </p>
            <a className="calling-email" href={`mailto:${site.email}`}>{user}@<wbr />{host}</a>
            <ul>
              {links.map(({ label, href }) => href && (
                <li key={label}>
                  <a href={href}>
                    <span>{label}</span> <span className="calling-handle">{handle(href)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </address>
          {/* The flying card's red side, as it is when it has landed. */}
          <svg className="calling-back" viewBox={`${-half} ${-half} ${CARD_W} ${CARD_W}`} aria-hidden="true">
            <rect x={27 - half} y={27 - half} width={CARD_W - 54} height={CARD_W - 54} strokeWidth="9" />
            <svg x={46 - half} y={46 - half} width={CARD_W - 92} height={CARD_W - 92} viewBox={`${46 - half} ${46 - half} ${CARD_W - 92} ${CARD_W - 92}`}>
              {WAVE.map(({ size, turn, line }, i) => (
                <rect key={turn} x={-size / 2} y={-size / 2} width={size} height={size} transform={`rotate(${turn})`} strokeWidth={line} fill={i ? "none" : "currentColor"} />
              ))}
            </svg>
          </svg>
        </div>
      </div>
    </section>
  );
}
