import Link from "next/link";
import { services } from "@/data/services";
import { Arrow } from "./Icons";
import { Name } from "./Projects";

/** The heading begins a sentence and every service ends it. The card draws the line and presses in the full stops as it passes. */
export function Services() {
  return (
    <section className="services" id="services" aria-labelledby="services-title">
      <div className="services-page">
        <h2 id="services-title">I can help with</h2>
        <ul>
          {services.map(({ name, text, proof }) => (
            <li key={name}>
              <h3><Name>{name}</Name></h3>
              <p>{text}</p>
              {proof && <Link href={proof.href} className="text-link">{proof.label} <Arrow /></Link>}
            </li>
          ))}
        </ul>
        <span className="trail" aria-hidden="true" />
      </div>
    </section>
  );
}
