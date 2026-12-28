// Page content: every section of every page, editable in the admin ("Pages").
// Each content module registers its page with definePage(key, meta, committed):
// the committed object is the fallback and the source of the page's spec
// (src/content/page-specs.json, which the admin and scripts/fetch-content.mjs
// use). A page published in the admin replaces the committed object as a
// whole, once the build has validated it against that spec.
import { CMS } from "./cms";

export type PageMeta = { label: string; path: string };
export const COMMITTED_PAGES: Record<string, PageMeta & { content: unknown }> = {};

/** Content published in the admin for `key` when the feed had a valid copy, else the committed content. */
export function definePage<T>(key: string, meta: PageMeta, committed: T): T {
  COMMITTED_PAGES[key] = { ...meta, content: committed };
  const fed = CMS.pages?.[key];
  return (fed ?? committed) as T;
}
