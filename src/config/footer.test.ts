// The footer never lists the same link twice: across its columns (Explore,
// What we do / Services, Resources / Legal) and the contact column, in the one
// footer used at every width. Logo (home) and social icons are excluded.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Footer from "../components/Footer.astro";
import { ENQUIRY_HREF, FOOTER } from "./site";

const dupes = (hrefs: string[]) => hrefs.filter((h, i) => hrefs.indexOf(h) !== i);

describe("footer links", () => {
  it("no href or label appears in more than one column (data)", () => {
    const links = [...FOOTER.explore, ...FOOTER.services, ...FOOTER.resources];
    expect(dupes([...links.map((l) => l.href), ENQUIRY_HREF])).toEqual([]);
    expect(dupes(links.map((l) => l.label.toLowerCase()))).toEqual([]);
    expect(FOOTER.explore.map((l) => l.href)).toContain("/careers");
    expect(FOOTER.resources.map((l) => l.href)).not.toContain("/careers");
  });

  it("renders one footer (no phone/desktop copies) and no href repeats in it", async () => {
    const html = await (await AstroContainer.create()).renderToString(Footer);
    const hrefsIn = (s: string) => [...s.matchAll(/<a[^>]*href="([^"]+)"[^>]*>/g)].map((m) => m[1]).filter((h) => h !== "/" && /^\//.test(h));
    expect(html).not.toMatch(/class="[^"]*(?:lg:hidden|max-lg:hidden)/);
    expect(dupes(hrefsIn(html))).toEqual([]);
    expect(html.split(FOOTER.contactHeading).length - 1).toBe(1);
  });
});
