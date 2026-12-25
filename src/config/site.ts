export type StoryMode = "shot" | "clean";

/**
 * "shot"  – the story as designed: aim, shot, bullet.
 * "clean" – no weapon anywhere: a flying red dot replaces it.
 */
export const STORY_MODE: StoryMode = "shot";

export const site = {
  name: "Jayesh PJ",
  role: "Software engineer",
  location: "India (IST)",
  availability: "Open to work",
  manifesto: ["Good code", "is direction."],
  about:
    "I’m a software engineer who builds full-stack web products with TypeScript, React and Next.js, and I’m growing into AI engineering.",
  email: "jayeshpj412@gmail.com",
  github: "https://github.com/JAYESH4122",
  /** Full profile URL. While this is null, no LinkedIn link is shown. */
  linkedin: null as string | null,
};

export const skills = {
  frontend: ["Next.js", "React", "TypeScript", "GSAP", "Three.js", "Framer Motion"],
  backend: ["Node.js", "Python", "PostgreSQL", "Payload CMS", "Prisma", "Docker", "AWS S3", "Vercel"],
};

export const navLinks = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/#about" },
  { label: "Contact", href: "/#contact" },
];
