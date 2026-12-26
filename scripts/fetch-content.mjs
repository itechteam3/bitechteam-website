// Build step (runs before `astro build`): fetch the content published in the
// admin (team, services, FAQs, careers) and save the valid sections to
// .cms/content.json, which src/content/cms.ts reads. Sections that are missing
// or invalid fall back, one by one, to the committed values in src/content/*.ts.
//
// Env: CONTENT_API_URL (https://bitechteam-admin.onrender.com/admin/api/public/content)
//      CONTENT_READ_TOKEN (sent as X-Content-Token)
//      CMS_BUILD_MODE, CMS_PUBLISH_ID: set by the admin only on builds it starts
//      when someone presses Publish.
//
// The admin runs on Render's free plan, which sleeps (~50 s to wake). The first
// request wakes it; failed requests are retried after 5, 10, 15, 20, 30 and 40 s
// (each request may take up to 60 s) for up to ~2 minutes in total.
//
// Normal builds (code pushes) never fail here: if the feed is unavailable they
// build from the committed content with a loud WARNING. Publish builds
// (CMS_BUILD_MODE=publish) are strict: they FAIL (exit 1, the live site stays
// as it was) unless every section is valid and the feed's publishId is at
// least CMS_PUBLISH_ID, so a stale feed can't sneak through.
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

/** Thrown in strict (publish) mode: the build must fail. */
export class CmsFeedError extends Error {}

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
 * Fetch, validate and decide. Returns { sections, publishId, mode, warnings }.
 * Throws CmsFeedError in publish mode when the content can't be trusted.
 * @param {Record<string, any>} [opts]
 * @returns {Promise<{ sections: Record<string, any>; publishId: number | null; mode: string; warnings: string[] }>}
 */
export async function loadFeed({ env = process.env, log = console.log, warn = console.warn, ...deps } = {}) {
  const strict = env.CMS_BUILD_MODE === "publish";
  const wantId = Number(env.CMS_PUBLISH_ID || 0);
  const fail = (why) => {
    if (strict) throw new CmsFeedError(`CMS feed unavailable after 2 min (publish build ${wantId || "?"}): ${why}. The live site was not changed.`);
    warn(`\n[cms] WARNING: CMS feed unavailable — built from committed content (${why}).\n`);
    return { sections: {}, publishId: null, mode: "fallback", warnings: [why] };
  };
  if (!env.CONTENT_API_URL || !env.CONTENT_READ_TOKEN) return fail("CONTENT_API_URL / CONTENT_READ_TOKEN not set");
  const got = await fetchWithWake({ url: env.CONTENT_API_URL, token: env.CONTENT_READ_TOKEN, log, ...deps });
  if (got.error) return fail(got.error);
  const v = validateFeed(got.data);
  if (v.publishId === null) {
    if (strict) throw new CmsFeedError(`CMS feed invalid (publish build ${wantId || "?"}): ${v.problems[0]}. The live site was not changed.`);
    return fail(v.problems[0]);
  }
  if (strict && v.publishId < wantId) throw new CmsFeedError(`CMS feed is stale: it has publish ${v.publishId}, this build needs ${wantId} or newer. The live site was not changed.`);
  if (v.problems.length) {
    if (strict) throw new CmsFeedError(`CMS feed invalid (publish build ${wantId}): ${v.problems.join("; ")}. The live site was not changed.`);
    warn(`\n[cms] WARNING: some CMS sections were invalid and use the committed content instead: ${v.problems.join("; ")}\n`);
  }
  log(`[cms] using published content (publish ${v.publishId}, ${v.generatedAt}): ${Object.keys(v.sections).join(", ") || "no sections"}`);
  return { sections: v.sections, publishId: v.publishId, mode: strict ? "publish" : "normal", warnings: v.problems };
}

/**
 * Fetch and save the content file (removed first, so a failed fetch never reuses old content).
 * @param {Record<string, any>} [opts]
 */
export async function run({ env = process.env, file = CMS_FILE, ...deps } = {}) {
  rmSync(file, { force: true });
  const r = await loadFeed({ env, ...deps });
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
