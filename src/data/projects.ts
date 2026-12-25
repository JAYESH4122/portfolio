import type { StaticImageData } from "next/image";
import type { ArtName } from "@/components/ProjectArt";
import alphaConsultancy from "../../public/images/projects/alpha-consultancy.webp";
import myLearningBrain from "../../public/images/projects/my-learning-brain.webp";

export type Project = {
  /** Web address: /work/<slug> */
  slug: string;
  title: string;
  summary: string;
  /** The drawing on its card, from ProjectArt.tsx. */
  art: ArtName;
  /** One or two short paragraphs for the project page. */
  about?: string[];
  tech: string[];
  /** What you did. The page leaves this out while it is missing. */
  role?: string;
  links?: { label: string; href: string }[];
  /** Without one, the page shows the drawing. */
  screenshot?: { image: StaticImageData; alt: string };
};

/** The colour of a project's panel, and of the picture on its page. */
const TONES = ["paper", "ink", "red"] as const;
export const toneOf = (project: Project) => TONES[projects.indexOf(project) % TONES.length];

/** The only place projects are defined. Add an entry and the grid, its page and the story adapt. */
export const projects: Project[] = [
  {
    slug: "wearvine",
    title: "WearVine",
    summary: "Online clothing store.",
    art: "shirt",
    about: [
      "A live clothing store with cart, wishlist, accounts, Razorpay payments and order tracking. Products, sizes, colours and pages are managed in Payload CMS.",
      "Built together with a collaborator.",
    ],
    tech: ["Next.js", "TypeScript", "Payload CMS", "PostgreSQL"],
    links: [
      { label: "Visit the store", href: "https://www.wearvine.com" },
      { label: "Code on GitHub", href: "https://github.com/JAYESH4122/Wear-Wine-Ecommerce" },
    ],
  },
  {
    slug: "job-radar",
    title: "Job Radar",
    summary: "Finds and scores freelance jobs with AI.",
    art: "radar",
    about: [
      "A bot that runs every day on GitHub Actions. It collects public freelance listings, scores each one with Gemini and sends the best matches to Telegram with a draft proposal.",
      "It never bids on its own. A person reads, edits and sends every proposal.",
    ],
    tech: ["Python", "Gemini", "Telegram", "GitHub Actions"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/job-radar" }],
  },
  {
    slug: "my-learning-brain",
    title: "My Learning Brain",
    summary: "AI memory assistant for your notes.",
    art: "notes",
    about: ["Save short notes from work and study, then ask about them later. It finds the right notes with vector search, answers from them with Gemini and shows which topics need another look."],
    tech: ["Next.js", "Gemini", "Supabase", "Vector search"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/my-learning-brain" }],
    screenshot: { image: myLearningBrain, alt: "Start screen with a list of saved notes on the left and three actions: save a note, check a gap, teach from my brain" },
  },
  {
    slug: "alpha-consultancy",
    title: "Alpha Consultancy",
    summary: "Privacy-first anonymous hiring app.",
    art: "passes",
    about: [
      "A recruitment app for employees, employers and an admin team. Both sides stay anonymous until screening, consent and an approved interview are in place.",
      "This is a working demo, not a live service.",
    ],
    tech: ["Next.js", "TypeScript", "Supabase"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/alpha-consultancy" }],
    screenshot: { image: alphaConsultancy, alt: "Home page with the headline: Recruitment with a trusted human in the middle" },
  },
];
