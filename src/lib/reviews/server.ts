// The review endpoints' logic, written against injected dependencies so it can
// be tested without MongoDB, Cloudinary, Resend or Cloudflare. api/review.ts
// and api/review-moderate.ts wire in the real ones.
//
// Nothing auto-publishes: a new review is stored as "pending". It goes live
// only when someone approves it, from the email link (confirm page + POST)
// or from the admin; then the static site is rebuilt (deploy hook).
import { RateLimiter, clientIp, wantsJson } from "../enquiry/server.js";
import { CONTACT_EMAIL, type Email } from "../email/layout.js";
import { CONSENT_TEXT, REVIEW_LIMITS, normaliseReview, photoProblem, validateReview, type FieldError, type ReviewInput } from "./schema.js";
import { signToken, verifyToken, type ModerationAction } from "./token.js";
import { moderationPage, reviewEmail } from "./email.js";

export { RateLimiter };

export const MIN_FILL_MS = 4000;
export const RATE_LIMIT = { max: 3, windowMs: 60 * 60 * 1000 };
/** Form fields + a 3 MB photo, with multipart overhead. Vercel's own limit is 4.5 MB. */
const MAX_BODY_BYTES = REVIEW_LIMITS.photoBytes + 64 * 1024;

export type Env = {
  MONGODB_URI?: string;
  RESEND_API_KEY?: string;
  ENQUIRY_TO?: string;
  ENQUIRY_FROM?: string;
  ENQUIRY_IP_SALT?: string;
  TURNSTILE_SECRET_KEY?: string;
  REVIEW_TOKEN_SECRET?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  VERCEL_DEPLOY_HOOK_URL?: string;
  PUBLIC_SITE_URL?: string;
};

export type Photo = { publicId: string; url: string; width: number; height: number };
export type ReviewStatus = "pending" | "approved" | "declined";

/** One document in bitechteam_site.reviews. The admin (bitechteam-admin) reads and moderates the same documents. */
export type ReviewRecord = ReviewInput & {
  _id?: string;
  photo: Photo | null;
  consent: true;
  consentText: string;
  consentAt: Date;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
  sourcePage: string;
  userAgent: string;
  ipHash: string | null;
  moderatedAt: Date | null;
  moderatedBy: string | null;
  /** Email-link token ids already used (single use). */
  usedTokens: string[];
  history: { action: string; from: string; to: string; by: string; at: Date }[];
};

/** One entry in admin_audit, the same shape the admin's AuditEntry model writes. */
export type AuditRecord = {
  actor: null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  changes: Record<string, { from: unknown; to: unknown }> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: Date;
};

export type Deps = {
  env: Env;
  now: () => number;
  /** Stores the review; returns its id (24 hex). */
  insertReview: (r: ReviewRecord) => Promise<string>;
  findReview: (id: string) => Promise<ReviewRecord | null>;
  /**
   * Atomically: if the review is still pending and `jti` unused, set the new
   * status, record the jti and history, and return the updated review; else null.
   */
  moderate: (id: string, action: ModerationAction, jti: string, at: Date) => Promise<ReviewRecord | null>;
  insertAudit: (a: AuditRecord) => Promise<void>;
  /** Uploads to Cloudinary (metadata stripped). Only called when Cloudinary is configured. */
  uploadPhoto: (bytes: Uint8Array, type: string) => Promise<Photo>;
  sendEmail: (email: Email) => Promise<void>;
  verifyTurnstile: (token: string, ip: string) => Promise<boolean>;
  hash: (value: string) => Promise<string>;
  rateLimiter: RateLimiter;
  /** Asks Vercel to rebuild the site (debounced by the caller). */
  triggerDeploy: (reason: string) => Promise<void>;
  log: (msg: string) => void;
};

export type SubmitResult =
  | { status: 200; body: { ok: true; photoSkipped?: string } }
  | { status: 400 | 413 | 415 | 429 | 500 | 502; body: { message: string; field?: string; errors: FieldError[] } };

