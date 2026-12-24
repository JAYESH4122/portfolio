import { site } from "@/config/site";
import { ContactForm } from "./ContactForm";

export function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <h2 id="contact-title">Let’s build something meaningful.</h2>
      <ContactForm />
      <address className="contact-ways">
        <a href={`mailto:${site.email}`}>{site.email}</a>
        <a href={site.github}>{site.github.replace("https://", "")}</a>
        {site.linkedin && <a href={site.linkedin}>LinkedIn</a>}
      </address>
    </section>
  );
}
