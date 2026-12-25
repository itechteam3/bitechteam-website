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
  name: string;
  category: string;
  overview: string;
  ourContribution: string;
  deliverables: string[];
  outcome: string;
  images: { src: string; alt: string; width: number; height: number }[];
  liveUrl?: string;
  /** Service slugs this project shows under ("Related work" on /services/<slug>). */
  services?: string[];
  /** Written client permission to publish. Nothing shows without it. */
  permission: boolean;
};

/** Approved projects. Empty until projects with client permission are supplied. */
export const PROJECTS: Project[] = [];

/** How many permitted projects are needed before Selected Work shows. */
export const WORK_MIN_PROJECTS = 1;

export const permittedProjects = (list: Project[] = PROJECTS) => list.filter((p) => p.permission === true);
export const workVisible = (list: Project[] = PROJECTS) => permittedProjects(list).length >= WORK_MIN_PROJECTS;

/** Permitted projects for one service line; its "Related work" block only renders when this is non-empty. */
export const projectsForService = (slug: string, list: Project[] = PROJECTS) => permittedProjects(list).filter((p) => p.services?.includes(slug));

/** Section copy (Samuel, Dec 2026). Used on Home and as the /work intro. */
export const WORK_SECTION = {
  eyebrow: "Selected Work",
  heading: "Ideas transformed into practical digital solutions.",
  lead: "Explore selected projects and digital solutions delivered by BiTechTeam. Each showcase highlights the work completed, the solutions provided and the value delivered.",
} as const;
