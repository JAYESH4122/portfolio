export type Service = {
  /** Finishes the sentence "I can help with …". */
  name: string;
  text: string;
  /** Something that shows it. Left out while there is nothing to show. */
  proof?: { label: string; href: string };
};

/** The only place the services are defined. */
export const services: Service[] = [
  {
    name: "AI products",
    text: "Assistants, automations and search over your own content, from first idea to launch.",
    proof: { label: "See My Learning Brain", href: "/work/my-learning-brain" },
  },
  {
    name: "Web apps and stores",
    text: "Design, database, payments and admin, built as one product.",
    proof: { label: "See WearVine", href: "/work/wearvine" },
  },
  {
    name: "Existing software",
    text: "Bug fixes, upgrades, speed and new features for code you already have.",
  },
  {
    name: "AWS and releases",
    text: "Hosting, deployment and monitoring, with an eye on what it costs.",
  },
];
