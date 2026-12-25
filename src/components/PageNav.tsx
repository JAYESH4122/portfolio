import Link from "next/link";
import { Arrow } from "./Icons";

/** On every page beside the portfolio: the way back to it, and the way to all projects. */
export function PageNav({ back, all = true }: { back: string; all?: boolean }) {
  return (
    <nav className="page-nav" aria-label="Projects">
      <Link href={back} className="text-link back"><Arrow /> Portfolio</Link>
      {all && <Link href="/work" className="page-all">All projects</Link>}
    </nav>
  );
}
