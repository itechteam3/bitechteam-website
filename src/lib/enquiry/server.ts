// The enquiry endpoint's logic, written against injected dependencies so it can
// be tested without MongoDB, Resend or Cloudflare. api/enquiry.ts wires in the
// real ones. Imports use ".js" so the Vercel Node build (native ESM) resolves them.
import { COLOR } from "../../styles/tokens.js";
import {
  BUDGETS,
  BUSINESS_CATEGORIES,
  DURATIONS,
  ENQUIRY_TYPES,
  PACKAGES,
  SERVICES,
  STAGES,
  cleanContext,
  labelOf,
  normalise,
  validate,
  type Enquiry,
  type FieldError,
} from "./schema.js";

export const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
/** Fastest believable time (ms) between the form loading and being sent. */
export const MIN_FILL_MS = 3000;
export const RATE_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
const MAX_BODY_BYTES = 32 * 1024;

export type Env = {
  MONGODB_URI?: string;
  RESEND_API_KEY?: string;
  ENQUIRY_TO?: string;
  ENQUIRY_FROM?: string;
  ENQUIRY_IP_SALT?: string;
  TURNSTILE_SECRET_KEY?: string;
};

export type Email = { from: string; to: string; replyTo: string; subject: string; html: string; text: string };

export type EnquiryRecord = Enquiry & {
  status: "new";
  createdAt: Date;
  updatedAt: Date;
  consentAt: Date;
  sourcePage: string;
  userAgent: string;
  ipHash: string | null;
  emails: { team: boolean; autoReply: boolean };
};

export type Deps = {
  env: Env;
  now: () => number;
  /** Store the enquiry. Throws on failure. */
  save: (record: EnquiryRecord) => Promise<void>;
  /** Send one email. Throws on failure. */
  sendEmail: (email: Email) => Promise<void>;
  /** Verify a Turnstile token with Cloudflare. Only called when TURNSTILE_SECRET_KEY is set. */
  verifyTurnstile: (token: string, ip: string) => Promise<boolean>;
  hash: (value: string) => Promise<string>;
  rateLimiter: RateLimiter;
  log: (msg: string) => void;
};

export type Result =
  | { status: 200; body: { ok: true } }
  | { status: 400 | 413 | 415 | 429 | 500 | 502; body: { message: string; field?: string; errors: FieldError[] } };

// ---------------------------------------------------------------------------
// Rate limit: a fixed window per IP hash, in memory. Each serverless instance
// keeps its own counts (and loses them on a cold start), so this is a soft
// limit; Turnstile is the main bot protection. Move to a shared store if abuse shows up.

export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private max = RATE_LIMIT.max,
    private windowMs = RATE_LIMIT.windowMs,
  ) {}
  /** Records a hit; returns false when the key is over the limit. */
  take(key: string, now: number): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) for (const k of this.hits.keys()) { this.hits.delete(k); if (this.hits.size <= 2500) break; }
    return true;
  }
}

// ---------------------------------------------------------------------------
// Email

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Header-safe single line (subjects): no line breaks, trimmed length. */
const oneLine = (s: string, max = 80) => s.replace(/[\r\n\t]+/g, " ").slice(0, max);

function summaryRows(e: Enquiry): [string, string][] {
  const rows: [string, string][] = [
    ["Enquiry type", labelOf(ENQUIRY_TYPES, e.type)],
    ["Name", e.name],
    ["Email", e.email],
    ["Phone / WhatsApp", e.phone],
    ["Business category", e.category && labelOf(BUSINESS_CATEGORIES, e.category)],
    ["Service", e.service && labelOf(SERVICES, e.service)],
    ["Package", e.package && labelOf(PACKAGES, e.package)],
    ["Business stage", e.stage && labelOf(STAGES, e.stage)],
    ["Business idea", e.idea],
    ["Budget", e.budget && labelOf(BUDGETS, e.budget)],
    ["Project duration", e.duration && labelOf(DURATIONS, e.duration)],
    ["Project description", e.message],
  ];
  return rows.filter(([, v]) => v);
}

