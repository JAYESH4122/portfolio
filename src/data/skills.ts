import type { ComponentType, SVGProps } from "react";
import { FaAws, FaJava } from "react-icons/fa";
import {
  SiDocker, SiExpress, SiFramer, SiGit, SiGithub, SiGo, SiGooglegemini, SiGreensock, SiJavascript, SiMongodb, SiMui, SiNextdotjs, SiNodedotjs,
  SiPayloadcms, SiPostgresql, SiPrisma, SiPython, SiReact, SiRemix, SiSupabase, SiTailwindcss, SiTelegram, SiThreedotjs, SiTypescript, SiVercel, SiVite, SiVitest,
} from "react-icons/si";

export type Skill = { name: string; Logo: ComponentType<SVGProps<SVGSVGElement>> };
export type SkillGroup = { title: string; skills: Skill[] };

/**
 * The only place skills are defined. Two groups, because the bullet draws one line beside each.
 * Only things with a real logo, drawn as filled shapes: three/logos.ts turns them into solids.
 */
export const skillGroups: [SkillGroup, SkillGroup] = [
  {
    title: "Frontend",
    skills: [
      { name: "Next.js", Logo: SiNextdotjs },
      { name: "React", Logo: SiReact },
      { name: "TypeScript", Logo: SiTypescript },
      { name: "JavaScript", Logo: SiJavascript },
      { name: "Tailwind", Logo: SiTailwindcss },
      { name: "Remix", Logo: SiRemix },
      { name: "Vite", Logo: SiVite },
      { name: "MUI", Logo: SiMui },
      { name: "GSAP", Logo: SiGreensock },
      { name: "Three.js", Logo: SiThreedotjs },
      { name: "Framer Motion", Logo: SiFramer },
      { name: "Vitest", Logo: SiVitest },
    ],
  },
  {
    title: "Backend & AI",
    skills: [
      { name: "Node.js", Logo: SiNodedotjs },
      { name: "Python", Logo: SiPython },
      { name: "Express", Logo: SiExpress },
      { name: "Payload", Logo: SiPayloadcms },
      { name: "Go", Logo: SiGo },
      { name: "Java", Logo: FaJava },
      { name: "Gemini", Logo: SiGooglegemini },
      { name: "Supabase", Logo: SiSupabase },
      { name: "PostgreSQL", Logo: SiPostgresql },
      { name: "MongoDB", Logo: SiMongodb },
      { name: "Prisma", Logo: SiPrisma },
      { name: "Docker", Logo: SiDocker },
      { name: "AWS", Logo: FaAws },
      { name: "Vercel", Logo: SiVercel },
      { name: "Git", Logo: SiGit },
      { name: "GitHub", Logo: SiGithub },
    ],
  },
];

/** The logo of something a project was built with, by its name there: "Payload CMS" finds "Payload". */
export function logoOf(name: string) {
  if (name === "Telegram") return SiTelegram;
  // The longest name counts: "GitHub Actions" is GitHub, not Git.
  const found = skillGroups.flatMap(({ skills }) => skills).filter((skill) => name.startsWith(skill.name));
  return found.sort((a, b) => b.name.length - a.name.length)[0]?.Logo;
}
