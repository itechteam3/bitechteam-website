// The enquiry endpoint's logic, written against injected dependencies so it can
// be tested without MongoDB, Resend or Cloudflare. api/enquiry.ts wires in the
// real ones. Imports use ".js" so the Vercel Node build (native ESM) resolves them.
import { COLOR } from "../../styles/tokens.js";
import { CONTACT_EMAIL, autoReply, escapeHtml, startAutoReply, startTeamEmail, teamEmail, type Email } from "./email.js";
import { START_FORM, START_TAG, cleanContext, normalise, normaliseStart, validate, validateStart, type Enquiry, type FieldError, type StartEnquiry } from "./schema.js";

export { CONTACT_EMAIL, autoReply, escapeHtml, startAutoReply, startTeamEmail, teamEmail, type Email };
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
  /** Absolute base for images and links in emails. Optional; see email.ts DEFAULT_SITE_URL. */
  PUBLIC_SITE_URL?: string;
};

type RecordMeta = {
  status: "new";
  createdAt: Date;
  updatedAt: Date;
  consentAt: Date;
  sourcePage: string;
  userAgent: string;
  ipHash: string | null;
  emails: { team: boolean; autoReply: boolean };
};

/** The /contact form's record. A "start-a-business" enquiry from it also gets the Start a Business tag. */
export type ContactRecord = Enquiry & RecordMeta & { tag?: typeof START_TAG };
/** The /start-a-business form's record (handoff section 4): stage, selected services, tag, source page, timestamp. */
export type StartRecord = StartEnquiry & RecordMeta;
export type EnquiryRecord = ContactRecord | StartRecord;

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
  | { status: 200; body: { ok: true }; start?: boolean }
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
    // Repeated names (the Start a Business services checkboxes) become a list.
    fd.forEach((v, k) => {
      if (typeof v !== "string") return;
      const prev = out[k];
      out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
    });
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
    return { status: 200, body: { ok: true }, ...(raw.form === START_FORM ? { start: true } : {}) };
  }

  const isStart = raw.form === START_FORM;
  const enquiry: Enquiry | StartEnquiry = isStart ? normaliseStart(raw) : cleanContext(normalise(raw));
  const errors = isStart ? validateStart(enquiry as StartEnquiry) : validate(enquiry as Enquiry);
  if (errors.length) return fail(400, "Please check the highlighted fields.", errors);

  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw["cf-turnstile-response"] === "string" ? (raw["cf-turnstile-response"] as string) : "";
    const ok = token ? await deps.verifyTurnstile(token, ip).catch(() => false) : false;
    if (!ok) return fail(400, "Please complete the security check and try again.", [{ field: "turnstile", message: "Please complete the security check and try again." }]);
  }

  if (!deps.rateLimiter.take(ipKey, deps.now()))
    return fail(429, `You've sent several enquiries in a short time. Please wait a while and try again, or email us at ${CONTACT_EMAIL}.`);

  const sourcePage = typeof raw.source === "string" && raw.source.startsWith("/") ? raw.source.slice(0, 200) : isStart ? "/start-a-business" : "/contact";
  const emails = { team: false, autoReply: false };
  const team = () => (isStart ? startTeamEmail(enquiry as StartEnquiry, env, sourcePage, deps.now()) : teamEmail(enquiry as Enquiry, env, sourcePage, deps.now()));
  const reply = () => (isStart ? startAutoReply(enquiry as StartEnquiry, env) : autoReply(enquiry as Enquiry, env));

  if (env.RESEND_API_KEY && env.ENQUIRY_FROM) {
    try {
      await deps.sendEmail(team());
      emails.team = true;
    } catch (err) {
      deps.log(`enquiry: team email failed (${errName(err)})`);
    }
    if (emails.team) {
      try {
        await deps.sendEmail(reply());
        emails.autoReply = true;
      } catch (err) {
        deps.log(`enquiry: auto-reply failed (${errName(err)})`);
      }
    }
  } else deps.log("enquiry: email not configured (RESEND_API_KEY / ENQUIRY_FROM)");

  let saved = false;
  if (env.MONGODB_URI) {
    const now = new Date(deps.now());
    const meta: RecordMeta = {
      status: "new",
      createdAt: now,
      updatedAt: now,
      consentAt: now,
      sourcePage,
      userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
      ipHash: env.ENQUIRY_IP_SALT ? ipKey : null,
      emails,
    };
    const record: EnquiryRecord = isStart
      ? { ...(enquiry as StartEnquiry), ...meta }
      : { ...(enquiry as Enquiry), ...((enquiry as Enquiry).type === "start-a-business" ? { tag: START_TAG } : {}), ...meta };
    try {
      await deps.save(record);
      saved = true;
    } catch (err) {
      deps.log(`enquiry: save failed (${errName(err)})`);
    }
  } else deps.log("enquiry: storage not configured (MONGODB_URI)");

  // Success when the team has the enquiry somewhere: their inbox or the database.
  if (emails.team || saved) return { status: 200, body: { ok: true }, ...(isStart ? { start: true } : {}) };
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
  if (result.status === 200) return new Response(null, { status: 303, headers: { ...headers, location: result.start ? "/start-a-business/thanks" : "/contact/thanks" } });
  const b = result.body;
  const list = b.errors.length ? `<ul>${b.errors.map((e) => `<li>${escapeHtml(e.message)}</li>`).join("")}</ul>` : "";
  const html = `<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Your enquiry was not sent | BiTechTeam</title><style>body{font:16px/1.5 system-ui,sans-serif;color:${COLOR.ink};max-width:640px;margin:40px auto;padding:0 16px}a{color:${COLOR.brand};font-weight:600}</style></head><body><h1>Your enquiry was not sent yet</h1><p>${escapeHtml(b.message)}</p>${list}<p><a href="javascript:history.back()">Go back to the form</a> (your answers are kept) or email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p></body></html>`;
  return new Response(html, { status: result.status, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
}
