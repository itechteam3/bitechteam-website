// Newsletter links. Token = "v1.<payload>.<signature>" (base64url), HMAC-SHA256
// with NEWSLETTER_TOKEN_SECRET (32+ characters), like the review links.
//   confirm ("c"):     { s: subscriber id, p: "c", n: nonce, e: expiry } — 48 hours.
//                      Acts only while the subscriber is pending AND n equals the
//                      stored confirmNonce, so an old link can't resubscribe anyone.
//   unsubscribe ("u"): { s: subscriber id, p: "u" } — no expiry (old emails keep working).
import { createHmac, timingSafeEqual } from "node:crypto";

export const CONFIRM_TTL_MS = 48 * 60 * 60 * 1000;
export type Purpose = "c" | "u";
export type NewsletterPayload = { s: string; p: Purpose; n?: string; e?: number };

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest();
const checkSecret = (secret: string) => {
  if (!secret || secret.length < 32) throw new Error("NEWSLETTER_TOKEN_SECRET must be at least 32 characters");
};

function sign(payload: NewsletterPayload, secret: string) {
  checkSecret(secret);
  const body = `v1.${b64(JSON.stringify(payload))}`;
  return `${body}.${b64(mac(body, secret))}`;
}

export const confirmToken = (id: string, nonce: string, secret: string, now = Date.now(), ttlMs = CONFIRM_TTL_MS) => sign({ s: id, p: "c", n: nonce, e: Math.floor((now + ttlMs) / 1000) }, secret);
export const unsubscribeToken = (id: string, secret: string) => sign({ s: id, p: "u" }, secret);

export type Verified = { ok: true; payload: NewsletterPayload } | { ok: false; reason: "malformed" | "signature" | "expired" };

export function verifyNewsletterToken(token: string, purpose: Purpose, secret: string, now = Date.now()): Verified {
  if (!secret || secret.length < 32 || typeof token !== "string" || token.length > 500) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return { ok: false, reason: "malformed" };
  const body = `${parts[0]}.${parts[1]}`;
  const given = Buffer.from(parts[2], "base64url");
  const want = mac(body, secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return { ok: false, reason: "signature" };
  let payload: NewsletterPayload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!payload || typeof payload.s !== "string" || !/^[a-f0-9]{24}$/.test(payload.s) || payload.p !== purpose) return { ok: false, reason: "malformed" };
  if (purpose === "c") {
    if (typeof payload.n !== "string" || typeof payload.e !== "number") return { ok: false, reason: "malformed" };
    if (payload.e * 1000 <= now) return { ok: false, reason: "expired" };
  }
  return { ok: true, payload };
}
