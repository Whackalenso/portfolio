export type SiteLink = {
  kind: "email" | "github" | "linkedin";
  href: string;
  label: string;
};

/** Personal contact links shown on the home and about pages. */
export const siteLinks: SiteLink[] = [
  {
    kind: "email",
    href: "mailto:nigel_weiss@berkeley.edu",
    label: "nigel_weiss@berkeley.edu",
  },
  {
    kind: "github",
    href: "https://github.com/nigelweiss",
    label: "github",
  },
  {
    kind: "linkedin",
    href: "https://www.linkedin.com/in/nigelweiss",
    label: "linkedin",
  },
];
