import Link from "next/link";
import { navLinks } from "@/config/site";
import { Arrow } from "./Icons";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="footer">
      <p className="footer-name"><Logo /></p>
      <nav aria-label="Footer">
        {navLinks.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
      </nav>
      <a className="text-link to-top" href="#top">Back to top <Arrow down /></a>
      <p className="footer-note">© 2026 <Logo />. All rights reserved.</p>
    </footer>
  );
}
