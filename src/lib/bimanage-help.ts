// BiManage help articles, fetched at BUILD time from BiManage's public API
// (GET /api/support/faqs: published articles, newest order first; it accepts
// only ?category= and ?q=, so we fetch once and pick here).
// The API runs on a free Render instance that may cold-start: 60s timeout and
// one retry. If it still fails the pages show only a link to the BiManage help
// centre; there is deliberately no hard-coded copy of the answers.
export const BIMANAGE_APP_URL = "https://bimanage-frontend.vercel.app";
export const BIMANAGE_HELP_URL = `${BIMANAGE_APP_URL}/help`;
export const BIMANAGE_FAQ_URL = `${BIMANAGE_APP_URL}/faq`;
export const BIMANAGE_FAQ_API = "https://bimanage-backend.onrender.com/api/support/faqs";

export type HelpArticle = { slug: string; question: string; summary: string; category: string };

export const helpArticleUrl = (slug: string) => `${BIMANAGE_HELP_URL}/${encodeURIComponent(slug)}`;

/** Articles shown on /products/bimanage, in this order (missing ones are skipped). */
export const FEATURED_HELP_SLUGS = [
  "create-your-account",
  "how-plans-work",
  "business-dashboard",
  "create-your-store",
  "record-a-sale",
  "what-is-bisupplynet",
];

type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type FetchOptions = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  retries?: number;
  log?: (msg: string) => void;
};

const SLUG = /^[a-z0-9-]{1,100}$/;

function clean(data: unknown): HelpArticle[] {
  if (!Array.isArray(data)) throw new Error("response is not a list");
  return data
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
    .filter((f) => typeof f.slug === "string" && SLUG.test(f.slug) && typeof f.question === "string" && f.question.trim() !== "")
    .map((f) => ({
      slug: f.slug as string,
      question: (f.question as string).trim(),
      summary: typeof f.summary === "string" ? f.summary.trim() : "",
      category: typeof f.category === "string" ? f.category : "",
    }));
}

/** All published help articles, or null when the API cannot be reached. */
export async function fetchHelpArticles({
  fetchImpl = fetch as unknown as FetchLike,
  timeoutMs = 60_000,
  retries = 1,
  log = (m) => console.warn(m),
}: FetchOptions = {}): Promise<HelpArticle[] | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(BIMANAGE_FAQ_API, { signal: ctrl.signal, headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = clean(await res.json());
      if (list.length === 0) throw new Error("no articles");
      return list;
    } catch (err) {
      log(`[bimanage-help] attempt ${attempt + 1} failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  log("[bimanage-help] using the help centre link only");
  return null;
}

/** Up to `max` articles: the featured slugs first, in order. */
export function pickArticles(list: HelpArticle[] | null, slugs: string[] = FEATURED_HELP_SLUGS, max = 6): HelpArticle[] {
  if (!list) return [];
  const bySlug = new Map(list.map((a) => [a.slug, a]));
  return slugs.map((s) => bySlug.get(s)).filter((a): a is HelpArticle => !!a).slice(0, max);
}

/** Link for a BiManage question: its help article when it exists, otherwise the help centre. */
export function helpLink(list: HelpArticle[] | null, slug: string | null): { href: string; label: string } {
  if (slug && list?.some((a) => a.slug === slug)) return { href: helpArticleUrl(slug), label: "Read the answer in the BiManage help centre" };
  return { href: BIMANAGE_HELP_URL, label: "Visit the BiManage help centre" };
}

// One request per build, shared by every page that needs it.
let cached: Promise<HelpArticle[] | null> | undefined;
export const getHelpArticles = () => (cached ??= fetchHelpArticles());
