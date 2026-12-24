import type { Metadata } from "next";
import Link from "next/link";
import { ShadowLab } from "@/components/ShadowLab";

export const metadata: Metadata = { title: "Shadow test", robots: { index: false } };

const kinds = [
  { name: "wear-wine", kind: "project", label: "Shirt" },
  { name: "name", kind: "name", label: "Name" },
] as const;

/** The proof that the shadows are real: the same pieces from the camera, from the lamp, and their shadow alone. */
export default async function ShadowTest({ searchParams }: PageProps<"/shadow-test">) {
  const { cut } = await searchParams;
  const shown = kinds.find(({ name }) => name === cut) ?? kinds[0];
  return (
    <main id="main" className="lab">
      <h1>Shadow test</h1>
      <p>The same pieces and the same lamp, three times. Move the lamp with the slider, or push it with the pointer.</p>
      <nav className="lab-kinds" aria-label="Silhouette">
        {kinds.map(({ name, label }) => (
          <Link key={name} href={`/shadow-test?cut=${name}`} aria-current={name === shown.name || undefined}>{label}</Link>
        ))}
      </nav>
      <ShadowLab key={shown.name} cut={shown.name} kind={shown.kind} />
    </main>
  );
}