const htmlTable = (rows: [string, string][]) =>
  `<table cellpadding="6" style="border-collapse:collapse;font:14px/1.5 Arial,sans-serif;color:${COLOR.ink}">${rows
    .map(([k, v]) => `<tr><th align="left" valign="top" style="color:${COLOR.muted};white-space:nowrap">${escapeHtml(k)}</th><td style="white-space:pre-wrap">${escapeHtml(v)}</td></tr>`)
    .join("")}</table>`;

const textTable = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join("\n");

export function teamEmail(e: Enquiry, env: Env, sourcePage: string): Email {
  const rows = summaryRows(e);
  return {
    from: env.ENQUIRY_FROM!,
    to: env.ENQUIRY_TO || CONTACT_EMAIL,
    replyTo: e.email,
    subject: oneLine(`New enquiry (${labelOf(ENQUIRY_TYPES, e.type)}): ${e.name}`),
    html: `<p style="font:14px/1.5 Arial,sans-serif">A new enquiry came in from the website${sourcePage ? ` (${escapeHtml(sourcePage)})` : ""}. Reply to this email to answer ${escapeHtml(e.name)} directly.</p>${htmlTable(rows)}`,
    text: `A new enquiry came in from the website${sourcePage ? ` (${sourcePage})` : ""}. Reply to this email to answer ${e.name} directly.\n\n${textTable(rows)}`,
  };
}

export function autoReply(e: Enquiry, env: Env): Email {
  const rows = summaryRows(e).filter(([k]) => k !== "Email");
  const first = e.name.split(" ")[0];
  return {
    from: env.ENQUIRY_FROM!,
    to: e.email,
    replyTo: CONTACT_EMAIL,
    subject: "We received your enquiry | BiTechTeam",
    html: `<div style="font:14px/1.5 Arial,sans-serif;color:${COLOR.ink}"><p>Hi ${escapeHtml(first)},</p><p>Thanks for contacting BiTechTeam. The BiTechTeam team has received your enquiry and will reply to this email address. If you need to add anything, just reply to this email.</p><p>Here is a copy of what you sent:</p>${htmlTable(rows)}<p>The BiTechTeam team</p></div>`,
    text: `Hi ${first},\n\nThanks for contacting BiTechTeam. The BiTechTeam team has received your enquiry and will reply to this email address. If you need to add anything, just reply to this email.\n\nHere is a copy of what you sent:\n\n${textTable(rows)}\n\nThe BiTechTeam team`,
  };
}

// ---------------------------------------------------------------------------
// Handler

const fail = (status: 400 | 413 | 415 | 429 | 500 | 502, message: string, errors: FieldError[] = [], field?: string): Result => ({
  status,
  body: { message, ...(field ?? errors[0]?.field ? { field: field ?? errors[0]?.field } : {}), errors },
});

const SEND_FAILED = `Sorry, your enquiry could not be sent just now. Please try again in a few minutes, or email us at ${CONTACT_EMAIL}.`;

/** The client IP from Vercel's headers (never stored raw). */
export const clientIp = (h: Headers) => (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";

export async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const v = await req.json().catch(() => null);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  }
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const fd = await req.formData().catch(() => null);
    if (!fd) return null;
    const out: Record<string, unknown> = {};
    fd.forEach((v, k) => { if (typeof v === "string") out[k] = v; });
    return out;
  }
  return null;
}

