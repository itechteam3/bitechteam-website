// Site extras from the admin (Dec 2026):
//   - Pages added in "Pages → Add page" (rendered at /slug by src/pages/[slug].astro,
//     listed in the sitemap unless "hide from search engines" is ticked).
//     Nav/footer links are optional: add them in Site settings.
//   - The announcement bar (Site settings): site-wide, dismissible, optional dates.
//   - Business hours (Site settings): shown on Contact and in the footer only when set.
// Nothing here has a committed fallback: no added pages, no announcement and
// no hours are known today, so none are shown until published in the admin.
import { CMS, lagosToday, type CmsAnnouncement, type CmsCustomPage, type CmsHours } from "./cms";
import { SETTINGS } from "./settings";
import { ALWAYS_BUILT } from "./all-pages";

/** First path segments the website already uses (pages, folders, files) or reserves. */
export const RESERVED_SLUGS = new Set([
  ...ALWAYS_BUILT.map((r) => r.split("/")[1]).filter(Boolean),
  ...["admin", "api", "products", "careers", "work", "blog", "newsletter", "reviews", "review", "services", "images", "fonts", "_astro", "_vercel", "404", "500", "index", "sitemap", "sitemap-index", "sitemap-0", "robots", "rss", "feed", "search", "home", "page", "pages", "redirects", "content-version"],
]);

/** Added pages this build renders: valid, unique slugs that don't clash with the site's own pages. */
export function customPagesFrom(list: CmsCustomPage[] | null | undefined): CmsCustomPage[] {
  const seen = new Set<string>();
  return (list ?? []).filter((p) => {
    if (RESERVED_SLUGS.has(p.slug) || seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
}
export const CUSTOM_PAGES = customPagesFrom(CMS.customPages);

/** The announcement to render at build time: null when off or already over (Lagos date). Not-yet-started ones render hidden and are revealed in the browser on their start date. */
export function announcementFor(a: CmsAnnouncement | undefined, now = new Date()): (CmsAnnouncement & { upcoming: boolean }) | null {
  if (!a || !a.text) return null;
  const today = lagosToday(now);
  if (a.end && a.end < today) return null;
  return { ...a, upcoming: Boolean(a.start && a.start > today) };
}
export const ANNOUNCEMENT = announcementFor(SETTINGS.announcement);

const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" } as const;
const ORDER = Object.keys(DAY_NAMES) as Array<keyof typeof DAY_NAMES>;

/** Opening hours as display rows; consecutive days with the same hours are grouped ("Monday – Friday"). [] when not set. */
export function hoursRows(h: CmsHours | undefined): Array<{ days: string; time: string }> {
  if (!h) return [];
  if (h.mode === "appointment") return [{ days: "By appointment", time: "" }];
  const days = [...h.days].sort((a, b) => ORDER.indexOf(a.day) - ORDER.indexOf(b.day));
  const rows: Array<{ from: keyof typeof DAY_NAMES; to: keyof typeof DAY_NAMES; time: string }> = [];
  for (const d of days) {
    const time = `${d.open} – ${d.close}`;
    const last = rows.at(-1);
    if (last && last.time === time && ORDER.indexOf(d.day) === ORDER.indexOf(last.to) + 1) last.to = d.day;
    else rows.push({ from: d.day, to: d.day, time });
  }
  return rows.map((r) => ({ days: r.from === r.to ? DAY_NAMES[r.from] : `${DAY_NAMES[r.from]} – ${DAY_NAMES[r.to]}`, time: r.time }));
}
export const HOURS = SETTINGS.hours;
export const HOURS_ROWS = hoursRows(HOURS);
