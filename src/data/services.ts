export type Service = {
  /** Its button on the machine, and what is written on the thing behind the glass. */
  code: "A1" | "A2" | "B1" | "B2" | "C1";
  mark: string;
  name: string;
  line: string;
  text: string;
  /** Work of this kind that is finished. Clients are never named here. */
  done: { text: string; link?: { label: string; href: string } }[];
};

/** The only place the services are defined. What each looks like is in components/Machine.tsx. */
export const services: Service[] = [
  {
    code: "A1",
    mark: "AI",
    name: "AI engineering and automation",
    line: "The model writes. The harness decides.",
    text: "AI features and bots with grounding, validation and retries built in, and a person making the final call.",
    done: [
      { text: "An LLM content pipeline with evidence checks and human review: 1,000+ articles published" },
      { text: "scored 341 jobs in its first month and sends the best to Telegram", link: { label: "Job Radar", href: "https://github.com/JAYESH4122/job-radar" } },
      { text: "answers from your own notes, using vector search", link: { label: "My Learning Brain", href: "/work/my-learning-brain" } },
    ],
  },
  {
    code: "A2",
    mark: "APP",
    name: "Product engineering",
    line: "From an idea to something people can use.",
    text: "Data model, interface, payments and launch, handled as one job. Start small, ship it, improve from there.",
    done: [
      { text: "a live store with accounts, payments and order tracking, built with a collaborator", link: { label: "WearVine", href: "/work/wearvine" } },
      { text: "A localised shop with product variants, pricing and a cost calculator" },
      { text: "A Shopify app for waitlists and referrals" },
    ],
  },
  {
    code: "B1",
    mark: "WEB",
    name: "Web, CMS and search",
    line: "Built for editors. Ready for search.",
    text: "Next.js with a headless CMS or WordPress: responsive, multi-language, and structured for search engines and AI assistants.",
    done: [
      { text: "A vehicle rental platform, moved to a headless CMS" },
      { text: "A travel section rebuilt in Next.js, with content editors can update" },
      { text: "Article templates, clean URLs and sitemaps for three markets" },
      { text: "A page history in WordPress, so editors see who changed what" },
    ],
  },
  {
    code: "B2",
    mark: "CI/CD",
    name: "DevOps and CI/CD",
    line: "Same pipeline. Any teammate.",
    text: "Automated builds, tests and releases that don’t depend on one person.",
    done: [
      { text: "Set up a build and deploy pipeline, and trained two teammates to use it" },
      { text: "Recovered a blocked build by splitting it across two runners" },
      { text: "Moved a website from Node.js 20 to 24" },
      { text: "Unit, regression and end-to-end tests" },
    ],
  },
  {
    code: "C1",
    mark: "AWS",
    name: "Cloud and reliability",
    line: "Check first. Then change.",
    text: "AWS storage, permissions and servers, plus root-cause work when something breaks.",
    done: [
      { text: "Traced failed uploads to S3 permissions, and fixed them with Terraform in staging and production" },
      { text: "Held a new server out of traffic until it was checked" },
      { text: "Set up NGINX timeouts, a reverse proxy and API gateway routes" },
      { text: "Found why a page preview never loaded, and fixed WordPress under PHP 8.3" },
    ],
  },
];