export async function handleEnquiry(req: Request, deps: Deps): Promise<Result> {
  const { env } = deps;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "That message is too long to send. Please shorten it and try again.");
  const raw = await readBody(req);
  if (!raw) return fail(415, "Sorry, we couldn't read that form. Please refresh the page and try again.");

  const ip = clientIp(req.headers);
  const ipKey = await deps.hash(ip);

  // Spam traps. Bots that fill the hidden field or send instantly get a normal
  // looking success but nothing is stored or sent.
  const honeypot = typeof raw.website === "string" && raw.website.trim() !== "";
  const elapsed = Number(raw.elapsed);
  const tooFast = raw.elapsed !== undefined && raw.elapsed !== "" && (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS);
  if (honeypot || tooFast) {
    deps.log(`enquiry: dropped as spam (${honeypot ? "honeypot" : "too fast"})`);
    return { status: 200, body: { ok: true } };
  }

  const enquiry = cleanContext(normalise(raw));
  const errors = validate(enquiry);
  if (errors.length) return fail(400, "Please check the highlighted fields.", errors);

  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw["cf-turnstile-response"] === "string" ? (raw["cf-turnstile-response"] as string) : "";
    const ok = token ? await deps.verifyTurnstile(token, ip).catch(() => false) : false;
    if (!ok) return fail(400, "Please complete the security check and try again.", [{ field: "turnstile", message: "Please complete the security check and try again." }]);
  }

  if (!deps.rateLimiter.take(ipKey, deps.now()))
    return fail(429, `You've sent several enquiries in a short time. Please wait a while and try again, or email us at ${CONTACT_EMAIL}.`);

  const sourcePage = typeof raw.source === "string" && raw.source.startsWith("/") ? raw.source.slice(0, 200) : "/contact";
  const emails = { team: false, autoReply: false };

  if (env.RESEND_API_KEY && env.ENQUIRY_FROM) {
    try {
      await deps.sendEmail(teamEmail(enquiry, env, sourcePage));
      emails.team = true;
    } catch (err) {
      deps.log(`enquiry: team email failed (${errName(err)})`);
    }
    if (emails.team) {
      try {
        await deps.sendEmail(autoReply(enquiry, env));
        emails.autoReply = true;
      } catch (err) {
        deps.log(`enquiry: auto-reply failed (${errName(err)})`);
      }
    }
  } else deps.log("enquiry: email not configured (RESEND_API_KEY / ENQUIRY_FROM)");

  let saved = false;
  if (env.MONGODB_URI) {
    const now = new Date(deps.now());
    try {
      await deps.save({
        ...enquiry,
        status: "new",
        createdAt: now,
        updatedAt: now,
        consentAt: now,
        sourcePage,
        userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
        ipHash: env.ENQUIRY_IP_SALT ? ipKey : null,
        emails,
      });
      saved = true;
    } catch (err) {
      deps.log(`enquiry: save failed (${errName(err)})`);
    }
  } else deps.log("enquiry: storage not configured (MONGODB_URI)");

  // Success when the team has the enquiry somewhere: their inbox or the database.
  if (emails.team || saved) return { status: 200, body: { ok: true } };
  return fail(502, SEND_FAILED);
}

/** Error class/code only: never the message, which can contain personal data or connection strings. */
const errName = (err: unknown) => {
  const e = err as { name?: string; code?: string | number; status?: number };
  return [e?.name ?? "Error", e?.code ?? e?.status].filter(Boolean).join(" ");
};

// ---------------------------------------------------------------------------
// HTTP response. The page's script sends JSON and gets JSON back. Without
// JavaScript the browser posts the form itself: success redirects to the
// thanks page; errors get a small page listing what to fix (Back keeps values).

export const wantsJson = (req: Request) =>
  (req.headers.get("content-type") ?? "").includes("application/json") || (req.headers.get("accept") ?? "").includes("application/json");

export function toResponse(req: Request, result: Result): Response {
  const headers = { "cache-control": "no-store" };
  if (wantsJson(req)) return Response.json(result.body, { status: result.status, headers });
  if (result.status === 200) return new Response(null, { status: 303, headers: { ...headers, location: "/contact/thanks" } });
  const b = result.body;
  const list = b.errors.length ? `<ul>${b.errors.map((e) => `<li>${escapeHtml(e.message)}</li>`).join("")}</ul>` : "";
  const html = `<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Your enquiry was not sent | BiTechTeam</title><style>body{font:16px/1.5 system-ui,sans-serif;color:${COLOR.ink};max-width:640px;margin:40px auto;padding:0 16px}a{color:${COLOR.brand};font-weight:600}</style></head><body><h1>Your enquiry was not sent yet</h1><p>${escapeHtml(b.message)}</p>${list}<p><a href="javascript:history.back()">Go back to the form</a> (your answers are kept) or email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p></body></html>`;
  return new Response(html, { status: result.status, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
}
