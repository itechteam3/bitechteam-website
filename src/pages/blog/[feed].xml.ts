// /blog/rss.xml: RSS 2.0 of the live posts. Only built while the blog is visible.
import type { APIRoute } from "astro";
import { SITE_URL } from "../../config/site";
import { blogVisible, publishedPosts, rssXml } from "../../content/blog";

export function getStaticPaths() {
  return blogVisible() ? [{ params: { feed: "rss" } }] : [];
}

export const GET: APIRoute = () => new Response(rssXml(publishedPosts(), SITE_URL), { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
