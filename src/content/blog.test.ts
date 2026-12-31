// CMS Phase 3 blog: post schema (feed), scheduled-time filter, visibility,
// pagination, categories and tags, RSS, nav/footer links, markdown safety.
import { describe, expect, it } from "vitest";
import { OPTIONAL_SECTIONS, POST_SCHEMA, validateFeed } from "../../scripts/fetch-content.mjs";
import { withBlogLink } from "../config/site";
import { blogMarkdownToHtml, readingMinutes } from "../lib/blog-markdown";
import { article } from "../lib/seo/jsonld";
import * as blog from "./blog";

const NOW = new Date("2026-12-28T12:00:00Z");
const post = (n: number, extra: Partial<blog.Post> = {}): blog.Post => ({
  slug: `post-${n}`,
  title: `Post ${n}`,
  summary: `Summary ${n}.`,
  body: `Body ${n}.`,
  cover: { url: `https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/c${n}.jpg`, alt: `Cover ${n}`, width: 1200, height: 630 },
  category: { slug: n % 2 ? "guides" : "news", name: n % 2 ? "Guides" : "News" },
  tags: [{ slug: "startups", name: "Startups" }],
  author: { name: "Ada Obi", photoUrl: null },
  publishAt: new Date(Date.UTC(2026, 11, n, 9)).toISOString(),
  updatedAt: new Date(Date.UTC(2026, 11, n, 9)).toISOString(),
  seo: { title: "", description: "", image: null },
  ...extra,
});

describe("post schema (feed section `posts`)", () => {
  it("accepts a valid post and a feed with posts", () => {
    expect(POST_SCHEMA.safeParse(post(1)).success).toBe(true);
    const v = validateFeed({ version: 1, publishId: 3, generatedAt: NOW.toISOString(), team: [], services: [], faqs: [], careers: [], posts: [post(1), post(2)] });
    expect(v.problems).toEqual([]);
    expect(v.sections.posts).toHaveLength(2);
  });
  it("treats a missing or null posts field as no section (older admin)", () => {
    const v = validateFeed({ version: 1, publishId: 3, generatedAt: NOW.toISOString(), team: [], services: [], faqs: [], careers: [], posts: null });
    expect(v.problems).toEqual([]);
    expect(v.sections.posts).toBeUndefined();
    expect(OPTIONAL_SECTIONS.posts).toBeDefined();
  });
  it("is strict: unknown fields, emails, bad slugs, non-Cloudinary images and bad dates are refused", () => {
    expect(POST_SCHEMA.safeParse({ ...post(1), extra: 1 }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), author: { name: "A", photoUrl: null, email: "a@b.co" } }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), slug: "Bad Slug" }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), cover: { ...post(1).cover, url: "https://evil.example/x.jpg" } }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), cover: { ...post(1).cover, alt: "" } }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), publishAt: "tomorrow" }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), tags: Array.from({ length: 11 }, (_, i) => ({ slug: `t${i}`, name: `T${i}` })) }).success).toBe(false);
    expect(POST_SCHEMA.safeParse({ ...post(1), title: "" }).success).toBe(false);
  });
  it("an invalid post makes the posts section invalid (reported, not silently dropped)", () => {
    const v = validateFeed({ version: 1, publishId: 3, generatedAt: NOW.toISOString(), team: [], services: [], faqs: [], careers: [], posts: [{ ...post(1), body: "" }] });
    expect(v.problems.join()).toMatch(/^posts:/);
  });
});

describe("scheduled-time filter", () => {
  it("keeps only posts whose publishAt has passed at build time, newest first", () => {
    const future = post(9, { slug: "future", publishAt: "2026-12-28T12:00:01Z" });
    const exactly = post(8, { slug: "exactly", publishAt: "2026-12-28T12:00:00Z" });
    const out = blog.visiblePosts([post(1), future, exactly, post(3)], NOW);
    expect(out.map((p) => p.slug)).toEqual(["exactly", "post-3", "post-1"]);
    expect(blog.visiblePosts([future], new Date("2026-12-28T12:00:02Z")).map((p) => p.slug)).toEqual(["future"]);
  });
  it("skips reserved slugs and unparseable dates", () => {
    expect(blog.visiblePosts([post(1, { slug: "page" }), post(2, { publishAt: "x" })], NOW)).toEqual([]);
  });
});

