export type Entry = {
  years: string;
  /** The role, or the course. */
  title: string;
  /** The company, or the college. */
  place: string;
  text?: string;
};

// PLACEHOLDERS: everything in square brackets has to be replaced before this goes live.

/** The latest first. */
export const jobs: Entry[] = [
  { years: "20XX – now", title: "[Your current role]", place: "[Company, city]", text: "[What you build there and who uses it. One or two sentences.]" },
  { years: "20XX – XX", title: "[Your role before that]", place: "[Company, city]", text: "[The thing you are proudest of from this job. One or two sentences.]" },
];

export const education: Entry[] = [
  { years: "20XX – XX", title: "[Your degree or course]", place: "[College, city]" },
];
