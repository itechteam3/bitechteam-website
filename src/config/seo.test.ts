import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bimanageApp, breadcrumbs, organization, serialize } from "../lib/seo/jsonld";
import old from "./old-urls.json";
import { BIMANAGE_URL, CONTACT_EMAIL, SEO, SITE_URL } from "./site";

// Redirects moved from vercel.json to src/content/redirects.json (served by api/go.ts; admin "Redirects").
const committed = JSON.parse(readFileSync("src/content/redirects.json", "utf8")) as { redirects: { from: string; to: string; status: number }[] };
const vercel = { redirects: committed.redirects.map((r) => ({ source: r.from, destination: r.to, statusCode: r.status, permanent: undefined as boolean | undefined })) };
const built = existsSync("dist/index.html");
const routesIn = (dir: string, base = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() && !e.name.startsWith("_") ? routesIn(join(dir, e.name), `${base}/${e.name}`) : e.name === "index.html" ? [base || "/"] : [],
  );
const routes = built ? routesIn("dist") : Object.keys(SEO).filter((p) => p !== "/404" && p !== "/blog");

describe("page titles and descriptions", () => {
  it.each(Object.entries(SEO))("%s fits search result limits", (_page, seo) => {
    expect(seo.title.length).toBeLessThanOrEqual(60);
    expect(seo.description.length).toBeGreaterThan(20);
    expect(seo.description.length).toBeLessThanOrEqual(155);
  });
  it("every built page has its own entry", () => {
    for (const r of routes) expect(SEO[r], r).toBeDefined();
  });
});

describe("redirects from the old site (committed list, served by api/go.ts)", () => {
  const bySource = new Map(vercel.redirects.map((r) => [r.source, r]));
  it("covers every old URL, with and without .html, as a 301", () => {
    expect(old.redirects).toHaveLength(37);
    for (const o of old.redirects) {
      const r = bySource.get(o.from);
      expect(r, o.from).toMatchObject({ destination: o.to, statusCode: 301 });
      const bare = o.from.replace(/\.html$/, "");
      if (!routes.includes(bare)) expect(bySource.get(bare), bare).toMatchObject({ destination: o.to, statusCode: 301 });
    }
    expect(bySource.get("/index.html")?.destination).toBe("/");
  });
  it("never shadows a page of the new site and uses 301, not permanent", () => {
    for (const r of vercel.redirects) {
      expect(routes, r.source).not.toContain(r.source);
      expect(r.permanent).toBeUndefined();
      expect(r.statusCode).toBe(301);
    }
  });
  it("points only at pages that exist", () => {
    for (const r of vercel.redirects) expect(routes, `${r.source} -> ${r.destination}`).toContain(r.destination);
  });
});

describe("structured data", () => {
  it("Organization has only supplied facts", () => {
    const o = organization();
    expect(o).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "BiTechTeam",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
      email: CONTACT_EMAIL,
      telephone: "+2349164471594",
      legalName: "BiTechTeam Limited",
      address: { "@type": "PostalAddress", addressRegion: "Lagos", addressCountry: "NG" },
      foundingDate: "2023-06",
      identifier: { "@type": "PropertyValue", propertyID: "CAC RC number", value: "9131260" },
      sameAs: [
        "https://www.linkedin.com/company/bitechteam-limited/",
        "https://x.com/bitechteam_",
        "https://www.instagram.com/bitechteam",
        "https://www.facebook.com/bitechteam",
        "https://www.tiktok.com/@bitechteam",
      ],
    });
    expect(existsSync("public/icon-512.png")).toBe(true);
  });
  it("BiManage is a web BusinessApplication with no price or rating claims", () => {
    const a = bimanageApp("x");
    expect(a).toMatchObject({ "@type": "SoftwareApplication", name: "BiManage", url: BIMANAGE_URL, applicationCategory: "BusinessApplication", operatingSystem: "Web" });
    expect(a).not.toHaveProperty("offers");
    expect(a).not.toHaveProperty("aggregateRating");
  });
  it("BreadcrumbList uses canonical URLs in order", () => {
    const b = breadcrumbs([{ label: "Home", href: "/" }, { label: "Services", href: "/services" }]) as { itemListElement: unknown[] };
    expect(b.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.bitechteam.org/" },
      { "@type": "ListItem", position: 2, name: "Services", item: "https://www.bitechteam.org/services" },
    ]);
  });
  it("serialises safely inside a script tag", () => expect(serialize({ a: "</script>" })).not.toContain("</"));
});

describe.runIf(built)("built output", () => {
  const html = (p: string) => readFileSync(join("dist", p === "/" ? "" : p, "index.html"), "utf8");
  const ld = (p: string) => [...html(p).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  it("pages carry canonical, Open Graph, Twitter and lang tags", () => {
    // Thanks and newsletter result pages are noindex (no canonical).
    for (const r of routes.filter((r) => r !== "/contact/thanks" && r !== "/review/thanks" && r !== "/start-a-business/thanks" && !r.startsWith("/newsletter/"))) {
      const h = html(r);
      expect(h, r).toContain(`<link rel="canonical" href="${SITE_URL}${r === "/" ? "/" : r}">`);
      for (const tag of ['property="og:title"', 'property="og:image"', 'name="twitter:card"', 'name="twitter:image"']) expect(h, `${r} ${tag}`).toContain(tag);
      expect(h).toContain('<html lang="en-NG"');
    }
    expect(html("/products/bimanage")).toContain("/images/bimanage/og-bimanage.jpg");
  });
  it("JSON-LD lands on Home, BiManage and service detail pages", () => {
    expect(ld("/").map((d) => d["@type"])).toEqual(["Organization"]);
    expect(ld("/products/bimanage").map((d) => d["@type"])).toEqual(["SoftwareApplication"]);
    expect(ld("/services/software-and-web")[0].itemListElement).toHaveLength(3);
  });
  it("sitemap leaves out the thanks page, 404 and hidden blog", () => {
    const xml = readFileSync("dist/sitemap-0.xml", "utf8");
    expect(xml).toContain(`<loc>${SITE_URL}/contact</loc>`);
    expect(xml).not.toMatch(/thanks|404|\/blog|\/newsletter/);
    expect(html("/newsletter/confirmed")).toContain('<meta name="robots" content="noindex">');
    expect(readFileSync("dist/robots.txt", "utf8")).toContain("Sitemap: https://www.bitechteam.org/sitemap-index.xml");
  });
});
