// Content rules from the approved decisions, checked on every test run.
import { describe, expect, it } from "vitest";
import * as site from "../config/site";
import * as bimanage from "./bimanage";
import * as home from "./home";
import * as products from "./products";

const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

const all = strings([home, products, bimanage, site.FOOTER, site.MAIN_NAV, site.SEO]);

describe("site copy", () => {
  it("has no double spaces or space before punctuation", () => {
    for (const s of all) {
      if (/^\/|^https?:/.test(s)) continue;
      expect(s, s).not.toMatch(/ {2,}/);
      expect(s, s).not.toMatch(/ [,.;:!?]/);
    }
  });

  it("uses 'Talk to us' for enquiries (no 'Let's talk' / 'Ask BiTechTeam' / 'Talk to Us')", () => {
    expect(site.ENQUIRY_LABEL).toBe("Talk to us");
    for (const s of all) expect(s, s).not.toMatch(/Let['’]s talk|Ask BiTechTeam|Talk to Us/);
  });

  it("publishes no prices", () => {
    for (const s of all) expect(s, s).not.toMatch(/[₦$£€]\s?\d/);
  });

  it("names BiManage as a BiTechTeam product with correct punctuation", () => {
    for (const s of all) expect(s, s).not.toMatch(/BiManage a BiTechTeam/);
  });

  it("keeps one company one-liner, shown as a placeholder until chosen", () => {
    expect(site.SITE_TAGLINE.startsWith("[")).toBe(true);
  });

  it("keeps the blog out of navigation while it is hidden", () => {
    if (!site.BLOG_ENABLED) {
      const hrefs = [...site.FOOTER.explore, ...site.FOOTER.resources, ...site.MAIN_NAV].map((l) => l.href);
      expect(hrefs).not.toContain("/blog");
    }
  });

  it("sends Visit BiManage to the live product", () => {
    expect(site.BIMANAGE_URL).toBe("https://bimanage-frontend.vercel.app");
  });

  it("builds canonical URLs on www.bitechteam.org without trailing slashes", () => {
    expect(site.canonical("/")).toBe("https://www.bitechteam.org/");
    expect(site.canonical("/products/")).toBe("https://www.bitechteam.org/products");
  });
});
