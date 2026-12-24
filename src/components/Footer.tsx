import Link from "next/link";
import { navLinks, site } from "@/config/site";
import { Arrow } from "./Icons";

export function Footer() {
  return (
    <footer className="footer">
      <p className="footer-name">{site.name}</p>
      <nav aria-label="Footer">
        {navLinks.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
      </nav>
      <a className="text-link to-top" href="#top">Back to top <Arrow down /></a>
      <p className="footer-note">© 2026 {site.name}. All rights reserved.</p>
    </footer>
  );
}
