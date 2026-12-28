import { CMS } from "./cms";
import { definePage } from "./pages";

// Selected Work (portfolio). Data-driven and HIDDEN until at least one project
// has the client's permission. While hidden: Home omits the block, /work is not
// built (404), the Work nav/footer links are hidden and /work is left out of
// the sitemap (the same pattern as the blog's 3-post rule).
//
// Only BiTechTeam client work goes here, each with written client permission.
// BiManage is BiTechTeam's own product and has its own section, not a case
// study. The website templates (TEMPLATES in company.ts) are not case-study
// evidence and stay hidden.

export type Project = {
  slug: string;
  client: string;
  title: string;
  summary: string;
  challenge: string;
  approach: string;
  outcome: string;
  images: { src: string; alt: string; width: number; height: number }[];
  liveUrl?: string;
  /** Service slugs this project shows under ("Related work" on /services/<slug>). */
  services?: string[];
  /** Written client permission to publish. Nothing shows without it. */
  permission: boolean;
};

/**
 * Case studies published in the admin ("Case studies"). The admin refuses to
 * publish one without the "client gave permission" tick and leaves unpermitted
 * ones out of the feed, so everything here has permission. Nothing is committed.
 */
export const PROJECTS: Project[] = (CMS.caseStudies ?? []).map((c) => ({
  slug: c.slug,
  client: c.client,
  title: c.title,
  summary: c.summary,
  challenge: c.challenge,
  approach: c.approach,
  outcome: c.outcome,
  images: c.images.map((i) => ({ src: i.url, alt: i.alt, width: i.width, height: i.height })),
  liveUrl: c.link || undefined,
  services: c.services,
  permission: true,
}));

/** How many permitted projects are needed before Selected Work shows. */
export const WORK_MIN_PROJECTS = 1;

export const permittedProjects = (list: Project[] = PROJECTS) => list.filter((p) => p.permission === true);
export const workVisible = (list: Project[] = PROJECTS) => permittedProjects(list).length >= WORK_MIN_PROJECTS;

/** Permitted projects for one service line; its "Related work" block only renders when this is non-empty. */
export const projectsForService = (slug: string, list: Project[] = PROJECTS) => permittedProjects(list).filter((p) => p.services?.includes(slug));

/** Section copy (Samuel, Dec 2026) and case study labels (admin "Pages" → Work). Used on Home and /work. */
const workPage = definePage(
  "work",
  { label: "Work (Selected Work)", path: "/work" },
  {
    section: {
      eyebrow: "Selected Work",
      heading: "Ideas transformed into practical digital solutions.",
      lead: "Explore selected projects and digital solutions delivered by BiTechTeam. Each showcase highlights the work completed, the solutions provided and the value delivered.",
    },
    labels: { challenge: "The challenge", approach: "Our approach", outcome: "Outcome", services: "Services", visit: "Visit the live project", readMore: "Read the case study", back: "All work" },
  },
);
export const WORK_LABELS = workPage.labels;
export const WORK_SECTION = workPage.section;
