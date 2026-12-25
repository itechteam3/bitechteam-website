// The footer never lists the same link twice: across its columns (Explore,
// What we do / Services, Resources / Legal) and the contact column, in both
// the desktop and phone layouts. Logo (home) and social icons are excluded.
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

  it("no href repeats within the rendered desktop footer or the phone footer", async () => {
    const html = await (await AstroContainer.create()).renderToString(Footer);
    // The component renders a desktop block and a phone block; check each on its own.
    const blocks = html.split(/<div[^>]*(?:lg:hidden|max-lg:hidden)[^>]*>/);
    const hrefsIn = (s: string) => [...s.matchAll(/<a[^>]*href="([^"]+)"[^>]*>/g)].map((m) => m[1]).filter((h) => h !== "/" && /^\//.test(h));
    expect(blocks.length).toBeGreaterThan(1);
    for (const b of blocks) expect(dupes(hrefsIn(b))).toEqual([]);
  });
});
