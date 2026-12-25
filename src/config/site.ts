export type StoryMode = "shot" | "clean";

/**
 * "shot"  – the story as designed: aim, shot, bullet.
 * "clean" – no weapon anywhere: a flying red dot replaces it.
 */
export const STORY_MODE: StoryMode = "shot";

export const site = {
  name: "Jayesh PJ",
  role: "Software engineer, full-stack and AI",
  location: "India (IST)",
  availability: "Open to work",
  manifesto: ["Good code", "is direction."],
  about:
    "I build full-stack web products and AI tools. Open to work, based in India.",
  email: "jayeshpj412@gmail.com",
  github: "https://github.com/JAYESH4122",
  /** Full profile URL. While this is null, no LinkedIn link is shown. */
  linkedin: "https://www.linkedin.com/in/jayeshpj412" as string | null,
};

export const navLinks = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/#about" },
  { label: "Contact", href: "/#contact" },
];
