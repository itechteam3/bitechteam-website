// Content published in the admin (fetched at build time by
// scripts/fetch-content.mjs into .cms/content.json). Each section replaces
// the committed value in src/content/*.ts only when the feed had a valid copy
// of it; otherwise the committed value is used (per section).
// The merge functions are pure so they can be tested without a build.
import type { Text } from "./types";

export type CmsCard = { title: string; titlePhone: string; body: string; bodyPhone: string };
export type CmsTeam = { name: string; role: string; photo: { url: string; alt: string } | null; photoSlug: string };
export type CmsService = { slug: string; title: string; number: string; summary: string; heroLead: string; heroLeadPhone: string; outcomes: CmsCard[]; scope: CmsCard[]; icon: string; featured: boolean };
export type CmsFaq = { question: string; answer: string; category: "services" | "bimanage"; help: string };
export type CmsJob = { slug: string; title: string; type: string; location: string; summary: string; description: string; apply: { label: string; href: string }; closingDate: string };
export type CmsSeo = { title: string; description: string; image: { url: string; width: number; height: number; alt: string } | null; noindex: boolean };
export type CmsRedirect = { from: string; to: string; status: 301 | 302 };
export type CmsCaseStudy = { slug: string; client: string; title: string; summary: string; challenge: string; approach: string; outcome: string; images: { url: string; alt: string; width: number; height: number }[]; services: string[]; link: string };
export type CmsProduct = {
  slug: string;
  name: string;
  status: "live" | "beta" | "coming-soon";
  featuredOnHome: boolean;
  description: string;
  url: string;
  visitLabel: string;
  links: { label: string; href: string }[];
  claims: { tag: string; title: string; body: string }[];
  screenshots: { url: string; alt: string; width: number; height: number; demoData: boolean }[];
  page: Record<string, unknown>;
};
export type CmsSettings = {
  legalName: string;
  slogan: string;
  email: string;
  phone: { display: string; tel: string; whatsapp: string };
  location: string;
  cacLine: string;
  enquiryLabel: string;
  socials: { label: string; handle: string; href: string; icon: string }[];
  nav: { label: string; href: string }[];
  /** Phone menu: which button comes first under the links (default "talk-first": Talk to us, then Start a Business at the bottom). */
  phoneMenuButtons?: "talk-first" | "start-first";
  footer: { columns: { heading: string; links: { label: string; href: string }[] }[]; contactHeading: string; contactCopy: string; whatsappLabel: string };
  /** Site extras: only in the feed when switched on / set in the admin. */
  announcement?: CmsAnnouncement;
  hours?: CmsHours;
};
export type CmsAnnouncement = { text: string; link: { label: string; href: string } | null; start: string; end: string };
export type CmsHours = { mode: "hours" | "appointment"; days: { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; open: string; close: string }[]; note: string };
export type CmsSection =
  | { type: "text"; heading: string; body: string }
  | { type: "imageText"; heading: string; body: string; image: { url: string; alt: string; width: number; height: number }; imageSide: "left" | "right" }
  | { type: "cta"; heading: string; body: string; button: { label: string; href: string } }
  | { type: "faq"; heading: string; items: { question: string; answer: string }[] };
/** A page added in the admin (Pages → Add page), rendered at /slug. */
export type CmsCustomPage = { slug: string; title: string; intro: string; sections: CmsSection[]; seo: { title: string; description: string; noindex: boolean } };
/** Phase 3: a blog post (admin "Blog"). The admin sends only posts whose publishAt has passed; the site filters again at build time. Never an author email. */
export type CmsImage = { url: string; alt: string; width: number; height: number };
export type CmsPost = {
  slug: string;
  title: string;
  summary: string;
  /** Markdown subset (src/lib/blog-markdown.ts). */
  body: string;
  cover: CmsImage;
  category: { slug: string; name: string };
  tags: { slug: string; name: string }[];
  author: { name: string; photoUrl: string | null };
  /** ISO date-time. */
  publishAt: string;
  updatedAt: string;
  seo: { title: string; description: string; image: CmsImage | null };
};
/** Phase 2 sections are null (or absent) until that content type is imported into the admin: the committed content is used. */
export type CmsSections = Partial<{
  team: CmsTeam[];
  services: CmsService[];
  faqs: CmsFaq[];
  careers: CmsJob[];
  pages: Record<string, unknown> | null;
  seo: Record<string, CmsSeo> | null;
  redirects: CmsRedirect[] | null;
  caseStudies: CmsCaseStudy[];
  products: CmsProduct[] | null;
  settings: CmsSettings | null;
  customPages: CmsCustomPage[] | null;
  posts: CmsPost[] | null;
}>;