describe("visibility and pages", () => {
  const live = (n: number) => blog.publishedPosts(Array.from({ length: n }, (_, i) => post(i + 1)), NOW);
  it("hidden at 0, 1 and 2 live posts: no list, post, category, tag or RSS paths", () => {
    for (const n of [0, 1, 2]) {
      const posts = live(n);
      expect(blog.blogVisible(posts)).toBe(false);
      expect(blog.blogListPaths(posts)).toEqual([]);
      expect(blog.blogPostPaths(posts)).toEqual([]);
      expect(blog.categoryPaths(posts)).toEqual([]);
      expect(blog.tagPaths(posts)).toEqual([]);
    }
  });
  it(`shown at ${blog.BLOG_MIN_POSTS} live posts`, () => {
    const posts = live(3);
    expect(blog.blogVisible(posts)).toBe(true);
    expect(blog.blogListPaths(posts)).toHaveLength(1);
    expect(blog.categoryPaths(posts).map((p) => p.params.category)).toEqual(["guides", "news"]);
    expect(blog.tagPaths(posts).map((p) => p.params.tag)).toEqual(["startups"]);
  });
  it("paginates beyond 12 posts", () => {
    const paths = blog.blogListPaths(live(13).concat(live(13).map((p) => ({ ...p, slug: `${p.slug}-b` }))));
    expect(paths.map((p) => p.params.page)).toEqual([undefined, "page/2", "page/3"]);
    expect(paths[0].props.posts).toHaveLength(12);
    expect(paths[2].props.posts).toHaveLength(2);
    expect(blog.listHref(1)).toBe("/blog");
    expect(blog.listHref(3)).toBe("/blog/page/3");
  });
});

describe("nav and footer links", () => {
  const nav = [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ];
  it("adds Blog before Contact in the nav, and at the end of a footer column, only when visible", () => {
    expect(withBlogLink(nav, "nav", false)).toEqual(nav);
    expect(withBlogLink(nav, "nav", true).map((l) => l.href)).toEqual(["/about", "/blog", "/contact"]);
    expect(withBlogLink(nav, "footer", true).map((l) => l.href)).toEqual(["/about", "/contact", "/blog"]);
    expect(withBlogLink([...nav, { label: "Blog", href: "/blog" }], "nav", true)).toHaveLength(3);
  });
});

describe("RSS", () => {
  it("lists only live posts with absolute links and escaped text", () => {
    const xml = blog.rssXml([post(1, { title: `Tips & <tricks> "now"` }), post(2, { slug: "later", publishAt: "2027-01-01T00:00:00Z" })], "https://www.bitechteam.org", NOW);
    expect(xml).toMatch(/^<\?xml version="1.0"/);
    expect(xml).toContain("<link>https://www.bitechteam.org/blog/post-1</link>");
    expect(xml).toContain("Tips &amp; &lt;tricks&gt; &quot;now&quot;");
    expect(xml).not.toContain("<tricks>");
    expect(xml).not.toContain("/blog/later");
    expect(xml).toContain('href="https://www.bitechteam.org/blog/rss.xml"');
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });
});

describe("article structured data", () => {
  it("names the author only and uses absolute URLs", () => {
    const d = article({ path: "/blog/post-1", headline: "H", description: "D", image: "https://res.cloudinary.com/x.jpg", datePublished: "2026-12-01T09:00:00Z", dateModified: "2026-12-02T09:00:00Z", author: "Ada Obi", section: "Guides", keywords: ["Startups"] });
    expect(d["@type"]).toBe("BlogPosting");
    expect(d.author).toEqual({ "@type": "Person", name: "Ada Obi" });
    expect(JSON.stringify(d)).not.toMatch(/@[a-z]+\.[a-z]/);
    expect(d.mainEntityOfPage).toEqual({ "@type": "WebPage", "@id": "https://www.bitechteam.org/blog/post-1" });
  });
});

describe("blog markdown (sanitised)", () => {
  it("renders the supported subset", () => {
    const html = blogMarkdownToHtml("## Head\n\nA **b** and *i* and `x<y` [c](/contact) [d](https://e.com)\n\n- one\n- two\n\n1. first\n\n> quoted\n\n```\n<b>code</b>\n```");
    expect(html).toContain("<h2>Head</h2>");
    expect(html).toContain("<strong>b</strong>");
    expect(html).toContain("<em>i</em>");
    expect(html).toContain("<code>x&lt;y</code>");
    expect(html).toContain('<a href="/contact">c</a>');
    expect(html).toContain('<a href="https://e.com" rel="noopener noreferrer" target="_blank">d</a>');
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<ol><li>first</li></ol>");
    expect(html).toContain("<blockquote><p>quoted</p></blockquote>");
    expect(html).toContain("<pre><code>&lt;b&gt;code&lt;/b&gt;</code></pre>");
  });
  it("never lets raw HTML, scripts or unsafe links through", () => {
    const evil = [
      "<script>alert(1)</script>",
      '<img src=x onerror="alert(1)">',
      "[x](javascript:alert(1))",
      "[x](data:text/html;base64,AAAA)",
      "[x](//evil.example)",
      "[x](http://plain.example)",
      '[x](https://e.com" onmouseover="alert(1))',
      "![img](https://e.com/a.png)",
      "<iframe src=https://e.com></iframe>",
      "`<script>`",
    ].join("\n\n");
    const html = blogMarkdownToHtml(evil);
    expect(html).not.toMatch(/<script|<img|<iframe|<[^>]*\son\w+=|href="javascript|href="data|href="\/\/|href="http:/i);
    expect(html.match(/<a /g) ?? []).toHaveLength(0);
    expect(html).toContain("&lt;script&gt;");
  });
  it("reading time is at least a minute", () => {
    expect(readingMinutes("short")).toBe(1);
    expect(readingMinutes(Array(1000).fill("word").join(" "))).toBe(5);
  });
});
