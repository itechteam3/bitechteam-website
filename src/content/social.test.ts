// Social links: one list, in order, every link opens in a new tab safely with
// an accessible label, and the retired Instagram account appears nowhere.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import SocialLinks from "../components/SocialLinks.astro";
import { BRAND_SLOGAN, SITE_TAGLINE } from "../config/site";
import { SOCIAL_LINKS } from "./social";

describe("social links", () => {
  it("renders every account in order as a new-tab link with a label", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(SocialLinks, { props: { tone: "dark" } });
    const links = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
    expect(links).toHaveLength(SOCIAL_LINKS.length);
    links.forEach((a, i) => {
      expect(a).toContain(`href="${SOCIAL_LINKS[i].href}"`);
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
      expect(a).toContain(`aria-label="BiTechTeam on ${SOCIAL_LINKS[i].label} (opens in a new tab)"`);
      expect(a).toMatch(/size-11/); // 44px tap target
    });
  });
  it("the old Instagram account is gone everywhere", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? files(p) : /\.(astro|ts|mjs|json|md)$/.test(n) && !n.endsWith(".test.ts") ? [p] : [];
      });
    for (const f of [...files("src"), "CONTENT-SOURCES.md", "README.md"]) expect(readFileSync(f, "utf8"), f).not.toContain("itechte4m");
  });
});

describe("taglines", () => {
  it("keeps the brand slogan and the hero description separate", () => {
    expect(BRAND_SLOGAN).toBe("Driven by Innovation. Built for Growth.");
    expect(SITE_TAGLINE).toBe("Digital solutions and business support that help you grow.");
    const footer = readFileSync("src/components/Footer.astro", "utf8");
    expect(footer).toContain("{BRAND_SLOGAN}");
    expect(footer).not.toMatch(/Tagline|SITE_TAGLINE/);
  });
});

import * as simpleIcons from "simple-icons";
import linkedin from "./linkedin-path.json";

describe("social icons are the official Simple Icons paths", () => {
  const expected: Record<string, string> = {
    X: simpleIcons.siX.path,
    Instagram: simpleIcons.siInstagram.path,
    Facebook: simpleIcons.siFacebook.path,
    TikTok: simpleIcons.siTiktok.path,
    LinkedIn: linkedin.path,
  };
  for (const [label, path] of Object.entries(expected)) {
    it(`${label} matches`, () => {
      expect(SOCIAL_LINKS.find((l) => l.label === label)?.icon.d).toBe(path);
    });
  }
  it("LinkedIn comes from simple-icons 13.21.0", () => {
    expect(linkedin.source).toBe("simple-icons@13.21.0");
  });
});