const fail = (status: 400 | 413 | 415 | 429 | 500 | 502, message: string, errors: FieldError[] = []): SubmitResult => ({
  status,
  body: { message, ...(errors[0] ? { field: errors[0].field } : {}), errors },
});

export const cloudinaryConfigured = (env: Env) => Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

/** The real image type from the first bytes (the browser's type isn't trusted). */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  const ascii = (s: number, e: number) => String.fromCharCode(...b.subarray(s, e));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

type Parsed = { fields: Record<string, unknown>; photo: File | null };

async function readForm(req: Request): Promise<Parsed | null> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const v = await req.json().catch(() => null);
    return v && typeof v === "object" && !Array.isArray(v) ? { fields: v as Record<string, unknown>, photo: null } : null;
  }
  if (type.includes("multipart/form-data") || type.includes("application/x-www-form-urlencoded")) {
    const fd = await req.formData().catch(() => null);
    if (!fd) return null;
    const fields: Record<string, unknown> = {};
    let photo: File | null = null;
    fd.forEach((v, k) => {
      if (typeof v === "string") fields[k] = v;
      else if (k === "photo" && v.size > 0) photo = v as File;
    });
    return { fields, photo };
  }
  return null;
}

const errName = (err: unknown) => {
  const e = err as { name?: string; code?: string | number; status?: number };
  return [e?.name ?? "Error", e?.code ?? e?.status].filter(Boolean).join(" ");
};

const SEND_FAILED = `Sorry, your review could not be sent just now. Please try again in a few minutes, or email it to us at ${CONTACT_EMAIL}.`;
export const PHOTO_UNAVAILABLE = "Your review was sent, but photo uploads aren't available right now, so it was saved without the photo.";

export async function handleReview(req: Request, deps: Deps): Promise<SubmitResult> {
  const { env } = deps;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "That upload is too large. Please choose an image under 3 MB.");
  const parsed = await readForm(req);
  if (!parsed) return fail(415, "Sorry, we couldn't read that form. Please refresh the page and try again.");
  const raw = parsed.fields;

  const ip = clientIp(req.headers);
  const ipKey = await deps.hash(ip);

  // Spam traps: a normal-looking success, nothing stored or sent.
  const honeypot = typeof raw.website === "string" && raw.website.trim() !== "";
  const elapsed = Number(raw.elapsed);
  const tooFast = raw.elapsed !== undefined && raw.elapsed !== "" && (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS);
  if (honeypot || tooFast) {
    deps.log(`review: dropped as spam (${honeypot ? "honeypot" : "too fast"})`);
    return { status: 200, body: { ok: true } };
  }

  const review = normaliseReview(raw);
  const errors = validateReview(review);
  let photoBytes: Uint8Array | null = null;
  let photoType: string | null = null;
  if (parsed.photo) {
    const p = parsed.photo as File;
    const problem = photoProblem({ size: p.size, type: p.type });
    if (problem) errors.push({ field: "photo", message: problem });
    else {
      photoBytes = new Uint8Array(await p.arrayBuffer());
      photoType = sniffImage(photoBytes);
      if (!photoType) errors.push({ field: "photo", message: "That file doesn't look like a JPG, PNG or WebP image." });
    }
  }
  if (errors.length) return fail(400, "Please check the highlighted fields.", errors);

  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw["cf-turnstile-response"] === "string" ? (raw["cf-turnstile-response"] as string) : "";
    const ok = token ? await deps.verifyTurnstile(token, ip).catch(() => false) : false;
    if (!ok) return fail(400, "Please complete the security check and try again.", [{ field: "turnstile", message: "Please complete the security check and try again." }]);
  }

  if (!deps.rateLimiter.take(ipKey, deps.now())) return fail(429, "You've sent several reviews in a short time. Please wait a while and try again.");

  if (!env.MONGODB_URI) {
    deps.log("review: storage not configured (MONGODB_URI)");
    return fail(502, SEND_FAILED);
  }

  let photo: Photo | null = null;
  let photoSkipped: string | undefined;
  if (photoBytes && photoType) {
    if (!cloudinaryConfigured(env)) photoSkipped = PHOTO_UNAVAILABLE;
    else {
      try {
        photo = await deps.uploadPhoto(photoBytes, photoType);
      } catch (err) {
        deps.log(`review: photo upload failed (${errName(err)})`);
        photoSkipped = PHOTO_UNAVAILABLE;
      }
    }
  }

  const now = new Date(deps.now());
  const record: ReviewRecord = {
    ...review,
    consent: true,
    photo,
    consentText: CONSENT_TEXT,
    consentAt: now,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    sourcePage: "/review",
    userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
    ipHash: env.ENQUIRY_IP_SALT ? ipKey : null,
    moderatedAt: null,
    moderatedBy: null,
    usedTokens: [],
    history: [],
  };
  let id: string;
  try {
    id = await deps.insertReview(record);
  } catch (err) {
    deps.log(`review: save failed (${errName(err)})`);
    return fail(502, SEND_FAILED);
  }

  if (env.RESEND_API_KEY && env.ENQUIRY_FROM && env.REVIEW_TOKEN_SECRET) {
    try {
      const t = deps.now();
      const links = { approve: signToken(id, "approve", env.REVIEW_TOKEN_SECRET, t), decline: signToken(id, "decline", env.REVIEW_TOKEN_SECRET, t) };
      await deps.sendEmail(reviewEmail({ ...record, _id: id }, env, links, t));
    } catch (err) {
      deps.log(`review: notification email failed (${errName(err)})`);
    }
  } else deps.log("review: email not configured (RESEND_API_KEY / ENQUIRY_FROM / REVIEW_TOKEN_SECRET)");

  return { status: 200, body: { ok: true, ...(photoSkipped ? { photoSkipped } : {}) } };
}

