// GET /api/go?p=/old-path — reached only through vercel.json's last rewrite,
// i.e. for paths that are NOT files of the built site (Vercel serves files
// first). Answers with the redirect from the published list (/redirects.json,
// written by the build from the admin's "Redirects"), as a real 301/302, or
// with the site's 404 page and status 404. See src/lib/redirects.mjs.
import { findRedirect, normalizePath } from "../src/lib/redirects.mjs";

const SITE = "https://www.bitechteam.org";
const OWN_HOST = /^(www\.)?bitechteam\.org$|\.vercel\.app$/;
const CACHE_MS = 60_000;

type Entry = { from: string; to: string; status: number };
let cache: { at: number; origin: string; list: Entry[] } | null = null;
/** Tests: forget the cached list. */
export const resetCache = () => {
  cache = null;
};

/** Reads files of this deployment from its own origin (never a host the request names unless it is ours). */
export function originOf(request: Request) {
  const host = request.headers.get("host") || "";
  return OWN_HOST.test(host) ? `https://${host}` : SITE;
}

async function redirectsFrom(origin: string, fetchImpl: typeof fetch, now: number): Promise<Entry[]> {
  if (cache && cache.origin === origin && now - cache.at < CACHE_MS) return cache.list;
  const res = await fetchImpl(`${origin}/redirects.json`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`redirects.json: HTTP ${res.status}`);
  const data = (await res.json()) as { redirects?: Entry[] };
  const list = Array.isArray(data.redirects) ? data.redirects : [];
  cache = { at: now, origin, list };
  return list;
}

const FALLBACK_404 = `<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page not found | BiTechTeam</title></head><body><h1>We can’t find that page.</h1><p><a href="/">Go to the BiTechTeam home page</a></p></body></html>`;

export async function handle(request: Request, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const path = normalizePath(url.searchParams.get("p") || "/");
  const origin = originOf(request);
  try {
    const hit = findRedirect(await redirectsFrom(origin, fetchImpl, now), path);
    if (hit) {
      const location = /^https:\/\//.test(hit.to) ? hit.to : new URL(hit.to, SITE).pathname + (new URL(hit.to, SITE).hash || "");
      return new Response(null, { status: hit.status, headers: { location, "cache-control": hit.status === 301 ? "public, max-age=3600" : "no-store" } });
    }
  } catch (err) {
    console.error(`redirects unavailable: ${err instanceof Error ? err.message : String(err)}`);
  }
  let body = FALLBACK_404;
  try {
    const res = await fetchImpl(`${origin}/404.html`, { signal: AbortSignal.timeout(4000) });
    if (res.ok) body = await res.text();
  } catch {
    /* minimal page */
  }
  return new Response(request.method === "HEAD" ? null : body, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60", "x-robots-tag": "noindex" } });
}

export const GET = (request: Request) => handle(request);
export const HEAD = (request: Request) => handle(request);
