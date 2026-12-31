// Build step (runs before `astro build`): fetch the content published in the
// admin (team, services, FAQs, careers; Phase 2: pages, SEO, redirects, case
// studies, products, site settings) and save the valid sections to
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
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "astro/zod";
import { zodOf } from "./page-spec.mjs";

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

// ---------------------------------------------------------------------------
// Phase 2 sections. Each is null (or absent, from an older admin) until that
// content type has been imported into the admin: then the committed content is
// used and nothing is wrong. Once present, a section must be valid (the same
// strict rules as above apply).
const SPECS = JSON.parse(readFileSync(new URL("../src/content/page-specs.json", import.meta.url), "utf8"));
export const PAGE_SCHEMAS = Object.fromEntries(Object.entries(SPECS.pages).map(([k, v]) => [k, zodOf(/** @type {any} */ (v).spec)]));
const productPage = zodOf(SPECS.productPage);
const https = z.string().url().startsWith("https://");
const sitePath = z.string().regex(/^\/[^\s?#]*$/).max(300);
const link = z.object({ label: text(80).min(1), href: z.string().max(300).regex(/^(\/|#|https:\/\/|mailto:|tel:)/) }).strict();
const ymd = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const image = z.object({ url: z.union([z.string().url().startsWith("https://res.cloudinary.com/"), sitePath]), alt: text(300), width: z.number().int().positive(), height: z.number().int().positive() }).strict();

// Phase 3: blog posts (admin "Blog"). Absent or null from an older admin = no posts.
const cloudImage = z.object({ url: z.string().url().startsWith("https://res.cloudinary.com/"), alt: text(300).min(1), width: z.number().int().positive(), height: z.number().int().positive() }).strict();
const term = (max) => z.object({ slug, name: text(max).min(1) }).strict();
export const POST_SCHEMA = z
  .object({
    slug,
    title: text(140).min(1),
    summary: text(300).min(1),
    body: text(50000).min(1),
    cover: cloudImage,
    category: term(60),
    tags: z.array(term(40)).max(10),
    author: z.object({ name: text(100).min(1), photoUrl: z.string().url().startsWith("https://res.cloudinary.com/").nullable() }).strict(),
    publishAt: z.string().datetime({ offset: true }),
    updatedAt: z.string().datetime({ offset: true }),
    seo: z.object({ title: text(70), description: text(200), image: cloudImage.nullable() }).strict(),
  })
  .strict();

export const OPTIONAL_SECTIONS = {
  posts: z.array(POST_SCHEMA).max(2000),
  seo: z.record(sitePath, z.object({ title: text(70).min(1), description: text(200).min(1), image: image.nullable(), noindex: z.boolean() }).strict()),
  redirects: z.array(z.object({ from: sitePath, to: z.union([sitePath, z.string().regex(/^\/[^\s?#]*#[\w-]+$/).max(300), https]), status: z.union([z.literal(301), z.literal(302)]) }).strict()).max(2000),
  caseStudies: z.array(
    z
      .object({
        slug,
        client: text(120).min(1),
        title: text(160).min(1),
        summary: text(400).min(1),
        challenge: text(4000).min(1),
        approach: text(4000).min(1),
        outcome: text(4000).min(1),
        images: z.array(image).max(8),
        services: z.array(slug).max(5),
        link: z.union([z.literal(""), https]),
      })
      .strict()
  ),
  products: z.array(
    z
      .object({
        slug,
        name: text(80).min(1),
        status: z.enum(["live", "beta", "coming-soon"]),
        featuredOnHome: z.boolean(),
        description: text(600).min(1),
        url: https,
        visitLabel: text(60).min(1),
        links: z.array(link).max(6),
        claims: z.array(z.object({ tag: text(80), title: text(160).min(1), body: text(500) }).strict()).max(20),
        screenshots: z.array(image.extend({ demoData: z.boolean() })).max(8),
        page: productPage,
      })
      .strict()
  ),
  settings: z
    .object({
      legalName: text(120).min(1),
      slogan: text(160).min(1),
      email: z.string().email().max(254),
      phone: z.object({ display: text(40).min(1), tel: z.string().regex(/^tel:\+\d{6,15}$/), whatsapp: z.string().regex(/^https:\/\/wa\.me\/\d{6,15}$/) }).strict(),
      location: text(120).min(1),
      cacLine: text(300).min(1),
      enquiryLabel: text(40).min(1),
      socials: z.array(z.object({ label: text(40).min(1), handle: text(80), href: https, icon: z.enum(["linkedin", "x", "instagram", "facebook", "tiktok"]) }).strict()).max(10),
      nav: z.array(link).min(1).max(10),
      phoneMenuButtons: z.enum(["talk-first", "start-first"]).optional(),
      footer: z
        .object({ columns: z.array(z.object({ heading: text(60).min(1), links: z.array(link).max(12) }).strict()).min(1).max(4), contactHeading: text(160).min(1), contactCopy: text(300), whatsappLabel: text(60).min(1) })
        .strict(),
      // Site extras: present only when switched on / set in the admin.
      announcement: z.object({ text: text(140).min(1), link: link.nullable(), start: ymd, end: ymd }).strict().optional(),
      hours: z
        .object({ mode: z.enum(["hours", "appointment"]), days: z.array(z.object({ day: z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]), open: hhmm, close: hhmm }).strict()).max(7), note: text(160) })
        .strict()
        .optional(),
    })
    .strict(),
  // Pages added in the admin (Pages → Add page), rendered at /slug.
  customPages: z.array(
    z
      .object({
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
        title: text(120).min(1),
        intro: text(400),
        sections: z
          .array(
            z.discriminatedUnion("type", [
              z.object({ type: z.literal("text"), heading: text(160), body: text(4000).min(1) }).strict(),
              z.object({ type: z.literal("imageText"), heading: text(160), body: text(4000).min(1), image, imageSide: z.enum(["left", "right"]) }).strict(),
              z.object({ type: z.literal("cta"), heading: text(160).min(1), body: text(600), button: link }).strict(),
              z.object({ type: z.literal("faq"), heading: text(160), items: z.array(z.object({ question: text(200).min(1), answer: text(2000).min(1) }).strict()).min(1).max(20) }).strict(),
            ])
          )
          .min(1)
          .max(20),
        seo: z.object({ title: text(70).min(1), description: text(200).min(1), noindex: z.boolean() }).strict(),
      })
      .strict()
  ).max(200),
};

/** pages: { [key]: content }. Each page is checked against its spec; pages this site doesn't know are ignored. */
function validatePages(value, problems) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    problems.push("pages: not an object");
    return undefined;
  }
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, content] of Object.entries(value)) {
    const schema = PAGE_SCHEMAS[key];
    if (!schema) continue;
    const r = schema.safeParse(content);
    if (r.success) out[key] = r.data;
    else problems.push(`pages.${key}: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`);
  }
  return out;
}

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
  if (data.pages != null) {
    const pages = validatePages(data.pages, problems);
    if (pages) sections.pages = pages;
  }
  for (const [name, schema] of Object.entries(OPTIONAL_SECTIONS)) {
    if (data[name] == null) continue;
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

export const REDIRECTS_FILE = join("public", "redirects.json");
export const COMMITTED_REDIRECTS = join("src", "content", "redirects.json");

/**
 * The redirect list api/go.ts serves: the admin's published list, else the committed one.
 * @param {Record<string, any>} sections
 */
export function writeRedirects(sections, file = REDIRECTS_FILE, committedFile = COMMITTED_REDIRECTS) {
  const list = sections.redirects ?? JSON.parse(readFileSync(committedFile, "utf8")).redirects;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ source: sections.redirects ? "feed" : "code", redirects: list }) + "\n");
  return list;
}

/**
 * Fetch and save the content file and the version file (both removed first, so a
 * failed fetch never reuses old content). On failure, tells the admin why and rethrows.
 * @param {Record<string, any>} [opts]
 */
export async function run({ env = process.env, file = CMS_FILE, versionFile = VERSION_FILE, redirectsFile = REDIRECTS_FILE, now = () => Date.now(), ...deps } = {}) {
  rmSync(file, { force: true });
  rmSync(versionFile, { force: true });
  rmSync(redirectsFile, { force: true });
  let r;
  try {
    r = await loadFeed({ env, now, ...deps });
  } catch (err) {
    if (err instanceof CmsFeedError && err.pendingId) await reportFailure({ env, fetchImpl: deps.fetchImpl, publishId: err.pendingId, reason: err.message, timeoutMs: deps.reportTimeoutMs });
    throw err;
  }
  mkdirSync(dirname(versionFile), { recursive: true });
  writeFileSync(versionFile, JSON.stringify({ publishId: r.source === "feed" ? r.publishId : null, publishedAt: r.publishedAt, source: r.source, builtAt: new Date(now()).toISOString() }) + "\n");
  writeRedirects(r.sections, redirectsFile);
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
