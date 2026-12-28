// Site extras from the admin: added pages (Pages → Add page), the announcement
// bar and business hours (Site settings). Feed validation (strict, and older
// feeds without these keys still pass), the slug rules, dates and hours.
import { describe, expect, it } from "vitest";
import { validateFeed } from "../../scripts/fetch-content.mjs";
import { COMMITTED_SETTINGS } from "./settings";
import { RESERVED_SLUGS, announcementFor, customPagesFrom, hoursRows, CUSTOM_PAGES, ANNOUNCEMENT, HOURS_ROWS } from "./site-extras";
import { CMS, type CmsCustomPage } from "./cms";

const base = { version: 1, publishId: 3, generatedAt: "2026-12-28T10:00:00Z", team: [], services: [], faqs: [], careers: [] };
const page = (over: Partial<CmsCustomPage> = {}): CmsCustomPage => ({
  slug: "our-approach",
  title: "Our approach",
  intro: "",
  sections: [
    { type: "text", heading: "", body: "We agree the plan first." },
    { type: "imageText", heading: "Image", body: "Beside the image.", image: { url: "https://res.cloudinary.com/x/image/upload/f_auto,q_auto/a.jpg", alt: "A photo", width: 800, height: 600 }, imageSide: "left" },
    { type: "cta", heading: "Ready?", body: "", button: { label: "Talk to us", href: "/contact" } },
    { type: "faq", heading: "", items: [{ question: "How long?", answer: "It depends on the scope." }] },
  ],
  seo: { title: "Our approach | BiTechTeam", description: "How we work.", noindex: false },
  ...over,
});

describe("feed: added pages and settings extras", () => {
  it("an older feed (no customPages, settings without announcement/hours) is valid and changes nothing", () => {
    const v = validateFeed({ ...base, settings: COMMITTED_SETTINGS });
    expect(v.problems).toEqual([]);
    expect(v.sections.customPages).toBeUndefined();
    expect(v.sections.settings.announcement).toBeUndefined();
    expect(validateFeed({ ...base, customPages: null }).problems).toEqual([]);
  });
  it("accepts added pages with every section type, the announcement and hours", () => {
    const v = validateFeed({
      ...base,
      customPages: [page()],
      settings: { ...COMMITTED_SETTINGS, announcement: { text: "Closed on 1 January.", link: { label: "Contact", href: "/contact" }, start: "2026-12-30", end: "" }, hours: { mode: "hours", days: [{ day: "mon", open: "09:00", close: "17:00" }], note: "" } },
    });
    expect(v.problems).toEqual([]);
    expect(v.sections.customPages[0].sections.map((s: { type: string }) => s.type)).toEqual(["text", "imageText", "cta", "faq"]);
  });
  it("is strict: bad slugs, unknown section types, long announcements, bad times and unknown keys fail", () => {
    const bad = (x: Record<string, unknown>) => validateFeed({ ...base, ...x }).problems.length > 0;
    expect(bad({ customPages: [page({ slug: "Our Approach" })] })).toBe(true);
    expect(bad({ customPages: [page({ sections: [{ type: "video", heading: "", body: "x" } as never] })] })).toBe(true);
    expect(bad({ customPages: [page({ sections: [] })] })).toBe(true);
    expect(bad({ customPages: [{ ...page(), extra: 1 }] })).toBe(true);
    expect(bad({ settings: { ...COMMITTED_SETTINGS, announcement: { text: "x".repeat(141), link: null, start: "", end: "" } } })).toBe(true);
    expect(bad({ settings: { ...COMMITTED_SETTINGS, announcement: { text: "Hi", link: { label: "Go", href: "javascript:alert(1)" }, start: "", end: "" } } })).toBe(true);
    expect(bad({ settings: { ...COMMITTED_SETTINGS, hours: { mode: "hours", days: [{ day: "mon", open: "9am", close: "17:00" }], note: "" } } })).toBe(true);
  });
});

describe("added pages", () => {
  it("are never built over the site's own pages or reserved paths, and a slug is used once", () => {
    for (const s of ["about", "services", "contact", "products", "blog", "admin", "api", "start-a-business", "faq"]) expect(RESERVED_SLUGS.has(s), s).toBe(true);
    const out = customPagesFrom([page({ slug: "about" }), page(), page({ title: "Dupe" })]);
    expect(out.map((p) => p.title)).toEqual(["Our approach"]);
    expect(customPagesFrom(null)).toEqual([]);
  });
});

describe("announcement bar", () => {
  const a = { text: "Closed on 1 January.", link: null, start: "", end: "" };
  const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
  it("shows while on; an ended one isn't built; one that hasn't started is built hidden", () => {
    expect(announcementFor(undefined)).toBeNull();
    expect(announcementFor(a, at("2026-12-28"))).toMatchObject({ text: a.text, upcoming: false });
    expect(announcementFor({ ...a, end: "2026-12-27" }, at("2026-12-28"))).toBeNull();
    expect(announcementFor({ ...a, end: "2026-12-28" }, at("2026-12-28"))).not.toBeNull();
    expect(announcementFor({ ...a, start: "2026-12-30" }, at("2026-12-28"))?.upcoming).toBe(true);
  });
});

describe("business hours", () => {
  it("groups consecutive days with the same hours, in weekday order; by appointment; nothing when unset", () => {
    expect(hoursRows(undefined)).toEqual([]);
    expect(hoursRows({ mode: "appointment", days: [], note: "" })).toEqual([{ days: "By appointment", time: "" }]);
    const days = (["fri", "mon", "tue", "wed", "thu"] as const).map((day) => ({ day, open: "09:00", close: "17:00" }));
    expect(hoursRows({ mode: "hours", days: [...days, { day: "sat", open: "10:00", close: "14:00" }], note: "" })).toEqual([
      { days: "Monday – Friday", time: "09:00 – 17:00" },
      { days: "Saturday", time: "10:00 – 14:00" },
    ]);
    expect(hoursRows({ mode: "hours", days: [{ day: "mon", open: "09:00", close: "17:00" }, { day: "wed", open: "09:00", close: "17:00" }], note: "" }).map((r) => r.days)).toEqual(["Monday", "Wednesday"]);
  });
  it("nothing is made up: the committed settings have no hours and no announcement, and no page is added", () => {
    expect("hours" in COMMITTED_SETTINGS).toBe(false);
    expect("announcement" in COMMITTED_SETTINGS).toBe(false);
    if (!CMS.settings && !CMS.customPages) {
      // A build from the committed content (no .cms/content.json): nothing extra.
      expect(CUSTOM_PAGES).toEqual([]);
      expect(ANNOUNCEMENT).toBeNull();
      expect(HOURS_ROWS).toEqual([]);
    }
  });
});
