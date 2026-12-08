// Content rules from the approved decisions, checked on every test run.
import { describe, expect, it } from "vitest";
import * as site from "../config/site";
import * as bimanage from "./bimanage";
import * as home from "./home";
import * as products from "./products";
import * as services from "./services";

const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

const all = strings([home, products, bimanage, services, site.FOOTER, site.MAIN_NAV, site.SEO]);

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

describe("services and packages", () => {
  it("builds a detail page with SEO for each of the five service lines in the footer", () => {
    expect(services.SERVICE_LINES.map((s) => `/services/${s.slug}`)).toEqual(site.FOOTER.services.map((l) => l.href));
    for (const s of services.SERVICE_LINES) expect(site.SEO[`/services/${s.slug}`], s.slug).toBeDefined();
  });

  it("sends package requests to the quote enquiry and keeps package details as placeholders", () => {
    for (const p of services.PACKAGES) {
      expect(services.PACKAGE_REQUEST(p.slug)).toBe(`/contact?type=quote&package=${p.slug}`);
      expect(p.details.placeholder).toMatch(/naira/);
      expect(p.details.placeholder).not.toMatch(/USD|\$/);
    }
  });

  it("routes the start-a-business enquiry to the central contact page", () => {
    expect(services.START_ENQUIRY).toBe("/contact?type=start-a-business");
  });
});
