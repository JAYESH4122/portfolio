import Link from "next/link";
import { Arrow } from "./Icons";
import { Posters } from "./Posters";

export function Work() {
  return (
    <section className="work" id="work" aria-labelledby="work-title">
      <div className="work-head">
        <h2 id="work-title">Selected projects</h2>
        <Link href="/work" className="text-link">View all work <Arrow /></Link>
      </div>
      <Posters />
    </section>
  );
}
