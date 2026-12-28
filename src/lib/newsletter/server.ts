// Newsletter sign-up with double opt-in, written against injected dependencies
// (tested without MongoDB, Resend or Cloudflare; src/lib/newsletter/wiring.ts
// wires the real ones). Subscribers live in bitechteam_site.newsletter_subscribers,
// which the admin reads ("Newsletter": list, export, unsubscribe, delete).
//
// Stored per address, and nothing more: email, status, consent time and wording,
// source page, a salted hash of the IP, status times, the pending confirmation
// nonce, recent confirmation sends (to cap resends) and a short status history.
//
// Signup:   new -> pending (+ confirmation email)
//           pending -> pending, new nonce, email resent (max 3 per address per 24 h, silently)
//           confirmed -> nothing (same answer: no way to tell who is subscribed)
//           unsubscribed / bounced -> pending with fresh consent (+ confirmation email)
// Confirm:  pending + matching nonce -> confirmed (+ welcome email)
// Unsubscribe: any status -> unsubscribed (idempotent)
//
// Email links open a small page whose button POSTs (email scanners follow links
// but don't run scripts or submit forms); a tiny script, allowed by its CSP
// hash, submits it at once, so people only click once.
import { createHash } from "node:crypto";
import { moderationPage } from "../reviews/email.js";
import { clientIp, readBody, RateLimiter, wantsJson } from "../enquiry/server.js";
import { confirmUrl, confirmationEmail, unsubscribeUrl, welcomeEmail, type NewsletterEmail } from "./email.js";
import { confirmToken, unsubscribeToken, verifyNewsletterToken } from "./token.js";
import { CONSENT_TEXT } from "./consent.js";

export { RateLimiter };
export const STATUSES = ["pending", "confirmed", "unsubscribed", "bounced"] as const;
export type SubscriberStatus = (typeof STATUSES)[number];
export const RATE_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
export const MAX_CONFIRM_SENDS = 3;
export const SEND_WINDOW_MS = 24 * 60 * 60 * 1000;

export { CONSENT_TEXT };
const MAX_BODY_BYTES = 8 * 1024;

export type HistoryEntry = { from: SubscriberStatus | null; to: SubscriberStatus; by: "website" | "email link"; at: Date };
export type Subscriber = {
  _id: string;
  email: string;
  status: SubscriberStatus;
  consentAt: Date;
  consentText: string;
  sourcePage: string;
  ipHash: string | null;
  createdAt: Date;
  updatedAt: Date;
  confirmedAt: Date | null;
  unsubscribedAt: Date | null;
  confirmNonce: string | null;
  confirmSentAt: Date | null;
  /** Confirmation emails sent in the last 24 h (resend cap). */
  confirmSends: Date[];
  history: HistoryEntry[];
};

export type Env = {
  MONGODB_URI?: string;
  RESEND_API_KEY?: string;
  ENQUIRY_FROM?: string;
  ENQUIRY_IP_SALT?: string;
  TURNSTILE_SECRET_KEY?: string;
  NEWSLETTER_TOKEN_SECRET?: string;
  PUBLIC_SITE_URL?: string;
};

export type Deps = {
  env: Env;
  now: () => number;
  hash: (value: string) => Promise<string>;
  rateLimiter: RateLimiter;
  verifyTurnstile: (token: string, ip: string) => Promise<boolean>;
  sendEmail: (email: NewsletterEmail) => Promise<void>;
  newNonce: () => string;
  findByEmail: (email: string) => Promise<Subscriber | null>;
  findById: (id: string) => Promise<Subscriber | null>;
  /** Insert; returns the new id. */
  insert: (s: Omit<Subscriber, "_id">) => Promise<string>;
  /** Update only when the document still matches `expect` (status / nonce). Returns the updated subscriber or null. */
  update: (id: string, expect: { status?: SubscriberStatus; confirmNonce?: string }, set: Partial<Omit<Subscriber, "_id">>, history?: HistoryEntry) => Promise<Subscriber | null>;
  log: (msg: string) => void;
};

export type FieldError = { field: string; message: string };
export type SubscribeResult = { status: 200; body: { ok: true } } | { status: 400 | 413 | 415 | 429 | 502 | 503; body: { message: string; field?: string; errors: FieldError[] } };