/** Never on the website (decision 2026-12-08), whatever the feed says. */
export const NOT_TEAM = [/precious\s+adeniyi/i, /temilade/i];

const files = import.meta.glob<{ default: { publishId: number; sections: CmsSections } }>("../../.cms/content.json", { eager: true });
const loaded = Object.values(files)[0]?.default;
/** The sections fetched for this build ({} when the build uses the committed content). */
export const CMS: CmsSections = loaded?.sections ?? {};

/** A phone/desktop pair, or one string when they're the same. */
export const textOf = (desktop: string, phone?: string): Text => (phone && phone !== desktop ? { phone, desktop } : desktop);
export const cardOf = (c: CmsCard) => ({ title: textOf(c.title, c.titlePhone), body: c.body ? textOf(c.body, c.bodyPhone) : undefined });

/** Today in Lagos (UTC+1) as YYYY-MM-DD. */
export const lagosToday = (now = new Date()) => new Date(now.getTime() + 3600e3).toISOString().slice(0, 10);

/** Cloudinary photo at a fixed square size (the URL already has f_auto,q_auto). */
export const cloudinarySized = (url: string, px: number) => url.replace("/image/upload/f_auto,q_auto/", `/image/upload/f_auto,q_auto,c_fill,g_face,w_${px},h_${px}/`);

export type TeamLike = { name: string; role: string; photo: string; photoUrl?: string; photoAlt?: string };
export function mergeTeam<T extends TeamLike>(committed: T[], feed: CmsTeam[] | undefined): TeamLike[] {
  const list: TeamLike[] = feed ? feed.map((m) => ({ name: m.name, role: m.role, photo: m.photoSlug, photoUrl: m.photo?.url, photoAlt: m.photo?.alt })) : committed;
  return list.filter((m) => !NOT_TEAM.some((re) => re.test(m.name)));
}

type ServiceLike = { slug: string; name: string; number: string; summary: string; hero: { lead: Text }; outcomes: { cards: unknown[] }; scope: { cards: unknown[] } };
export function mergeServices<T extends ServiceLike>(committed: T[], feed: CmsService[] | undefined): T[] {
  if (!feed) return committed;
  const out: T[] = [];
  for (const f of feed) {
    const base = committed.find((s) => s.slug === f.slug);
    if (!base) continue; // the five service lines are fixed; their page templates live here
    out.push({ ...base, name: f.title, number: f.number, summary: f.summary, hero: { ...base.hero, lead: textOf(f.heroLead, f.heroLeadPhone) }, outcomes: { ...base.outcomes, cards: f.outcomes.map(cardOf) }, scope: { ...base.scope, cards: f.scope.map(cardOf) } });
  }
  for (const s of committed) if (!out.some((o) => o.slug === s.slug)) out.push(s);
  return out;
}

type FaqItem = { q: string; a: string } | { q: string; a: { placeholder: string } } | { q: string; help: string | null };
type FaqGroup = { id: string; heading: string; lead: string; items: FaqItem[] };
export function mergeFaqGroups<G extends FaqGroup>(committed: G[], feed: CmsFaq[] | undefined): G[] {
  if (!feed) return committed;
  return committed
    .map((g) => ({ ...g, items: feed.filter((f) => f.category === g.id).map((f): FaqItem => (f.category === "bimanage" && f.help ? { q: f.question, help: f.help === "home" ? null : f.help } : { q: f.question, a: f.answer })) }))
    .filter((g) => g.items.length > 0);
}

export type JobLike = { slug: string; title: string; type: string; location: string; summary: string; responsibilities: string[]; requirements: string[]; apply: { label: string; href: string }; description?: string; closingDate?: string };
export function mergeJobs(committed: JobLike[], feed: CmsJob[] | undefined, now = new Date()): JobLike[] {
  const list: JobLike[] = feed ? feed.map((j) => ({ ...j, responsibilities: [], requirements: [] })) : committed;
  const today = lagosToday(now);
  return list.filter((j) => !j.closingDate || j.closingDate >= today);
}
