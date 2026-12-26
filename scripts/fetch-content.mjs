// Build step (runs before `astro build`): fetch the content published in the
// admin (team, services, FAQs, careers) and save the valid sections to
// .cms/content.json, which src/content/cms.ts reads. Sections that are missing
// or invalid fall back, one by one, to the committed values in src/content/*.ts,
// but only while that is safe (see below). Every build also writes
// public/content-version.json ({ publishId, publishedAt, source, builtAt }),
// which the admin reads after a publish to confirm the new version is live.
//
// Env: CONTENT_API_URL (https://bitechteam-admin.onrender.com/admin/api/public/content)
//      CONTENT_READ_TOKEN (sent as X-Content-Token)
//      PUBLIC_SITE_URL (the live site, default https://www.bitechteam.org)
//
// The admin runs on Render's free plan, which sleeps (~50 s to wake). The first
// request wakes it; failed requests are retried after 5, 10, 15, 20, 30 and 40 s
// (each request may take up to 60 s) for up to ~2 minutes in total.
//
// When the build must FAIL (exit 1: Vercel keeps the current deployment, so the
// live site doesn't change):
//   a. The feed answers with valid content but pendingPublish says a newer
//      publish is on its way (publishId < pendingPublish.id): stale.
//   b. The feed answers but a section (or the whole response) is invalid, and
//      a publish is pending or the live site is already built from the CMS.
//   c. The feed can't be reached (or isn't configured), and the live site's
//      content-version.json says it is built from the CMS, or can't be checked.
// Otherwise (the CMS isn't live yet) the build uses the committed content with
// a loud WARNING. A failing build tells the admin why (POST .../build-report)
// when it knows which publish was pending.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "astro/zod";

export const CMS_FILE = join(".cms", "content.json");
export const RETRY_DELAYS_S = [5, 10, 15, 20, 30, 40];
export const BUDGET_MS = 120_000;
export const REQUEST_TIMEOUT_MS = 60_000;

const text = (max) => z.string().max(max);
const card = z.object({ title: text(160).min(1), titlePhone: text(160).default(""), body: text(400).default(""), bodyPhone: text(400).default("") });
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);

export const SECTIONS = {
  team: z.array(
    z.object({
      name: text(100).min(1),
      role: text(160).min(1),
      photo: z.object({ url: z.string().url().startsWith("https://res.cloudinary.com/"), alt: text(300) }).nullable(),
      photoSlug: z.string().regex(/^[a-z0-9-]*$/).max(80).default(""),
    })
  ),
  services: z.array(
    z.object({
      slug,
      title: text(80).min(1),
      number: z.string().regex(/^\d{2}$/),
      summary: text(300).min(1),
      heroLead: text(400).min(1),
      heroLeadPhone: text(400).default(""),
      outcomes: z.array(card).max(6),
      scope: z.array(card).min(1).max(6),
      icon: text(40),
      featured: z.boolean(),
    })
  ),
  faqs: z.array(z.object({ question: text(200).min(1), answer: text(4000), category: z.enum(["services", "bimanage"]), help: z.string().regex(/^[a-z0-9-]*$/).max(120).default("") })),
  careers: z.array(
    z.object({
      slug,
      title: text(120).min(1),
      type: text(40).min(1),
      location: text(120).min(1),
      summary: text(300).min(1),
      description: text(12000).min(1),
      apply: z.object({ label: text(60).min(1), href: z.string().regex(/^(https:\/\/|mailto:)/) }),
      closingDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
    })
  ),
};

const envelope = z.object({ version: z.literal(1), publishId: z.number().int().min(0), generatedAt: z.string() }).passthrough();

export const DEFAULT_SITE_URL = "https://www.bitechteam.org";
export const VERSION_FILE = join("public", "content-version.json");
export const VERSION_TIMEOUT_MS = 15_000;
export const REPORT_TIMEOUT_MS = 10_000;
const UNCHANGED = "The live site was not changed.";

/** The build must fail. pendingId: the publish the admin is waiting for, when known. */
export class CmsFeedError extends Error {
  /**
   * @param {string} message
   * @param {number | null} [pendingId]
   */
  constructor(message, pendingId = null) {
    super(message);
    this.pendingId = pendingId;
  }
}

