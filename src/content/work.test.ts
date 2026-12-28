// Selected Work stays hidden until a project has client permission, and the
// user's personal projects never appear anywhere in the site.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOOTER, MAIN_NAV, WORK_ENABLED } from "../config/site";
import { PROJECTS, WORK_SECTION, permittedProjects, workVisible, type Project } from "./work";

const project = (permission: boolean): Project => ({
  slug: "example",
  client: "Client",
  title: "Example",
  summary: "s",
  challenge: "c",
  approach: "a",
  outcome: "r",
  images: [],
  permission,
});

describe("Selected Work visibility", () => {
  it("is hidden with 0 permitted projects", () => {
    expect(workVisible([])).toBe(false);
    expect(workVisible([project(false), project(false)])).toBe(false);
  });
  it("shows with 1 permitted project, and only lists permitted ones", () => {
    expect(workVisible([project(false), project(true)])).toBe(true);
    expect(permittedProjects([project(false), project(true)])).toHaveLength(1);
  });
  it("today: no permitted projects, so no Work links and no redirect to /work", () => {
    expect(PROJECTS.filter((p) => p.permission)).toHaveLength(0);
    expect(WORK_ENABLED).toBe(false);
    expect(MAIN_NAV.map((l) => l.href)).not.toContain("/work");
    expect([...FOOTER.explore, ...FOOTER.resources].map((l) => l.href)).not.toContain("/work");
    expect(readFileSync("src/content/redirects.json", "utf8")).not.toMatch(/"to":\s*"\/work"/);
  });
  it("uses the approved section copy", () => {
    expect(WORK_SECTION).toEqual({
      eyebrow: "Selected Work",
      heading: "Ideas transformed into practical digital solutions.",
      lead: "Explore selected projects and digital solutions delivered by BiTechTeam. Each showcase highlights the work completed, the solutions provided and the value delivered.",
    });
  });
});

describe("no personal projects", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : /\.(astro|ts|mjs|json|md|css)$/.test(n) && !n.endsWith(".test.ts") ? [p] : [];
    });
  it("never mentions the user's personal projects or the retired placeholder sentence", () => {
    const banned = /church girlies|deborahdike|myryde|propheticgen|will appear once evidence and client permission/i;
    for (const f of [...files("src"), "vercel.json", "astro.config.mjs"]) expect(readFileSync(f, "utf8"), f).not.toMatch(banned);
  });
});
