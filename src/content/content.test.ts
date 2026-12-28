// Content rules from the approved decisions, checked on every test run.
import { describe, expect, it } from "vitest";
import * as site from "../config/site";
import * as bimanage from "./bimanage";
import * as home from "./home";
import * as products from "./products";
import * as blog from "./blog";
import * as company from "./company";
import * as services from "./services";

const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

const all = strings([home, products, bimanage, services, company, blog.blogPage, site.FOOTER, site.MAIN_NAV, site.SEO]);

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

  it("has one final company one-liner under 12 words", () => {
    expect(site.SITE_TAGLINE.startsWith("[")).toBe(false);
    expect(site.SITE_TAGLINE.split(/\s+/).length).toBeLessThan(12);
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

  it("sends package requests to the quote enquiry and never shows a price", () => {
    for (const p of services.PACKAGES) {
      expect(services.PACKAGE_REQUEST(p.slug)).toBe(`/contact?type=quote&package=${p.slug}`);
      expect(p.details).not.toMatch(/USD|\$|₦\s?\d/);
    }
    // Said once under the list, not repeated on every card (handoff section 5).
    expect(services.PACKAGE_TERMS.delivery).toMatch(/naira are confirmed with you/);
    expect(services.PACKAGE_TERMS.price).toBe("Price: request a quote");
  });

  it("routes the start-a-business enquiry to the dedicated form", () => {
    expect(services.START_ENQUIRY).toBe("/start-a-business#enquire");
    expect(services.startPage.form.submit).toBe("Send My Business Setup Enquiry");
  });

  it("names the Business Setup package consistently", () => {
    expect(services.PACKAGES.map((p) => p.name)).toContain("Business Setup");
    for (const s of all) expect(s, s).not.toMatch(/Business set up/);
  });
});

describe("blog visibility", () => {
  const post = (n: number, publishAt = `2026-12-0${n}T09:00:00.000Z`): blog.Post => ({
    slug: `p${n}`,
    title: `P${n}`,
    summary: "S",
    body: "B",
    cover: { url: "https://res.cloudinary.com/x/image/upload/a.jpg", alt: "A", width: 10, height: 10 },
    category: { slug: "c", name: "C" },
    tags: [],
    author: { name: "N", photoUrl: null },
    publishAt,
    updatedAt: publishAt,
    seo: { title: "", description: "", image: null },
  });
  const now = new Date("2026-12-28T12:00:00Z");

  it(`stays hidden with fewer than ${blog.BLOG_MIN_POSTS} live posts`, () => {
    expect(blog.BLOG_MIN_POSTS).toBe(3);
    expect(blog.blogVisible([])).toBe(false);
    expect(blog.blogVisible(blog.publishedPosts([post(1), post(2)], now))).toBe(false);
    // A scheduled post doesn't count until its time.
    expect(blog.blogVisible(blog.publishedPosts([post(1), post(2), post(3, "2027-01-05T09:00:00.000Z")], now))).toBe(false);
    expect(blog.blogPostPaths(blog.publishedPosts([post(1), post(2)], now))).toEqual([]);
  });

  it("shows with 3 live posts, newest first", () => {
    const three = blog.publishedPosts([post(1), post(2), post(3)], now);
    expect(blog.blogVisible(three)).toBe(true);
    expect(blog.blogPostPaths(three).map((p) => p.params.slug)).toEqual(["p3", "p2", "p1"]);
  });

  it("is hidden on the live site today: no posts committed, no Blog link", () => {
    expect(blog.publishedPosts().length).toBeLessThan(3);
    expect(site.BLOG_ENABLED).toBe(false);
    expect([...site.FOOTER.columns.flatMap((c) => c.links), ...site.MAIN_NAV].map((l) => l.href)).not.toContain("/blog");
  });
});

describe("company pages", () => {
  it("names the legal pages exactly and links them from the footer", () => {
    expect(company.LEGAL["/privacy"].name).toBe("Privacy Policy");
    expect(company.LEGAL["/terms"].name).toBe("Terms of Use");
    const legal = site.FOOTER.resources.map((l) => [l.label, l.href]);
    expect(legal).toContainEqual(["Privacy Policy", "/privacy"]);
    expect(legal).toContainEqual(["Terms of Use", "/terms"]);
  });

  it("lists the 14 named website templates", () => {
    expect(company.TEMPLATES).toHaveLength(14);
  });

  it("shows the five team members, each with both photo sizes and nothing else", () => {
    expect(company.TEAM.map((m) => m.name)).toEqual([
      "Samuel Inyima",
      "Elijah Ayanlere",
      "Victor Chisom",
      "Glory Alozie",
      "Faith Elijah",
    ]);
    expect(company.TEAM.map((m) => m.role).slice(0, 2)).toEqual(["Founder / CEO", "Technical Co-founder / CTO"]);
    const expected = company.TEAM.flatMap((m) => [`${m.photo}.webp`, `${m.photo}@2x.webp`]).sort();
    const files = Object.keys(import.meta.glob("/public/images/team/*")).map((f) => f.split("/").pop());
    expect(files.sort()).toEqual(expected);
  });

  it("shows one contact email and only real social accounts", () => {
    expect(site.CONTACT_EMAIL).toBe("bitechteamlimited@gmail.com");
    expect(site.SOCIAL_LINKS.map((l) => [l.label, l.href])).toEqual([
      ["LinkedIn", "https://www.linkedin.com/company/bitechteam-limited/"],
      ["X", "https://x.com/bitechteam_"],
      ["Instagram", "https://www.instagram.com/bitechteam"],
      ["Facebook", "https://www.facebook.com/bitechteam"],
      ["TikTok", "https://www.tiktok.com/@bitechteam"],
    ]);
    // "you@example.com" is the form fields' placeholder (now page content), not a contact address.
    for (const s of all) for (const m of s.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []) if (m !== "you@example.com") expect(m.replace(/\.$/, "")).toBe(site.CONTACT_EMAIL);
  });

  it("shows the no-open-roles state by default", () => {
    expect(company.JOBS).toEqual([]);
  });
});