/** The live site's base URL (no trailing slash). */
export function siteUrl(env = {}) {
  const v = String(env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+$/.test(v) ? v : DEFAULT_SITE_URL;
}

/**
 * What the live site is built from: "feed", "code" (also when there is no
 * version file yet: 404), or "error" when it can't be told. One retry; 15 s each.
 * @param {Record<string, any>} [opts]
 * @returns {Promise<{ source: "feed" | "code" | "error"; detail: string }>}
 */
export async function liveSource({ env = {}, fetchImpl = fetch, timeoutMs = VERSION_TIMEOUT_MS } = {}) {
  const url = `${siteUrl(env)}/content-version.json`;
  let detail = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${url}?t=${Date.now()}`, { signal: ctrl.signal, cache: "no-store", headers: { accept: "application/json" } });
      if (res.status === 404) return { source: "code", detail: `${url} not found` };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json().catch(() => null);
      if (data && data.source === "feed") return { source: "feed", detail: `publish ${data.publishId}` };
      if (data && data.source === "code") return { source: "code", detail: "built from committed content" };
      throw new Error("not a content version file");
    } catch (err) {
      detail = err && err.name === "AbortError" ? `no answer within ${Math.round(timeoutMs / 1000)} s` : err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }
  }
  return { source: "error", detail: `couldn't read ${url}: ${detail}` };
}

/** pendingPublish from a feed response: { id } or null (read even from an otherwise invalid response). */
export function pendingOf(data) {
  const p = data && typeof data === "object" ? data.pendingPublish : null;
  return p && Number.isInteger(p.id) && p.id > 0 ? { id: p.id } : null;
}

/**
 * Best effort: tell the admin why this build failed. Never throws.
 * @param {Record<string, any>} opts
 */
export async function reportFailure({ env = {}, fetchImpl = fetch, publishId, reason, timeoutMs = REPORT_TIMEOUT_MS }) {
  if (!Number.isInteger(publishId) || !env.CONTENT_API_URL || !env.CONTENT_READ_TOKEN) return false;
  const url = String(env.CONTENT_API_URL).replace(/\/content(\?.*)?$/, "/build-report");
  if (url === env.CONTENT_API_URL) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    await fetchImpl(url, { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", "x-content-token": env.CONTENT_READ_TOKEN }, body: JSON.stringify({ publishId, reason: String(reason).slice(0, 400) }) });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** One request with a timeout. Returns the parsed JSON or throws. */
async function fetchOnce(url, token, fetchImpl, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { accept: "application/json", "x-content-token": token } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    throw new Error(err && err.name === "AbortError" ? `no answer within ${Math.round(timeoutMs / 1000)} s` : err instanceof Error ? err.message : String(err));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Wake the feed and retry with backoff for up to ~2 minutes. Returns { data } or { error }.
 * @param {Record<string, any>} [opts]
 * @returns {Promise<{ data?: any; error?: string }>}
 */
export async function fetchWithWake({ url, token, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now(), log = console.log, budgetMs = BUDGET_MS, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const start = now();
  let last = "not tried";
  for (let attempt = 0; ; attempt++) {
    try {
      const data = await fetchOnce(url, token, fetchImpl, timeoutMs);
      if (attempt > 0) log(`[cms] feed answered on attempt ${attempt + 1} after ${Math.round((now() - start) / 1000)} s`);
      return { data };
    } catch (err) {
      last = err.message;
      const delay = RETRY_DELAYS_S[Math.min(attempt, RETRY_DELAYS_S.length - 1)] * 1000;
      const elapsed = now() - start;
      log(`[cms] feed attempt ${attempt + 1} failed (${last})${elapsed + delay < budgetMs ? `; retrying in ${delay / 1000} s (the admin may be waking up)` : ""}`);
      if (elapsed + delay >= budgetMs) return { error: `${last} (gave up after ${Math.round(elapsed / 1000)} s)` };
      await sleep(delay);
    }
  }
}

/**
 * Validate each section on its own.
 * @param {any} data
 * @returns {{ sections: Record<string, any>; problems: string[]; publishId: number | null; generatedAt?: string }}
 */
export function validateFeed(data) {
  const env = envelope.safeParse(data);
  if (!env.success) return { sections: {}, problems: [`not a version 1 content feed (${env.error.issues[0]?.path.join(".") || "root"}: ${env.error.issues[0]?.message})`], publishId: null };
  const sections = {};
  const problems = [];
  for (const [name, schema] of Object.entries(SECTIONS)) {
    const r = schema.safeParse(data[name]);
    if (r.success) sections[name] = r.data;
    else problems.push(`${name}: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`);
  }
  return { sections, problems, publishId: env.data.publishId, generatedAt: env.data.generatedAt };
}

/**
 * Fetch, validate and decide. Returns what to build from.
 * Throws CmsFeedError when building would risk replacing published content.
 * @param {Record<string, any>} [opts]
 * @returns {Promise<{ sections: Record<string, any>; publishId: number | null; publishedAt: string | null; source: "feed" | "code"; warnings: string[] }>}
 */
export async function loadFeed({ env = process.env, log = console.log, warn = console.warn, ...deps } = {}) {
  const check = () => liveSource({ env, fetchImpl: deps.fetchImpl, timeoutMs: deps.versionTimeoutMs });
  const fallback = (why) => {
    warn(`\n[cms] WARNING: CMS feed unavailable — built from committed content (${why}).\n`);
    return { sections: {}, publishId: null, publishedAt: null, source: /** @type {const} */ ("code"), warnings: [why] };
  };

  // c. The feed can't be reached, so a pending publish can't be seen: ask the live site.
  const unreachable = async (why) => {
    const live = await check();
    if (live.source === "feed") throw new CmsFeedError(`CMS feed unavailable (${why}). The live site is built from published content (${live.detail}), so building from the committed content would undo it. ${UNCHANGED}`);
    if (live.source === "error") throw new CmsFeedError(`CMS feed unavailable (${why}), and the live site's content version couldn't be checked (${live.detail}), so building from the committed content isn't safe. ${UNCHANGED}`);
    return fallback(`${why}; the live site isn't built from the CMS yet`);
  };
  if (!env.CONTENT_API_URL || !env.CONTENT_READ_TOKEN) return unreachable("CONTENT_API_URL / CONTENT_READ_TOKEN not set");
  const got = await fetchWithWake({ url: env.CONTENT_API_URL, token: env.CONTENT_READ_TOKEN, log, ...deps });
  if (got.error) return unreachable(`no answer after 2 min: ${got.error}`);

  const pending = pendingOf(got.data);
  const v = validateFeed(got.data);
  const invalid = v.publishId === null ? `isn't a valid content feed (${v.problems[0]})` : v.problems.length ? `has invalid sections (${v.problems.join("; ")})` : "";

  // b. Something is invalid: fall back only while nothing published is at stake.
  if (invalid) {
    if (pending) throw new CmsFeedError(`CMS feed ${invalid}, while publish ${pending.id} is waiting to go live. ${UNCHANGED}`, pending.id);
    const live = await check();
    if (live.source === "feed") throw new CmsFeedError(`CMS feed ${invalid}, and the live site is built from published content (${live.detail}). ${UNCHANGED}`);
    if (live.source === "error") throw new CmsFeedError(`CMS feed ${invalid}, and the live site's content version couldn't be checked (${live.detail}). ${UNCHANGED}`);
    if (v.publishId === null) return fallback(`the feed ${invalid}`);
    warn(`\n[cms] WARNING: some CMS sections were invalid and use the committed content instead: ${v.problems.join("; ")}\n`);
  }

  // a. Valid: build from it, unless a newer publish is on its way.
  if (pending && /** @type {number} */ (v.publishId) < pending.id) throw new CmsFeedError(`CMS feed is stale: it has publish ${v.publishId}, but publish ${pending.id} is waiting to go live. ${UNCHANGED}`, pending.id);
  log(`[cms] using published content (publish ${v.publishId}, ${v.generatedAt}): ${Object.keys(v.sections).join(", ") || "no sections"}`);
  return { sections: v.sections, publishId: v.publishId, publishedAt: v.generatedAt ?? null, source: /** @type {const} */ ("feed"), warnings: v.problems };
}

/**
 * Fetch and save the content file and the version file (both removed first, so a
 * failed fetch never reuses old content). On failure, tells the admin why and rethrows.
 * @param {Record<string, any>} [opts]
 */
export async function run({ env = process.env, file = CMS_FILE, versionFile = VERSION_FILE, now = () => Date.now(), ...deps } = {}) {
  rmSync(file, { force: true });
  rmSync(versionFile, { force: true });
  let r;
  try {
    r = await loadFeed({ env, now, ...deps });
  } catch (err) {
    if (err instanceof CmsFeedError && err.pendingId) await reportFailure({ env, fetchImpl: deps.fetchImpl, publishId: err.pendingId, reason: err.message, timeoutMs: deps.reportTimeoutMs });
    throw err;
  }
  mkdirSync(dirname(versionFile), { recursive: true });
  writeFileSync(versionFile, JSON.stringify({ publishId: r.source === "feed" ? r.publishId : null, publishedAt: r.publishedAt, source: r.source, builtAt: new Date(now()).toISOString() }) + "\n");
  if (!Object.keys(r.sections).length) return r;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ publishId: r.publishId, sections: r.sections }));
  return r;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await run();
  } catch (err) {
    console.error(`\n[cms] ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
