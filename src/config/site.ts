export type StoryMode = "shot" | "clean";

/**
 * "shot"  – the story as designed: aim, shot, bullet.
 * "clean" – no weapon anywhere: a flying red dot replaces it.
 */
export const STORY_MODE: StoryMode = "shot";

export const site = {
  name: "Jayesh PJ",
  role: "Full-stack developer",
  location: "India (IST)",
  availability: "Open to work",
  tagline: "Never standing still for long.",
  manifesto: ["Good code isn’t", "decoration.", "It’s direction."],
  about:
    "I’m a software engineer who connects high-end design with solid full-stack engineering.",
  email: "jayeshpj412@gmail.com",
  github: "https://github.com/JAYESH4122",
  /** Full profile URL. While this is null, no LinkedIn link is shown. */
  linkedin: null as string | null,
};

export const skills = {
  frontend: ["Next.js", "React", "TypeScript", "GSAP", "Three.js", "Framer Motion"],
  backend: ["Node.js", "Express", "Java", "PostgreSQL", "MongoDB", "Docker", "Prisma", "Vercel"],
};

export const navLinks = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/#about" },
  { label: "Expertise", href: "/#expertise" },
  { label: "Contact", href: "/#contact" },
];