export function submitResponse(req: Request, result: SubmitResult): Response {
  const headers = { "cache-control": "no-store" };
  if (wantsJson(req)) return Response.json(result.body, { status: result.status, headers });
  if (result.status === 200) return new Response(null, { status: 303, headers: { ...headers, location: `/review/thanks${result.body.photoSkipped ? "?photo=skipped" : ""}` } });
  const b = result.body;
  return htmlResponse(
    moderationPage({
      title: "Your review was not sent yet",
      heading: "Your review was not sent yet",
      body: `<p>${esc(b.message)}</p>${b.errors.length ? `<ul>${b.errors.map((e) => `<li>${esc(e.message)}</li>`).join("")}</ul>` : ""}<p><a href="javascript:history.back()">Go back to the form</a> (your answers are kept).</p>`,
    }),
    result.status,
  );
}

// ---------------------------------------------------------------------------
// Moderation from the email link. GET shows a confirmation page with a POST
// button (email scanners follow links but don't submit forms); POST acts.

const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      // The token is in the URL: never send it on as a referrer, never index.
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex, nofollow",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

const VERB = { approve: { label: "Approve", done: "approved", past: "Approved" }, decline: { label: "Decline", done: "declined", past: "Declined" } } as const;
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

function reviewSummary(r: ReviewRecord) {
  return `<div class="card"><p class="stars" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</p><blockquote>${esc(r.text).replace(/\n/g, "<br>")}</blockquote><p class="who"><strong>${esc(r.name)}</strong>${r.company ? `, ${esc(r.company)}` : ""}</p></div>`;
}

type ModResult = { status: number; html: string };

const problemPage = (heading: string, body: string, status = 400): ModResult => ({ status, html: moderationPage({ title: heading, heading, body }) });

