import { site } from "@/config/site";
import { ContactForm } from "./ContactForm";

export function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <div className="contact-copy">
        <p className="label">04 — / Get in touch</p>
        <h2 id="contact-title">
          <span>Let’s build </span>
          <span>something </span>
          <span>meaningful<span className="full-stop">.</span></span>
        </h2>
      </div>
      <ContactForm />
      <address className="contact-card">
        <p className="label">
          Based in {site.location}
          <br />
          {site.availability}
        </p>
        <a className="contact-email" href={`mailto:${site.email}`}>{site.email}</a>
        <p>
          <span className="label">GitHub</span>
          <a href={site.github}>{site.github.replace("https://", "")}</a>
        </p>
        {site.linkedin && (
          <p>
            <span className="label">LinkedIn</span>
            <a href={site.linkedin}>{site.linkedin.replace("https://www.", "")}</a>
          </p>
        )}
      </address>
    </section>
  );
}
