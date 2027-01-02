export type Service = {
  /** Its button on the machine, and what is written on the thing behind the glass. */
  code: "A1" | "A2" | "B1" | "B2";
  mark: string;
  name: string;
  text: string;
  /** Work of this kind that is finished. Clients are never named here. */
  done: { text: string; link?: { label: string; href: string } }[];
};

/** The only place the services are defined. What each looks like is in components/Machine.tsx. */
export const services: Service[] = [
  {
    code: "A1",
    mark: "AI",
    name: "AI products",
    text: "AI with checks around it and a person in charge.",
    done: [
      { text: "answers from your own notes", link: { label: "My Learning Brain", href: "/work/my-learning-brain" } },
      { text: "sends the best freelance jobs to Telegram", link: { label: "Job Radar", href: "https://github.com/JAYESH4122/job-radar" } },
      { text: "An internal tool that drafts articles, checks them against evidence and hands them to a reviewer" },
    ],
  },
  {
    code: "A2",
    mark: "WEB",
    name: "Web and software",
    text: "Web apps and stores, from database to payments.",
    done: [
      { text: "a live clothing store, built with a collaborator", link: { label: "WearVine", href: "/work/wearvine" } },
      { text: "A localised shop with its own cost calculator" },
      { text: "A vehicle rental site, moved to a new CMS" },
      { text: "A Shopify app for waitlists and referrals" },
    ],
  },
  {
    code: "B1",
    mark: "FIX",
    name: "Maintenance and support",
    text: "Bugs, upgrades and repairs, whoever wrote it.",
    done: [
      { text: "Found out why a page preview never loaded" },
      { text: "Moved a website from Node.js 20 to 24" },
      { text: "Fixed post copying in WordPress under PHP 8.3" },
      { text: "Restored analytics and consent loading" },
    ],
  },
  {
    code: "B2",
    mark: "AWS",
    name: "AWS and cloud",
    text: "Build pipelines, releases, storage and permissions.",
    done: [
      { text: "Set up a build and release pipeline, and trained two teammates to deploy with it" },
      { text: "Traced failed media uploads to storage permissions" },
      { text: "Terraform changes for staging and production" },
      { text: "Got a build running again after a network block" },
    ],
  },
];
