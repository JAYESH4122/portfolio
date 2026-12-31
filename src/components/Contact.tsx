import type { CSSProperties } from "react";
import { SiGithub, SiGmail } from "react-icons/si";
import { site } from "@/config/site";
import { CARD_W, WAVE } from "@/three/card-wave";
import { LinkedIn } from "./Icons";

/** The squares around the card, the largest first: each one lies on the one before. */
const SQUARES = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * The end of the story: the card comes down once more, with its pattern up, and turns over. Its
 * other side is a calling card, the full stop of the headline: when it lands the squares of its
 * pattern fill the section, three flaps fall open and the address is typed. page-path.ts says how
 * far it is, in `data-card`: "away", then "back"; without it, it lies there turned over.
 */
export function Contact() {
  const mail = `mailto:${site.email}`;
  const links = [
    { label: "Email", href: mail, Logo: SiGmail },
    { label: "GitHub", href: site.github, Logo: SiGithub },
    { label: "LinkedIn", href: site.linkedin, Logo: LinkedIn },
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
        {SQUARES.map((i) => <span key={i} className="landing-square" aria-hidden="true" style={{ "--i": i } as CSSProperties} />)}
        <span className="calling-shadow" aria-hidden="true" />
        <div className="calling">
          <address className="calling-card">
            <p className="calling-facts">
              <span>{site.availability}</span> <span>{site.location}</span>
            </p>
            <a className="calling-email" href={mail} style={{ "--letters": site.email.length } as CSSProperties}>
              <span>{site.email}</span>
            </a>
            <ul>
              {links.map(({ label, href, Logo }) => href && (
                <li key={label}>
                  <a href={href} aria-label={label}><Logo aria-hidden="true" /></a>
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