async function check(token: string, deps: Deps) {
  const secret = deps.env.REVIEW_TOKEN_SECRET ?? "";
  if (!secret) return { error: problemPage("Review links aren't set up", "<p>REVIEW_TOKEN_SECRET is not configured. Use the admin to moderate reviews.</p>", 503) };
  const v = verifyToken(token, secret, deps.now());
  if (!v.ok)
    return {
      error:
        v.reason === "expired"
          ? problemPage("This link has expired", "<p>Approve and Decline links work for 7 days. Open the review in the admin to approve or decline it.</p>", 410)
          : problemPage("This link isn't valid", "<p>The link may be incomplete. Open the review in the admin instead.</p>"),
    };
  const review = await deps.findReview(v.payload.r);
  if (!review) return { error: problemPage("Review not found", "<p>This review was deleted.</p>", 404) };
  if (review.usedTokens?.includes(v.payload.j)) return { error: problemPage("This link was already used", `<p>The review is ${esc(review.status)}. To change it, use the admin.</p>`, 409) };
  if (review.status !== "pending") return { error: problemPage(`Already ${review.status}`, `<p>This review was already ${esc(review.status)}${review.moderatedBy ? ` (${esc(review.moderatedBy)})` : ""}. Links in the email only work while a review is pending. To change it, use the admin.</p>`, 409) };
  return { payload: v.payload, review };
}

export async function moderateGet(token: string, deps: Deps): Promise<ModResult> {
  const c = await check(token, deps);
  if (c.error) return c.error;
  const { payload, review } = c;
  const v = VERB[payload.a];
  const primary = payload.a === "approve";
  return {
    status: 200,
    html: moderationPage({
      title: `${v.label} this review?`,
      heading: `${v.label} this review?`,
      body: `${reviewSummary(review)}<p>${primary ? "Approving publishes it on the website (the site rebuilds in a few minutes)." : "Declining keeps it hidden. It stays in the admin under Declined."}</p>
<form method="post" action="/api/review-moderate"><input type="hidden" name="token" value="${esc(token)}"><button type="submit" class="${primary ? "btn" : "btn btn-s"}">${v.label} review</button></form>`,
    }),
  };
}

export async function moderatePost(req: Request, deps: Deps): Promise<ModResult> {
  const fd = await req.formData().catch(() => null);
  const token = fd && typeof fd.get("token") === "string" ? (fd.get("token") as string) : "";
  const c = await check(token, deps);
  if (c.error) return c.error;
  const { payload, review } = c;
  const at = new Date(deps.now());
  const updated = await deps.moderate(payload.r, payload.a, payload.j, at);
  if (!updated) return problemPage("Already handled", "<p>Someone handled this review a moment ago. Check the admin.</p>", 409);
  const to = payload.a === "approve" ? "approved" : "declined";
  try {
    await deps.insertAudit({
      actor: null,
      actorName: "Email link",
      actorEmail: deps.env.ENQUIRY_TO || CONTACT_EMAIL,
      actorRole: null,
      action: `review.${payload.a}`,
      targetType: "review",
      targetId: payload.r,
      summary: `${VERB[payload.a].past} the review from ${review.name} (${review.rating}★) from the email link`.slice(0, 1000),
      changes: { status: { from: "pending", to } },
      ip: null,
      userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null,
      createdAt: at,
    });
  } catch (err) {
    deps.log(`review: audit write failed (${errName(err)})`);
  }
  if (payload.a === "approve") {
    try {
      await deps.triggerDeploy("review approved (email link)");
    } catch (err) {
      deps.log(`review: deploy hook failed (${errName(err)})`);
    }
  }
  return {
    status: 200,
    html: moderationPage({
      title: `Review ${to}`,
      heading: `Review ${to}`,
      body: `${reviewSummary(updated)}<p>${payload.a === "approve" ? "It will appear on the website once the site has rebuilt, usually within a few minutes." : "It stays hidden. You can still find it in the admin under Declined."}</p>`,
    }),
  };
}

export const moderationTokenFrom = (url: string) => new URL(url, "http://x").searchParams.get("token") ?? "";
