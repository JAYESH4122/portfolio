import { site } from "@/config/site";
import { CopyEmail } from "./CopyEmail";

/** Every line is set as wide as the page: wide screens have two of them, phones three. */
function Headline({ id }: { id?: string }) {
  const lines = (
    <>
      <span className="line-build"><span>Let’s build </span><span>something </span></span>
      <span className="line-meaningful">meaningful<span className="full-stop">.</span></span>
    </>
  );
  // The copy on the paper is only there to be looked at.
  return id ? <h2 className="contact-title" id={id}>{lines}</h2> : <div className="contact-title">{lines}</div>;
}

/**
 * The end of the story, and its beginning backwards. In the hero one red field draws itself
 * together into the full stop; here the card lands as the full stop, and it opens into the field.
 * Two sheets lie on each other: the paper the card lands on, and the red one that opens over it.
 * Without the story the red one is simply there.
 */
export function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <div className="contact-sheet contact-paper" aria-hidden="true"><Headline /></div>
      <div className="contact-sheet contact-red">
        <Headline id="contact-title" />
        <address className="contact-details">
          <div className="contact-write">
            <a className="contact-email" href={`mailto:${site.email}`}>{site.email}</a>
            <CopyEmail email={site.email} />
          </div>
          <p>
            <span>Based in {site.location}</span>
            <span>{site.availability}</span>
          </p>
          <p>
            <a href={site.github}>{site.github.replace("https://", "")}</a>
            {site.linkedin && <a href={site.linkedin}>{site.linkedin.replace("https://www.", "")}</a>}
          </p>
        </address>
      </div>
    </section>
  );
}