const fail = (status: 400 | 413 | 415 | 429 | 502 | 503, message: string, errors: FieldError[] = []): SubscribeResult => ({ status, body: { message, ...(errors[0] ? { field: errors[0].field } : {}), errors } });
const OK: SubscribeResult = { status: 200, body: { ok: true } };
const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[^\s@<>()[\],;:"]{2,}$/;
const errName = (err: unknown) => {
  const e = err as { name?: string; code?: string | number; status?: number };
  return [e?.name ?? "Error", e?.code ?? e?.status].filter(Boolean).join(" ");
};
const truthy = (v: unknown) => v === true || (typeof v === "string" && ["on", "true", "yes", "1"].includes(v.toLowerCase()));

export const normaliseEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
export const configured = (env: Env) => Boolean(env.MONGODB_URI && env.RESEND_API_KEY && env.ENQUIRY_FROM && (env.NEWSLETTER_TOKEN_SECRET ?? "").length >= 32);

export async function handleSubscribe(req: Request, deps: Deps): Promise<SubscribeResult> {
  const { env } = deps;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "That request is too large.");
  const raw = await readBody(req);
  if (!raw) return fail(415, "Sorry, we couldn't read that form. Please refresh the page and try again.");

  // Honeypot: bots that fill the hidden field get a normal-looking success; nothing is stored or sent.
  if (typeof raw.website === "string" && raw.website.trim() !== "") {
    deps.log("newsletter: dropped as spam (honeypot)");
    return OK;
  }

  const email = normaliseEmail(raw.email);
  const errors: FieldError[] = [];
  if (!email) errors.push({ field: "email", message: "Enter your email address." });
  else if (email.length > 254 || !EMAIL_RE.test(email)) errors.push({ field: "email", message: "Enter a valid email address, like name@example.com." });
  if (!truthy(raw.consent)) errors.push({ field: "consent", message: "Tick the box to agree to receive email updates." });
  if (errors.length) return fail(400, errors.length === 1 ? errors[0].message : "Please check the highlighted fields.", errors);

  const ip = clientIp(req.headers);
  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw["cf-turnstile-response"] === "string" ? (raw["cf-turnstile-response"] as string) : "";
    const ok = token ? await deps.verifyTurnstile(token, ip).catch(() => false) : false;
    if (!ok) return fail(400, "Please complete the security check and try again.", [{ field: "turnstile", message: "Please complete the security check and try again." }]);
  }

  const ipKey = await deps.hash(ip);
  if (!deps.rateLimiter.take(ipKey, deps.now())) return fail(429, "You've tried to sign up several times in a short time. Please wait a while and try again.");

  if (!configured(env)) {
    deps.log("newsletter: not configured (MONGODB_URI / RESEND_API_KEY / ENQUIRY_FROM / NEWSLETTER_TOKEN_SECRET)");
    return fail(503, "Newsletter sign-up isn't available right now. Please try again later.");
  }

  const nowMs = deps.now();
  const now = new Date(nowMs);
  const sourcePage = typeof raw.source === "string" && /^\/[^\s]*$/.test(raw.source) ? raw.source.slice(0, 200) : "/";
  const ipHash = env.ENQUIRY_IP_SALT ? ipKey : null;
  const secret = env.NEWSLETTER_TOKEN_SECRET!;

  try {
    const existing = await deps.findByEmail(email);
    if (existing && existing.status === "confirmed") return OK; // already subscribed: same answer, nothing sent

    const recent = (existing?.confirmSends ?? []).map((d) => new Date(d)).filter((d) => nowMs - d.getTime() < SEND_WINDOW_MS);
    if (existing && existing.status === "pending" && recent.length >= MAX_CONFIRM_SENDS) {
      deps.log("newsletter: confirmation resend cap reached");
      return OK;
    }

    const nonce = deps.newNonce();
    const sends = [...recent, now];
    let id: string;
    if (!existing) {
      id = await deps.insert({
        email,
        status: "pending",
        consentAt: now,
        consentText: CONSENT_TEXT,
        sourcePage,
        ipHash,
        createdAt: now,
        updatedAt: now,
        confirmedAt: null,
        unsubscribedAt: null,
        confirmNonce: nonce,
        confirmSentAt: now,
        confirmSends: sends,
        history: [{ from: null, to: "pending", by: "website", at: now }],
      });
    } else {
      id = existing._id;
      const set: Partial<Omit<Subscriber, "_id">> = { status: "pending", confirmNonce: nonce, confirmSentAt: now, confirmSends: sends, updatedAt: now, consentAt: now, consentText: CONSENT_TEXT, sourcePage, ipHash };
      const updated = await deps.update(id, { status: existing.status }, set, existing.status === "pending" ? undefined : { from: existing.status, to: "pending", by: "website", at: now });
      if (!updated) return OK; // changed at the same moment (e.g. confirmed): nothing more to do
    }

    await deps.sendEmail(confirmationEmail(email, confirmUrl(env, confirmToken(id, nonce, secret, nowMs)), unsubscribeUrl(env, unsubscribeToken(id, secret)), env));
    return OK;
  } catch (err) {
    deps.log(`newsletter: signup failed (${errName(err)})`);
    return fail(502, "Sorry, we couldn't sign you up just now. Please try again in a few minutes.");
  }
}

