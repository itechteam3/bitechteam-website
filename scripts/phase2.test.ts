// CMS Phase 2 on the website: the new feed sections (pages, SEO, redirects,
// case studies, products, settings) with the same strictness rules, the
// redirect list (generation, checks, api/go.ts serving real 301/302s), and
// Selected Work visibility.
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OPTIONAL_SECTIONS, PAGE_SCHEMAS, loadFeed, validateFeed, writeRedirects } from "./fetch-content.mjs";
import { checkRedirects, findRedirect, normalizePath } from "../src/lib/redirects.mjs";
import { CACHE, handle, originOf, resetCache } from "../api/go";
import { COMMITTED_PAGES } from "../src/content/all-pages";
import { COMMITTED_PRODUCTS } from "../src/content/product-pages";
import { COMMITTED_SETTINGS } from "../src/content/settings";
import { permittedProjects, workVisible, type Project } from "../src/content/work";
import { builtRoutes } from "./check-redirects.mjs";

const base = {
  version: 1,
  publishId: 9,
  generatedAt: "2027-01-10T10:00:00.000Z",
  team: [{ name: "Samuel Inyima", role: "Founder / CEO", photo: null, photoSlug: "samuel-inyima" }],
  services: [{ slug: "software-and-web", title: "Software & Web", number: "01", summary: "S", heroLead: "L", heroLeadPhone: "", outcomes: [], scope: [{ title: "Discovery & UX", titlePhone: "", body: "B", bodyPhone: "" }], icon: "code", featured: true }],
  faqs: [],
  careers: [],
};
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const committed = JSON.parse(readFileSync("src/content/redirects.json", "utf8")).redirects as { from: string; to: string; status: number }[];
const env = { CONTENT_API_URL: "https://admin.test/admin/api/public/content", CONTENT_READ_TOKEN: "t".repeat(20) };
const quiet = { log: () => {}, warn: () => {} };

describe("feed: Phase 2 sections", () => {
  it("null or absent (not imported yet, or an older admin) is fine: the committed content is used", () => {
    const v = validateFeed({ ...base, pages: null, seo: null, redirects: null, products: null, settings: null });
    expect(v.problems).toEqual([]);
    expect(Object.keys(v.sections)).toEqual(["team", "services", "faqs", "careers"]);
    expect(validateFeed(base).problems).toEqual([]);
  });
  it("accepts today's content exactly as the admin imports it", () => {
    const pages = Object.fromEntries(Object.entries(COMMITTED_PAGES).map(([k, p]) => [k, plain(p.content)]));
    const v = validateFeed({ ...base, pages, redirects: committed, products: plain(COMMITTED_PRODUCTS), settings: COMMITTED_SETTINGS, caseStudies: [], seo: { "/about": { title: "About | BiTechTeam", description: "About the company and the team.", image: null, noindex: false } } });
    expect(v.problems).toEqual([]);
    expect(Object.keys(v.sections.pages)).toHaveLength(Object.keys(COMMITTED_PAGES).length);
  });
  it("an invalid page is a problem for that page only; pages this site doesn't know are ignored", () => {
    const home = plain(COMMITTED_PAGES.home.content) as Record<string, unknown>;
    const v = validateFeed({ ...base, pages: { home: { ...home, surprise: 1 }, about: plain(COMMITTED_PAGES.about.content), "future-page": { x: 1 } } });
    expect(v.problems).toHaveLength(1);
    expect(v.problems[0]).toMatch(/^pages\.home/);
    expect(Object.keys(v.sections.pages)).toEqual(["about"]);
  });
  it("is strict about settings, SEO, products, case studies and redirects", () => {
    const bad = {
      settings: { ...COMMITTED_SETTINGS, phone: { ...COMMITTED_SETTINGS.phone, tel: "09164471594" } },
      seo: { "/about": { title: "x".repeat(71), description: "d".repeat(30), image: null, noindex: false } },
      products: [{ ...plain(COMMITTED_PRODUCTS[0]), status: "soon" }],
      caseStudies: [{ slug: "x", client: "c", title: "t", summary: "s", challenge: "c", approach: "a", outcome: "o", images: [], services: [], link: "http://insecure.example" }],
      redirects: [{ from: "/a", to: "javascript:alert(1)", status: 301 }],
    };
    for (const [k, value] of Object.entries(bad)) expect(OPTIONAL_SECTIONS[k as keyof typeof OPTIONAL_SECTIONS].safeParse(value).success, k).toBe(false);
    expect(PAGE_SCHEMAS.home.safeParse({}).success).toBe(false);
  });
  it("an invalid Phase 2 section fails the build once the live site is built from the CMS", async () => {
    const fetchImpl = async (url: string) => (String(url).includes("content-version") ? Response.json({ source: "feed", publishId: 8 }) : Response.json({ ...base, settings: { legalName: "" } }));
    await expect(loadFeed({ env, fetchImpl, ...quiet })).rejects.toThrow(/settings/);
  });
});

