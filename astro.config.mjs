// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// Kept out of sitemap.xml: the 404 page, the enquiry thanks page and the blog
// while it is hidden, the newsletter confirmation pages and /blog/page/N (noindex) (it is not built then, but stay safe if it is half-enabled).
import { blogVisible } from "./src/content/blog.ts";
import { workVisible } from "./src/content/work.ts";
// Pages added in the admin with "hide from search engines" ticked (from the fetched feed).
import { existsSync, readFileSync } from "node:fs";
const fed = existsSync(".cms/content.json") ? (JSON.parse(readFileSync(".cms/content.json", "utf8")).sections ?? {}) : {};
const hiddenAdded = (fed.customPages ?? []).filter((/** @type {any} */ p) => p.seo?.noindex).map((/** @type {any} */ p) => new RegExp(`/${p.slug}/?$`));
const EXCLUDE = [/\/404\/?$/, /\/newsletter(\/|$)/, /\/blog\/page\//, /\/contact\/thanks\/?$/, /\/review\/thanks\/?$/, /\/start-a-business\/thanks\/?$/, ...(blogVisible() ? [] : [/\/blog(\/|$)/]), ...(workVisible() ? [] : [/\/work(\/|$)/]), ...hiddenAdded];

// Static site. Deployed on Vercel (framework preset: Astro, output: dist/).
export default defineConfig({
  site: "https://www.bitechteam.org",
  output: "static",
  integrations: [
    sitemap({
      filter: (page) => !EXCLUDE.some((re) => re.test(page)),
      // Match the canonical URLs (no trailing slash except the home page).
      serialize: (item) => ({ ...item, url: item.url.replace(/(.)\/$/, "$1") }),
    }),
  ],
  trailingSlash: "ignore",
  build: { format: "directory" },
  server: { port: 4321 },
  vite: {
    // Cast: @tailwindcss/vite is typed against a newer Vite than Astro 5 bundles.
    plugins: [/** @type {any} */ (tailwindcss())],
  },
});
