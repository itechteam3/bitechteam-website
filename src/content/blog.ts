// Blog posts. The blog is built but stays hidden (no /blog pages, no links)
// until BLOG.enabled is true AND at least BLOG.minPosts posts are published.
// The admin (a later PR) will supply posts in this shape.

export type Post = {
  slug: string;
  title: string;
  summary: string;
  /** One of BLOG_TOPICS[].id. */
  topic: string;
  /** ISO date, e.g. "2027-01-15". */
  date: string;
  published: boolean;
  /** Paragraphs of the article. */
  body: string[];
};

export const BLOG = {
  /** Switch for the blog as a whole. Even when true, it needs minPosts published posts. */
  enabled: true,
  minPosts: 3,
};

export const BLOG_TOPICS = [
  { id: "business-set-up", title: "Business set up", body: "Planning and practical start up guides." },
  { id: "digital-products", title: "Digital products", body: "Web, software and business tools." },
  { id: "growth-and-marketing", title: "Growth and marketing", body: "Brand, content and customer growth." },
];

/** Real posts. Empty until the team publishes articles. */
export const POSTS: Post[] = [];

/**
 * Layout-check preview only (CONTENT_PREVIEW=1 at build time): three clearly
 * marked sample posts so the list and article templates can be checked. Never
 * set this in production.
 */
const PREVIEW_POSTS: Post[] = [1, 2, 3].map((n) => ({
  slug: `preview-post-${n}`,
  title: `[Preview post ${n}]`,
  summary: "[Preview summary: replaced by a published article]",
  topic: BLOG_TOPICS[(n - 1) % 3].id,
  date: `2027-01-0${n}`,
  published: true,
  body: ["[Preview paragraph: replaced by a published article]", "[Preview paragraph: replaced by a published article]"],
}));

/** True only for layout-check preview builds (CONTENT_PREVIEW=1). */
export const contentPreview = () => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CONTENT_PREVIEW === "1";

export const publishedPosts = (posts: Post[] = contentPreview() ? PREVIEW_POSTS : POSTS) =>
  posts.filter((p) => p.published).sort((a, b) => b.date.localeCompare(a.date));

/** True when the blog may be shown: switched on and at least minPosts published posts. */
export const blogVisible = (posts: Post[] = publishedPosts(), cfg = BLOG) => cfg.enabled && posts.filter((p) => p.published).length >= cfg.minPosts;

/** Static paths for /blog/[slug]; none while the blog is hidden. */
export const blogPostPaths = (posts: Post[] = publishedPosts(), cfg = BLOG) =>
  blogVisible(posts, cfg) ? posts.filter((p) => p.published).map((post) => ({ params: { slug: post.slug }, props: { post } })) : [];

export const blogPage = {
  hero: {
    eyebrow: "Blog / Insights",
    title: "Ideas for building and growing",
    lead: "Practical guides, startup roadmaps and news for business owners and growing teams.",
  },
  featured: { heading: "Latest articles", lead: "Guides and news from the BiTechTeam team." },
  topics: { heading: "Browse topics", lead: "Articles are grouped by topic." },
};
