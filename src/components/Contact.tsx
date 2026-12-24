import { site } from "@/config/site";
import { ContactForm } from "./ContactForm";

export function Contact() {
  return (
    <section className="stop stop-last" id="contact" aria-labelledby="contact-title">
      <div className="stop-view contact" data-scene="contact">
        <p className="label">04 — / Get in touch</p>
        <h2 id="contact-title" className="stop-title solid">
          <span>Let’s build </span>
          <span>something </span>
          <span>meaningful<span className="full-stop">.</span></span>
        </h2>
        <ContactForm />
        <address className="contact-lines">
          <a className="contact-email" href={`mailto:${site.email}`}>{site.email}</a>
          <a href={site.github}>{site.github.replace("https://", "")}</a>
          {site.linkedin && <a href={site.linkedin}>LinkedIn</a>}
          <span>Based in {site.location}</span>
          <span>{site.availability}</span>
        </address>
      </div>
    </section>
  );
}
