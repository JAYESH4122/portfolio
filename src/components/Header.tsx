import Link from "next/link";
import { site } from "@/config/site";

/** Only my name, on the project pages. The home page has none: the name is already there, large. */
export function Header() {
  return (
    <header className="header">
      <Link href="/" className="logo">{site.name}</Link>
    </header>
  );
}
