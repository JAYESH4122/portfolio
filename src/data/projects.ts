import type { StaticImageData } from "next/image";
import type { ArtName } from "@/components/ProjectArt";
import alphaConsultancy from "../../public/images/projects/alpha-consultancy.webp";
import myLearningBrain from "../../public/images/projects/my-learning-brain.webp";
import wearvine from "../../public/images/projects/wearvine.webp";

/** A place in the preview the camera goes to on the project page, in pixels of the screenshot, and what to say about it. */
export type Focus = { at: [x: number, y: number, width: number, height: number]; text: string };

export type Project = {
  /** Web address: /work/<slug> */
  slug: string;
  title: string;
  summary: string;
  /** Colour of its folder, and of the top of its page. */
  tone: "ink" | "red" | "sand" | "white";
  /** One or two short paragraphs for the project page. */
  about?: string[];
  tech: string[];
  /** What you did. The page leaves this out while it is missing. */
  role?: string;
  links?: { label: string; href: string }[];
  /** May be longer than its frame. */
  screenshot?: { image: StaticImageData; alt: string };
  /** For projects without a screen: a drawing from ProjectArt.tsx. */
  art?: ArtName;
  /** For a drawing: pixels of a canvas of 1600 by 1000, in which it stands in the middle, 800 high. */
  focus?: Focus[];
};

/** The only place projects are defined. Add an entry and the grid, its page and the story adapt. */
export const projects: Project[] = [
  {
    slug: "wearvine",
    title: "WearVine",
    summary: "Online clothing store.",
    tone: "ink",
    about: [
      "A live clothing store with cart, wishlist, accounts, Razorpay payments and order tracking. Products, sizes, colours and pages are managed in Payload CMS.",
      "Built together with a collaborator.",
    ],
    tech: ["Next.js", "TypeScript", "Payload CMS", "PostgreSQL"],
    links: [
      { label: "Visit the store", href: "https://www.wearvine.com" },
      { label: "Code on GitHub", href: "https://github.com/JAYESH4122/Wear-Wine-Ecommerce" },
    ],
    screenshot: { image: wearvine, alt: "Home page of the store: two people on a bench in white Wearvine shirts, below them the product list" },
    focus: [
      { at: [1322, 26, 206, 52], text: "Search, wishlist, account and cart. Payments run through Razorpay." },
      { at: [64, 1318, 724, 590], text: "Products, sizes and prices are managed in Payload CMS." },
      { at: [212, 2090, 1176, 780], text: "So are the pages around them." },
    ],
  },
  {
    slug: "job-radar",
    title: "Job Radar",
    summary: "Finds and scores freelance jobs with AI.",
    tone: "red",
    art: "radar",
    about: [
      "A bot that runs every day on GitHub Actions. It collects public freelance listings, scores each one with Gemini and sends the best matches to Telegram with a draft proposal.",
      "It never bids on its own. A person reads, edits and sends every proposal.",
    ],
    tech: ["Python", "Gemini", "Telegram", "GitHub Actions"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/job-radar" }],
    focus: [
      { at: [585, 361, 415, 385], text: "Every day it collects public freelance listings." },
      { at: [800, 127, 381, 373], text: "Gemini scores each one." },
      { at: [985, 269, 100, 100], text: "The best matches go to Telegram, with a draft proposal." },
    ],
  },
  {
    slug: "my-learning-brain",
    title: "My Learning Brain",
    summary: "AI memory assistant for your notes.",
    tone: "sand",
    about: ["Save short notes from work and study, then ask about them later. It finds the right notes with vector search, answers from them with Gemini and shows which topics need another look."],
    tech: ["Next.js", "Gemini", "Supabase", "Vector search"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/my-learning-brain" }],
    screenshot: { image: myLearningBrain, alt: "Start screen with a list of saved notes on the left and three actions: save a note, check a gap, teach from my brain" },
    focus: [
      { at: [17, 366, 328, 241], text: "Notes sort themselves into topics." },
      { at: [710, 657, 863, 156], text: "Save a note, check a gap, or let it teach you from what you wrote." },
      { at: [629, 1066, 1024, 84], text: "Ask in plain words. It answers from your own notes." },
    ],
  },
  {
    slug: "alpha-consultancy",
    title: "Alpha Consultancy",
    summary: "Privacy-first anonymous hiring app.",
    tone: "white",
    about: [
      "A recruitment app for employees, employers and an admin team. Both sides stay anonymous until screening, consent and an approved interview are in place.",
      "This is a working demo, not a live service.",
    ],
    tech: ["Next.js", "TypeScript", "Supabase"],
    links: [{ label: "Code on GitHub", href: "https://github.com/JAYESH4122/alpha-consultancy" }],
    screenshot: { image: alphaConsultancy, alt: "Home page with the headline: Recruitment with a trusted human in the middle" },
    focus: [
      { at: [982, 370, 739, 107], text: "Employers stay anonymous while a request is reviewed." },
      { at: [982, 571, 739, 107], text: "Profiles are shared only with consent." },
      { at: [982, 697, 739, 92], text: "Details open up once both sides agree to an interview." },
    ],
  },
];
