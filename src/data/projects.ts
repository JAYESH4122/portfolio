export type Project = {
  slug: string;
  title: string;
  summary: string;
  tech: string[];
};

/** The only place projects are defined. Add an entry and the grid adapts. */
export const projects: Project[] = [
  {
    slug: "wear-wine",
    title: "Wear Wine",
    summary: "Online clothing store.",
    tech: ["Next.js", "Payload CMS", "TypeScript", "GSAP"],
  },
  {
    slug: "job-radar",
    title: "Job Radar",
    summary: "Finds and scores freelance jobs with AI.",
    tech: ["Python", "Gemini", "Telegram", "GitHub Actions"],
  },
  {
    slug: "my-learning-brain",
    title: "My Learning Brain",
    summary: "Personal memory assistant.",
    tech: ["Next.js", "Gemini", "Supabase"],
  },
  {
    slug: "alpha-consultancy",
    title: "Alpha Consultancy",
    summary: "Privacy-first anonymous hiring app.",
    tech: ["Next.js", "TypeScript"],
  },
];
