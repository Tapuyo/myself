export interface Profile {
  meta: {
    name: string;
    shortName: string;
    title: string;
    location: string;
    email: string;
    phone: string;
    website: string;
  };
  hero: {
    greeting: string;
    headline: string[];
    subcopy: string;
    assistantCta: string;
    primaryCta: string;
    secondaryCta: string;
  };
  summary: string;
  stats: { label: string; value: string }[];
  whatIDo: { id: string; title: string; description: string }[];
  skillCategories: { id: string; title: string; items: string[] }[];
  tools: string[];
  techStack: string[];
  experience: {
    company: string;
    role: string;
    period: string;
    projects?: string[];
    tech?: string[];
    highlights: string[];
  }[];
  projects: Project[];
  education: { school: string; degree: string; period: string }[];
  areasOfExpertise: string[];
  callWidget: {
    readyStatusText: string;
    privacyNotice: string;
    capSeconds: number;
    capLabel: string;
    maxCallsPerDay: number;
  };
}

export type ProjectCategory = "mobile" | "web" | "ai";

export interface ProjectLink {
  type: "appstore" | "playstore" | "web";
  label: string;
  url: string;
}

export interface Project {
  title: string;
  description: string;
  category: ProjectCategory;
  company?: string;
  period?: string;
  tech?: string[];
  links?: ProjectLink[];
  /** Screenshots served from /public, cover image(s) first. */
  images?: string[];
  /** "phone": fan of portrait screenshots; "web": one landscape screenshot. */
  cover?: "phone" | "web";
  /** Two-stop gradient used behind the cover. */
  accent: [string, string];
}
