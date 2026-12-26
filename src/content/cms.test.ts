// Merging the admin's published content over the committed content: per
// section, keeping every site rule (Precious / Temilade never appear, careers
// hide after their closing date, the five service pages keep their templates).
import { describe, expect, it } from "vitest";
import { CMS, cloudinarySized, mergeFaqGroups, mergeJobs, mergeServices, mergeTeam } from "./cms";
import { COMMITTED_TEAM, TEAM, faqPage, openJobs } from "./company";
import { COMMITTED_SERVICE_LINES, SERVICE_LINES } from "./services";
import { markdownToHtml } from "../lib/markdown";

const allText = (v: unknown): string => JSON.stringify(v);

describe("without a feed (this test run), the committed content is used", () => {
  it("uses the committed values", () => {
    expect(CMS).toEqual({});
    expect(TEAM.map((t) => t.name)).toEqual(COMMITTED_TEAM.map((t) => t.name));
    expect(SERVICE_LINES).toEqual(COMMITTED_SERVICE_LINES);
    expect(openJobs()).toEqual([]);
  });
});

describe("team", () => {
  it("Precious Adeniyi and Temilade Adeniran Oluwatoyin never appear, committed or published", () => {
    expect(allText(TEAM)).not.toMatch(/precious|temilade/i);
    const merged = mergeTeam(COMMITTED_TEAM, [
      { name: "Precious Adeniyi", role: "X", photo: null, photoSlug: "" },
      { name: "Temilade Adeniran Oluwatoyin", role: "Y", photo: null, photoSlug: "" },
      { name: "Samuel Inyima", role: "Founder / CEO", photo: { url: "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/a.jpg", alt: "Samuel" }, photoSlug: "" },
    ]);
    expect(merged.map((m) => m.name)).toEqual(["Samuel Inyima"]);
    expect(merged[0]!.photoUrl).toMatch(/res\.cloudinary\.com/);
  });

  it("sizes Cloudinary photos", () => {
    expect(cloudinarySized("https://res.cloudinary.com/d/image/upload/f_auto,q_auto/v1/a.jpg", 300)).toBe("https://res.cloudinary.com/d/image/upload/f_auto,q_auto,c_fill,g_face,w_300,h_300/v1/a.jpg");
  });
});

describe("services", () => {
  it("published words replace the committed ones; the page template stays; order follows the admin", () => {
    const [a, b] = COMMITTED_SERVICE_LINES;
    const merged = mergeServices(COMMITTED_SERVICE_LINES, [
      { slug: b!.slug, title: "New name", number: "01", summary: "New summary", heroLead: "Desk", heroLeadPhone: "Phone", outcomes: [{ title: "O", titlePhone: "", body: "B", bodyPhone: "" }], scope: [{ title: "S", titlePhone: "Sp", body: "", bodyPhone: "" }], icon: "code", featured: true },
      { slug: "not-a-service", title: "x", number: "09", summary: "x", heroLead: "x", heroLeadPhone: "", outcomes: [], scope: [{ title: "x", titlePhone: "", body: "", bodyPhone: "" }], icon: "code", featured: false },
    ]);
    expect(merged).toHaveLength(COMMITTED_SERVICE_LINES.length);
    expect(merged[0]!.slug).toBe(b!.slug);
    expect(merged[0]!.name).toBe("New name");
    expect(merged[0]!.hero.lead).toEqual({ phone: "Phone", desktop: "Desk" });
    expect(merged[0]!.hero.title).toBe(b!.hero.title);
    expect(merged[0]!.process).toBe(b!.process);
    expect(merged[0]!.scope.cards).toEqual([{ title: { phone: "Sp", desktop: "S" }, body: undefined }]);
    expect(merged[0]!.scope.id).toBe(b!.scope.id);
    expect(merged[1]!.slug).toBe(a!.slug);
  });
});

describe("FAQs", () => {
  it("groups published questions; BiManage help links keep working; empty groups are hidden", () => {
    const merged = mergeFaqGroups(faqPage.groups, [
      { question: "Is there a free plan?", answer: "", category: "bimanage", help: "daily-credits" },
      { question: "Does it work on my phone?", answer: "", category: "bimanage", help: "home" },
    ]);
    expect(merged.map((g) => g.id)).toEqual(["bimanage"]);
    expect(merged[0]!.items).toEqual([
      { q: "Is there a free plan?", help: "daily-credits" },
      { q: "Does it work on my phone?", help: null },
    ]);
  });
});

describe("careers", () => {
  const job = { slug: "dev", title: "Dev", type: "Full time", location: "Lagos", summary: "S", description: "## Role", apply: { label: "Apply", href: "mailto:a@b.c" } };
  it("hides roles after their closing date (Lagos time)", () => {
    const now = new Date("2027-01-10T12:00:00Z");
    const r = mergeJobs([], [{ ...job, closingDate: "2027-01-10" }, { ...job, slug: "old", closingDate: "2027-01-09" }, { ...job, slug: "open", closingDate: "" }], now);
    expect(r.map((j) => j.slug)).toEqual(["dev", "open"]);
  });
  it("no published roles → the empty state", () => {
    expect(mergeJobs([], [])).toEqual([]);
  });
});

describe("markdown", () => {
  it("renders the safe subset and escapes HTML", () => {
    expect(markdownToHtml("## Hi\n\n- **a**\n- [b](https://x.y)\n\n<script>x</script>")).toBe('<h3>Hi</h3><ul><li><strong>a</strong></li><li><a href="https://x.y" rel="noopener noreferrer" target="_blank">b</a></li></ul><p>&lt;script&gt;x&lt;/script&gt;</p>');
    expect(markdownToHtml("[x](javascript:alert(1))")).not.toMatch(/href/);
  });
});