export function subscribeResponse(req: Request, result: SubscribeResult): Response {
  const headers = { "cache-control": "no-store" };
  if (wantsJson(req)) return Response.json(result.body, { status: result.status, headers });
  if (result.status === 200) return new Response(null, { status: 303, headers: { ...headers, location: "/newsletter/thanks" } });
  const b = result.body;
  return htmlResponse(
    moderationPage({ title: "You're not signed up yet", heading: "You're not signed up yet", body: `<p>${esc(b.message)}</p>${b.errors.length ? `<ul>${b.errors.map((e) => `<li>${esc(e.message)}</li>`).join("")}</ul>` : ""}<p><a href="javascript:history.back()">Go back</a> and try again.</p>` }),
    result.status,
  );
}

// ---------------------------------------------------------------------------
// Email links: confirm and unsubscribe.

const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Submits the page's one form as soon as a real browser opens it. Allowed by its hash only. */
export const AUTO_SUBMIT = `document.getElementById("go").submit();`;
const AUTO_SUBMIT_HASH = `'sha256-${createHash("sha256").update(AUTO_SUBMIT).digest("base64")}'`;

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex, nofollow",
      "x-frame-options": "DENY",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src ${AUTO_SUBMIT_HASH}; img-src https: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    },
  });
}

const redirect = (location: string) => new Response(null, { status: 303, headers: { location, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
export type PageResult = Response;

const signUpAgain = `<p><a href="/#newsletter">Sign up again</a> from the form at the bottom of any page of the website.</p>`;
const problem = (heading: string, body: string, status: number) => htmlResponse(moderationPage({ title: heading, heading, body }), status);
const notSetUp = () => problem("This link isn't working right now", "<p>Please try again later.</p>", 503);

/** The page an email link opens: one button that POSTs the token, pressed for you by AUTO_SUBMIT. */
function actionPage(kind: "confirm" | "unsubscribe", token: string) {
  const c = kind === "confirm";
  const heading = c ? "Confirm your subscription" : "Unsubscribe from the newsletter";
  return htmlResponse(
    moderationPage({
      title: heading,
      heading,
      body: `<p>${c ? "One moment: confirming your subscription to the BiTechTeam newsletter." : "One moment: removing your address from the BiTechTeam newsletter."}</p>
<form id="go" method="post" action="/api/newsletter-${kind}"><input type="hidden" name="token" value="${esc(token)}"><button type="submit" class="btn">${c ? "Confirm subscription" : "Unsubscribe"}</button></form>
<script>${AUTO_SUBMIT}</script>`,
    }),
  );
}

export const tokenFrom = (url: string) => new URL(url, "http://x").searchParams.get("token") ?? "";

async function tokenFromPost(req: Request): Promise<{ token: string; oneClick: boolean }> {
  const fromUrl = tokenFrom(req.url);
  const fd = await req.formData().catch(() => null);
  const field = fd && typeof fd.get("token") === "string" ? (fd.get("token") as string) : "";
  const oneClick = Boolean(fd && fd.get("List-Unsubscribe") === "One-Click");
  return { token: field || fromUrl, oneClick };
}

export async function confirmGet(req: Request, deps: Deps): Promise<Response> {
  const secret = deps.env.NEWSLETTER_TOKEN_SECRET ?? "";
  if (secret.length < 32) return notSetUp();
  const token = tokenFrom(req.url);
  const v = verifyNewsletterToken(token, "c", secret, deps.now());
  if (!v.ok) return v.reason === "expired" ? problem("This link has expired", `<p>Confirmation links work for 48 hours.</p>${signUpAgain}`, 410) : problem("This link isn't valid", `<p>The link may be incomplete. Try copying the whole link from the email.</p>${signUpAgain}`, 400);
  return actionPage("confirm", token);
}

export async function confirmPost(req: Request, deps: Deps): Promise<Response> {
  const { env } = deps;
  const secret = env.NEWSLETTER_TOKEN_SECRET ?? "";
  if (secret.length < 32) return notSetUp();
  const { token } = await tokenFromPost(req);
  const v = verifyNewsletterToken(token, "c", secret, deps.now());
  if (!v.ok) return v.reason === "expired" ? problem("This link has expired", `<p>Confirmation links work for 48 hours.</p>${signUpAgain}`, 410) : problem("This link isn't valid", `<p>The link may be incomplete. Try copying the whole link from the email.</p>${signUpAgain}`, 400);
  const { s: id, n: nonce } = v.payload;
  try {
    const sub = await deps.findById(id);
    if (!sub) return problem("We couldn't find this sign-up", `<p>It may have been removed.</p>${signUpAgain}`, 404);
    if (sub.status === "confirmed") return redirect("/newsletter/confirmed"); // pressed twice
    if (sub.status !== "pending" || sub.confirmNonce !== nonce) return problem("This link is no longer valid", `<p>A newer confirmation email was sent, or the address was unsubscribed.</p>${signUpAgain}`, 409);
    const now = new Date(deps.now());
    const updated = await deps.update(id, { status: "pending", confirmNonce: nonce }, { status: "confirmed", confirmedAt: now, confirmNonce: null, updatedAt: now }, { from: "pending", to: "confirmed", by: "email link", at: now });
    if (!updated) return problem("This link is no longer valid", `<p>The sign-up changed a moment ago.</p>${signUpAgain}`, 409);
    if (env.RESEND_API_KEY && env.ENQUIRY_FROM) {
      try {
        await deps.sendEmail(welcomeEmail(updated.email, unsubscribeUrl(env, unsubscribeToken(id, secret)), env));
      } catch (err) {
        deps.log(`newsletter: welcome email failed (${errName(err)})`);
      }
    }
    return redirect("/newsletter/confirmed");
  } catch (err) {
    deps.log(`newsletter: confirm failed (${errName(err)})`);
    return problem("Something went wrong", "<p>Please open the link from the email again in a few minutes.</p>", 502);
  }
}

export async function unsubscribeGet(req: Request, deps: Deps): Promise<Response> {
  const secret = deps.env.NEWSLETTER_TOKEN_SECRET ?? "";
  if (secret.length < 32) return notSetUp();
  const token = tokenFrom(req.url);
  if (!verifyNewsletterToken(token, "u", secret, deps.now()).ok) return problem("This link isn't valid", "<p>The link may be incomplete. Try copying the whole link from the email, or reply to any of our emails and we will unsubscribe you.</p>", 400);
  return actionPage("unsubscribe", token);
}

/** POST: the page's button, or a mail client's RFC 8058 one-click request (body List-Unsubscribe=One-Click, token in the URL). */
export async function unsubscribePost(req: Request, deps: Deps): Promise<Response> {
  const secret = deps.env.NEWSLETTER_TOKEN_SECRET ?? "";
  if (secret.length < 32) return notSetUp();
  const { token, oneClick } = await tokenFromPost(req);
  const v = verifyNewsletterToken(token, "u", secret, deps.now());
  if (!v.ok) return oneClick ? new Response("Invalid unsubscribe link.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } }) : problem("This link isn't valid", "<p>The link may be incomplete. Try copying the whole link from the email.</p>", 400);
  const id = v.payload.s;
  try {
    const sub = await deps.findById(id);
    if (sub && sub.status !== "unsubscribed") {
      const now = new Date(deps.now());
      await deps.update(id, { status: sub.status }, { status: "unsubscribed", unsubscribedAt: now, confirmNonce: null, updatedAt: now }, { from: sub.status, to: "unsubscribed", by: "email link", at: now });
    }
  } catch (err) {
    deps.log(`newsletter: unsubscribe failed (${errName(err)})`);
    return oneClick ? new Response("Please try again later.", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } }) : problem("Something went wrong", "<p>Please open the link from the email again in a few minutes.</p>", 502);
  }
  // Already unsubscribed or removed by the team: same result.
  if (oneClick) return new Response("Unsubscribed.", { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  return redirect("/newsletter/unsubscribed");
}
