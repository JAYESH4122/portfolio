import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";

export default function Home() {
  return (
    <main id="main">
      <Hero />
      {/* On wide screens About stays in view while the bullet works on it. Work holds its projects by itself. */}
      <div className="hold">
        <div>
          <About />
          <Work />
        </div>
      </div>
      <Contact />
    </main>
  );
}
