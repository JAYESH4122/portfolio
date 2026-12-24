import Link from "next/link";
import { navLinks } from "@/config/site";
import { Logo } from "./Logo";
import { Menu } from "./Menu";

export function Header() {
  return (
    <header className="header">
      <Link href="/" className="logo"><Logo /></Link>
      <nav className="nav" aria-label="Main">
        {navLinks.map((link) => (
          <Link key={link.href} href={link.href}>{link.label}</Link>
        ))}
      </nav>
      <Menu />
    </header>
  );
}
