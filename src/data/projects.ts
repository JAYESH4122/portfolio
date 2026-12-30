import type { StaticImageData } from "next/image";
import myLearningBrain from "../../public/images/projects/my-learning-brain.webp";
import wearvine from "../../public/images/projects/wearvine.webp";

/** A place in the preview the camera goes to on the project page, in pixels of the screenshot, and what to say about it. */
export type Focus = { at: [x: number, y: number, width: number, height: number]; text: string };

export type Project = {
  /** Web address: /work/<slug> */
  slug: string;
  title: string;
  summary: string;
  /** Colour of its card, and of the top of its page. */
  tone: "ink" | "red" | "sand" | "white";
  /** One or two short paragraphs for the project page. */
  about?: string[];
  tech: string[];
  /** What you did. The page leaves this out while it is missing. */
  role?: string;
  links?: { label: string; href: string }[];
  /** May be longer than its frame. */
  screenshot: { image: StaticImageData; alt: string };
  focus?: Focus[];
};

/** The only place projects are defined. An entry gets its page and its line in All projects; what is on its card is in components/CardFaces.tsx. */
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
];
