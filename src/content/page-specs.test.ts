// src/content/page-specs.json is the contract with the admin (its form and
// validation) and scripts/fetch-content.mjs (zod per page). It must match the
// committed content exactly: regenerate with `UPDATE_SPECS=1 npx vitest run src/content/page-specs.test.ts`
// and copy it to the admin (bitechteam-admin server/scripts/export-website-content-phase2.ts does).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { specOf, zodOf } from "../../scripts/page-spec.mjs";
import { ALWAYS_BUILT, BIMANAGE_PAGE, COMMITTED_PAGES } from "./all-pages";
import { SERVICE_LINES } from "./services";

const FILE = "src/content/page-specs.json";
const current = () => ({
  version: 1,
  pages: Object.fromEntries(Object.entries(COMMITTED_PAGES).map(([key, p]) => [key, { label: p.label, path: p.path, spec: specOf(JSON.parse(JSON.stringify(p.content))) }])),
  productPage: specOf(JSON.parse(JSON.stringify(BIMANAGE_PAGE))),
  routes: [...ALWAYS_BUILT, ...SERVICE_LINES.map((s) => `/services/${s.slug}`)],
});

describe("page specs", () => {
  it("page-specs.json matches the committed page content", () => {
    const want = current();
    if (process.env.UPDATE_SPECS === "1" || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(want, null, 2) + "\n");
    expect(JSON.parse(readFileSync(FILE, "utf8"))).toEqual(want);
  });
  it("covers every page, and every committed page passes its own schema", () => {
    const keys = Object.keys(COMMITTED_PAGES);
    for (const k of ["home", "about", "services", "packages", "products", "contact", "contact-thanks", "careers", "faq", "privacy", "terms", "not-found", "start-a-business", "review", "review-thanks", "reviews", "work", "ready-cta"]) expect(keys, k).toContain(k);
    for (const s of SERVICE_LINES) expect(keys).toContain(`service-${s.slug}`);
    for (const [k, p] of Object.entries(COMMITTED_PAGES)) expect(zodOf(specOf(JSON.parse(JSON.stringify(p.content)))).safeParse(JSON.parse(JSON.stringify(p.content))).success, k).toBe(true);
  });
  it("is strict: unknown keys, missing sections, too-long text and bad links fail", () => {
    const home = JSON.parse(JSON.stringify(COMMITTED_PAGES.home.content));
    const schema = zodOf(specOf(home));
    expect(schema.safeParse({ ...home, extra: "x" }).success).toBe(false);
    const { hero: _h, ...noHero } = home;
    expect(schema.safeParse(noHero).success).toBe(false);
    expect(schema.safeParse({ ...home, hero: { ...home.hero, eyebrow: "x".repeat(500) } }).success).toBe(false);
    expect(schema.safeParse({ ...home, hero: { ...home.hero, primary: { ...home.hero.primary, href: "javascript:alert(1)" } } }).success).toBe(false);
    expect(schema.safeParse({ ...home, hero: { ...home.hero, typing: { ...home.hero.typing, words: [] } } }).success).toBe(false);
    // A phone/desktop pair may become one wording.
    expect(schema.safeParse({ ...home, hero: { ...home.hero, headline: "One line." } }).success).toBe(true);
  });
});
