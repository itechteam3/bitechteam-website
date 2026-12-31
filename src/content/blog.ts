// Blog posts (admin "Blog", CMS Phase 3). Posts come from the admin's content
// feed (scripts/fetch-content.mjs, section `posts`); nothing is committed here.
// The blog (/blog, post, category and tag pages, RSS, sitemap entries, the nav
// and footer links) is built only once BLOG_MIN_POSTS posts are live. Below
// that, no blog page is generated and no link points to it.
//
// Scheduled posts: the admin sends only posts whose publishAt has passed, and
// this file filters again at build time, so a post never appears before its
// time even if the feed is older or a clock is off.
import { CMS, type CmsPost } from "./cms";

export type Post = CmsPost;

/** The blog shows only with at least this many live posts. */
export const BLOG_MIN_POSTS = 3;
/** Posts per /blog page (pagination beyond this). */
export const BLOG_PAGE_SIZE = 12;
/** Slugs that would clash with blog routes; such posts are skipped. */
export const RESERVED_SLUGS = ["page", "category", "tag", "rss"];

/** True only for local layout-check / screenshot builds (CONTENT_PREVIEW=1). Never set in production. */
export const contentPreview = () => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CONTENT_PREVIEW === "1";

const sampleBody = (n: number) =>
  [
    `This is sample post ${n}, used only to check the blog layout in a local build.`,
    `## Sample heading ${n}`,
    `Sample paragraph ${n} with **bold text**, *italic text*, \`inline code\` and [a link to the contact page](/contact).`,
    `- Sample list item ${n}a\n- Sample list item ${n}b`,
    `> Sample quote ${n}: replaced by a published article.`,
  ].join("\n\n");

/** CONTENT_PREVIEW=1 only: three clearly marked sample posts (local builds; never in production). */
const PREVIEW_POSTS: Post[] = [1, 2, 3].map((n) => ({
  slug: `sample-post-${n}`,
  title: `[Sample post ${n}] Layout check article`,
  summary: `Sample summary ${n}: shown only in local preview builds.`,
  body: sampleBody(n),
  cover: { url: "/images/bimanage/dashboard-desktop-1200.webp", alt: `Sample cover image ${n}`, width: 1200, height: 750 },
  category: n === 3 ? { slug: "sample-guides", name: "Sample guides" } : { slug: "sample-news", name: "Sample news" },
  tags: [{ slug: "sample-tag", name: "Sample tag" }, ...(n === 1 ? [{ slug: "sample-extra", name: "Sample extra" }] : [])],
  author: { name: "Sample Author", photoUrl: null },
  publishAt: `2026-12-0${n}T09:00:00.000Z`,
  updatedAt: `2026-12-0${n}T09:00:00.000Z`,
  seo: { title: "", description: "", image: null },
}));

/** The posts this build may use, before the time filter. */
export const sourcePosts = (): Post[] => (contentPreview() ? PREVIEW_POSTS : (CMS.posts ?? []));

/** Live posts: publishAt passed (at `now`), not a reserved slug, newest first. */
export function visiblePosts(posts: Post[], now: Date = new Date()): Post[] {
  const t = now.getTime();
  return posts
    .filter((p) => Number.isFinite(Date.parse(p.publishAt)) && Date.parse(p.publishAt) <= t && !RESERVED_SLUGS.includes(p.slug))
    .sort((a, b) => Date.parse(b.publishAt) - Date.parse(a.publishAt));
}

/** The live posts of this build (filtered at build time). */
export const publishedPosts = (posts: Post[] = sourcePosts(), now: Date = new Date()) => visiblePosts(posts, now);

/** True when the blog may be shown: at least BLOG_MIN_POSTS live posts. */
export const blogVisible = (posts: Post[] = publishedPosts()) => posts.length >= BLOG_MIN_POSTS;

/** Static paths for /blog/[slug]; none while the blog is hidden. */
export const blogPostPaths = (posts: Post[] = publishedPosts()) => (blogVisible(posts) ? posts.map((post) => ({ params: { slug: post.slug }, props: { post } })) : []);

/** /blog, /blog/page/2, …: params.page is undefined or "page/N". None while hidden. */
export function blogListPaths(posts: Post[] = publishedPosts(), size = BLOG_PAGE_SIZE) {
  if (!blogVisible(posts)) return [];
  const total = Math.max(1, Math.ceil(posts.length / size));
  return Array.from({ length: total }, (_, i) => ({ params: { page: i === 0 ? undefined : `page/${i + 1}` }, props: { n: i + 1, total, posts: posts.slice(i * size, (i + 1) * size) } }));
}
export const listHref = (n: number) => (n <= 1 ? "/blog" : `/blog/page/${n}`);

export type Term = { slug: string; name: string; posts: Post[] };
function termsOf(posts: Post[], pick: (p: Post) => { slug: string; name: string }[]): Term[] {
  const map = new Map<string, Term>();
  for (const p of posts)
    for (const t of pick(p)) {
      if (!map.has(t.slug)) map.set(t.slug, { slug: t.slug, name: t.name, posts: [] });
      map.get(t.slug)!.posts.push(p);
    }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export const categoriesOf = (posts: Post[] = publishedPosts()) => termsOf(posts, (p) => [p.category]);
export const tagsOf = (posts: Post[] = publishedPosts()) => termsOf(posts, (p) => p.tags);
export const categoryPaths = (posts: Post[] = publishedPosts()) => (blogVisible(posts) ? categoriesOf(posts).map((t) => ({ params: { category: t.slug }, props: { term: t } })) : []);
export const tagPaths = (posts: Post[] = publishedPosts()) => (blogVisible(posts) ? tagsOf(posts).map((t) => ({ params: { tag: t.slug }, props: { term: t } })) : []);

/** "1 December 2026" (Lagos time). */
export const postDate = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
/** Initials for an author without a photo. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

const xml = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const abs = (site: string, path: string) => new URL(path, site).href;

export const blogPage = {
  hero: {
    eyebrow: "Blog / Insights",
    title: "Ideas for building and growing",
    lead: "Practical guides, startup roadmaps and news for business owners and growing teams.",
  },
  featured: { heading: "Latest articles", lead: "Guides and news from the BiTechTeam team." },
  topics: { heading: "Browse topics", lead: "Articles are grouped by topic." },
};

/** RSS 2.0 feed of the live posts (newest 20), absolute links. */
export function rssXml(posts: Post[], site: string, now: Date = new Date()): string {
  const items = visiblePosts(posts, now)
    .slice(0, 20)
    .map((p) => {
      const url = abs(site, `/blog/${p.slug}`);
      return `<item><title>${xml(p.title)}</title><link>${xml(url)}</link><guid isPermaLink="true">${xml(url)}</guid><pubDate>${new Date(p.publishAt).toUTCString()}</pubDate><description>${xml(p.summary)}</description><category>${xml(p.category.name)}</category></item>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>BiTechTeam blog</title><link>${xml(abs(site, "/blog"))}</link><atom:link href="${xml(abs(site, "/blog/rss.xml"))}" rel="self" type="application/rss+xml"/><description>${xml(blogPage.hero.lead)}</description><language>en-NG</language>${items}</channel></rss>\n`;
}
