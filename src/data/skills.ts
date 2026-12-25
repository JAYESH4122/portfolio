import type { ComponentType, SVGProps } from "react";
import { FaJava } from "react-icons/fa";
import {
  SiDocker, SiExpress, SiFramer, SiGit, SiGo, SiGooglegemini, SiGreensock, SiJavascript, SiMongodb, SiMui, SiNextdotjs, SiNodedotjs, SiPayloadcms,
  SiPostgresql, SiPrisma, SiPython, SiReact, SiRemix, SiSupabase, SiTailwindcss, SiThreedotjs, SiTypescript, SiVite,
} from "react-icons/si";
import { TbChartDots3, TbCube, TbSparkles } from "react-icons/tb";
import { S3Logo } from "@/components/Icons";

export type Skill = { name: string; Logo: ComponentType<SVGProps<SVGSVGElement>> };
export type SkillGroup = { title: string; skills: Skill[] };

/**
 * The only place skills are defined. Two groups, because the bullet draws one line beside each.
 * What has no logo of its own (LLM APIs, vector search, React Three Fiber) gets a plain drawing.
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
      { name: "React Three Fiber", Logo: TbCube },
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
      { name: "LLM APIs", Logo: TbSparkles },
      { name: "Gemini", Logo: SiGooglegemini },
      { name: "PostgreSQL", Logo: SiPostgresql },
      { name: "MongoDB", Logo: SiMongodb },
      { name: "Supabase", Logo: SiSupabase },
      { name: "Vector search", Logo: TbChartDots3 },
      { name: "Prisma", Logo: SiPrisma },
      { name: "Docker", Logo: SiDocker },
      { name: "AWS S3", Logo: S3Logo },
      { name: "Git", Logo: SiGit },
    ],
  },
];
