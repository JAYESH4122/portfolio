export type StoryMode = "shot" | "clean";

/**
 * "shot"  – the story as designed: aim, shot, bullet.
 * "clean" – no weapon anywhere: a flying red dot replaces it.
 */
export const STORY_MODE: StoryMode = "shot";

export type HeroIntro = "current" | "turn" | "snap";

/**
 * How the hero opens, from the first scroll to the shot. After the shot both are the same.
 * "current" – the approved version (hero-v1-approved): the photo leaves, the pistol comes in.
 * "turn"    – a grey stand-in turns, aims and fires. Lives in src/intro.
 * "snap"    – Jayesh turns and snaps his fingers; the pistol only appears once he has left. Lives in src/intro.
 */
export const HERO_INTRO: HeroIntro = "snap";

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
