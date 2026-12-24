import { About, Expertise } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";
import { World } from "@/components/World";

export default function Home() {
  return (
    <main id="main" className="home">
      <World />
      <Hero />
      <About />
      <Expertise />
      <Work />
      <Contact />
    </main>
  );
}