describe("redirects", () => {
  it("normalises paths and finds a redirect with or without a trailing slash", () => {
    expect(normalizePath("/team/")).toBe("/team");
    expect(normalizePath("/a?b=1#c")).toBe("/a");
    expect(findRedirect(committed, "/team/")).toEqual({ to: "/about", status: 301 });
    expect(findRedirect([{ from: "/x", to: "/about", status: 302 }], "/x")).toEqual({ to: "/about", status: 302 });
    expect(findRedirect(committed, "/nope")).toBeNull();
  });
  it("blocks loops, chains, duplicates, unknown targets, pages and /admin", () => {
    const routes = ["/", "/about", "/contact"];
    expect(checkRedirects([{ from: "/old", to: "/about", status: 301 }], routes)).toEqual([]);
    expect(checkRedirects([{ from: "/old", to: "/old", status: 301 }], routes)[0]).toMatch(/loop/);
    expect(checkRedirects([{ from: "/a", to: "/b", status: 301 }, { from: "/b", to: "/about", status: 301 }], routes)[0]).toMatch(/chain/);
    expect(checkRedirects([{ from: "/a", to: "/about", status: 301 }, { from: "/a/", to: "/contact", status: 301 }], routes)[0]).toMatch(/duplicate/);
    expect(checkRedirects([{ from: "/a", to: "/missing", status: 301 }], routes)[0]).toMatch(/isn't a page/);
    expect(checkRedirects([{ from: "/about", to: "/contact", status: 301 }], routes)[0]).toMatch(/is a page/);
    expect(checkRedirects([{ from: "/admin/x", to: "/contact", status: 301 }], routes)[0]).toMatch(/admin/);
    expect(checkRedirects([{ from: "/ig", to: "https://www.instagram.com/bitechteam", status: 302 }], routes)).toEqual([]);
  });
  it("the committed list is exactly what vercel.json served (71: the 37 old URLs and their bare forms, all 301)", () => {
    expect(committed).toHaveLength(71);
    const old = JSON.parse(readFileSync("src/config/old-urls.json", "utf8")).redirects as { from: string; to: string }[];
    for (const o of old) expect(findRedirect(committed, o.from), o.from).toEqual({ to: o.to, status: 301 });
    expect(committed.every((r) => r.status === 301)).toBe(true);
  });
  it.runIf(existsSync("dist/index.html"))("the committed list passes against the built pages", () => {
    expect(checkRedirects(committed, builtRoutes("dist"))).toEqual([]);
  });
  it("the build writes the feed's list, else the committed one", () => {
    const dir = mkdtempSync(join(tmpdir(), "redir-"));
    const f = join(dir, "r.json");
    writeRedirects({}, f);
    expect(JSON.parse(readFileSync(f, "utf8"))).toMatchObject({ source: "code", redirects: committed });
    writeRedirects({ redirects: [{ from: "/x", to: "/about", status: 302 }] }, f);
    expect(JSON.parse(readFileSync(f, "utf8"))).toEqual({ source: "feed", redirects: [{ from: "/x", to: "/about", status: 302 }] });
  });
  it("vercel.json: no redirects (Vercel reads it before the build), the /admin rewrites first, the catch-all to api/go.ts last", () => {
    const v = JSON.parse(readFileSync("vercel.json", "utf8"));
    // Only /index.html: it is a real built file, so the catch-all function never sees it.
    expect(v.redirects).toEqual([{ source: "/index.html", destination: "/", statusCode: 301 }]);
    expect(v.rewrites.slice(0, 3).map((r: { source: string }) => r.source)).toEqual(["/admin", "/admin/", "/admin/:path+"]);
    expect(v.rewrites.at(-1)).toEqual({ source: "/:path*", destination: "/api/go?p=/:path*" });
    expect(readFileSync(".gitignore", "utf8")).toMatch(/^\/public\/redirects\.json$/m);
  });
});

describe("api/go.ts", () => {
  const files = (list: unknown, notFound = "<html><body>We can’t find that page.</body></html>") => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(String(url));
      if (String(url).endsWith("/redirects.json")) return list === "down" ? new Response("", { status: 500 }) : Response.json({ redirects: list });
      if (String(url).endsWith("/404.html")) return new Response(notFound, { status: 200 });
      return new Response("", { status: 404 });
    }) as typeof fetch;
    return { fetchImpl, calls };
  };
  const req = (p: string, host = "www.bitechteam.org") => new Request(`https://${host}/api/go?p=${encodeURIComponent(p)}`, { headers: { host } });

  it("answers a listed path with a real 301 or 302", async () => {
    resetCache();
    const { fetchImpl } = files([{ from: "/team", to: "/about", status: 301 }, { from: "/promo", to: "https://bimanage-frontend.vercel.app", status: 302 }, { from: "/hi", to: "/contact#enquiry", status: 301 }]);
    let r = await handle(req("/team/"), fetchImpl, 1);
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("/about");
    r = await handle(req("/promo"), fetchImpl, 2);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://bimanage-frontend.vercel.app");
    r = await handle(req("/hi"), fetchImpl, 3);
    expect(r.headers.get("location")).toBe("/contact#enquiry");
  });
  it("anything else gets the site's 404 page with status 404", async () => {
    resetCache();
    const { fetchImpl } = files([]);
    const r = await handle(req("/wp-admin"), fetchImpl, 1);
    expect(r.status).toBe(404);
    expect(await r.text()).toContain("We can’t find that page.");
    expect(r.headers.get("x-robots-tag")).toBe("noindex");
  });
  it("if the list can't be read, still a 404 (never a 500)", async () => {
    resetCache();
    const r = await handle(req("/team"), files("down").fetchImpl, 1);
    expect(r.status).toBe(404);
  });
  it("lets Vercel's edge cache 301s (1 hour) and 404s (10 minutes); 302s and degraded 404s barely", async () => {
    resetCache();
    const { fetchImpl } = files([{ from: "/team", to: "/about", status: 301 }, { from: "/promo", to: "/contact", status: 302 }]);
    const sMax = (r: Response) => Number(/s-maxage=(\d+)/.exec(r.headers.get("cache-control") || "")?.[1] ?? NaN);
    const r301 = await handle(req("/team"), fetchImpl, 1);
    expect(r301.headers.get("cache-control")).toBe("public, max-age=3600, s-maxage=3600, stale-while-revalidate=600");
    expect(sMax(r301)).toBe(3600);
    const r404 = await handle(req("/nothing-here"), fetchImpl, 2);
    expect(r404.status).toBe(404);
    expect(r404.headers.get("cache-control")).toBe("public, max-age=60, s-maxage=600, stale-while-revalidate=60");
    expect(sMax(r404)).toBe(600);
    for (const r of [r301, r404]) expect(r.headers.get("cache-control")).not.toMatch(/private|no-store|no-cache/); // else Vercel won't cache it
    expect(r301.headers.get("set-cookie")).toBeNull();
    const r302 = await handle(req("/promo"), fetchImpl, 3);
    expect(r302.headers.get("cache-control")).toBe("no-store");
    resetCache();
    const down = await handle(req("/team"), files("down").fetchImpl, 4);
    expect(down.status).toBe(404);
    expect(sMax(down)).toBe(30);
    expect(CACHE[404]).toContain("s-maxage=600");
  });
  it("caches the list for a minute and only reads files from our own hosts", async () => {
    resetCache();
    const { fetchImpl, calls } = files([]);
    await handle(req("/a"), fetchImpl, 1000);
    await handle(req("/b"), fetchImpl, 2000);
    expect(calls.filter((c) => c.endsWith("redirects.json"))).toHaveLength(1);
    expect(originOf(req("/a", "evil.example"))).toBe("https://www.bitechteam.org");
    expect(originOf(req("/a", "bitechteam-website-git-x.vercel.app"))).toBe("https://bitechteam-website-git-x.vercel.app");
  });
});

describe("Selected Work (case studies from the admin)", () => {
  const p = (permission: boolean): Project => ({ slug: "s", client: "C", title: "T", summary: "S", challenge: "c", approach: "a", outcome: "o", images: [], permission });
  it("stays hidden with no permitted case study and appears with one", () => {
    expect(workVisible([])).toBe(false);
    expect(workVisible([p(false)])).toBe(false);
    expect(workVisible([p(true)])).toBe(true);
    expect(permittedProjects([p(false), p(true)])).toHaveLength(1);
  });
  it.runIf(existsSync("dist/index.html"))("is not built today (no case studies are imported)", () => {
    expect(existsSync("dist/work/index.html")).toBe(false);
    expect(readFileSync("dist/index.html", "utf8")).not.toContain('id="work-title"');
  });
});
