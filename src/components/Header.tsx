import Link from "next/link";
import { navLinks, site } from "@/config/site";
import { Menu } from "./Menu";

export function Header() {
  return (
    <header className="header">
      <Link href="/" className="logo">{site.name}</Link>
      <nav className="nav" aria-label="Main">
        {navLinks.map((link) => (
          <Link key={link.href} href={link.href}>{link.label}</Link>
        ))}
      </nav>
      <Menu />
    </header>
  );
}
