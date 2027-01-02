import type { Look } from "@/three/dolls-view";

export type Entry = {
  years: string;
  title: string;
  text: string;
  /** The doll that stands for it. The word is on its coat. */
  look: Look;
};

const [INK, PAPER, RED, SAND, WHITE] = ["#1a1817", "#ece7dd", "#c4221e", "#d3b27c", "#f6f3ec"];

/** One job, which has grown with every project. The latest first: each one came out of the next. Clients are never named. */
export const jobs: Entry[] = [
  {
    years: "Apr 2026 – now", title: "Whole systems", text: "An AI content pipeline, the templates it fills, the build, the servers and the releases.",
    look: { word: "SYSTEMS", coat: RED, ink: PAPER, trim: PAPER, hat: INK },
  },
  {
    years: "Dec 2025 – Jul 2026", title: "Product areas", text: "Variants, prices, languages and user roles for an online shop, with tests.",
    look: { word: "PRODUCTS", coat: INK, ink: PAPER, trim: RED, hat: RED },
  },
  {
    years: "Aug 2025 – Jun 2026", title: "Full features", text: "A move to a headless CMS, an admin dashboard and Shopify customer accounts.",
    look: { word: "FEATURES", coat: SAND, ink: INK, trim: INK, hat: INK },
  },
  {
    years: "Jun – Aug 2025", title: "Page sections", text: "Responsive sections and cleaner components for a company website.",
    look: { word: "SECTIONS", coat: WHITE, ink: RED, trim: RED, hat: RED },
  },
];

export const education: Entry = {
  years: "2022 – 2025", title: "BSc Computer Science", text: "Mary Matha Arts & Science College",
  look: { word: "BSC", coat: INK, ink: PAPER, trim: RED, hat: INK, graduate: true },
};
