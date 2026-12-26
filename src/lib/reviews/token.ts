// Approve / Decline links in the review notification email.
// Token = "v1.<payload>.<signature>", both base64url. The payload holds the
// review id, the action, an expiry (7 days) and a random token id (jti).
// Signed with HMAC-SHA256 (REVIEW_TOKEN_SECRET). Single use: the jti is
// recorded on the review when the link is used, and links only act on a
// review that is still pending (so the other link stops working too).
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type ModerationAction = "approve" | "decline";
export type TokenPayload = { r: string; a: ModerationAction; e: number; j: string };
export const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest();

export function signToken(reviewId: string, action: ModerationAction, secret: string, now = Date.now(), ttlMs = TOKEN_TTL_MS): string {
  if (!secret || secret.length < 32) throw new Error("REVIEW_TOKEN_SECRET must be at least 32 characters");
  const payload: TokenPayload = { r: reviewId, a: action, e: Math.floor((now + ttlMs) / 1000), j: randomBytes(12).toString("base64url") };
  const body = `v1.${b64(JSON.stringify(payload))}`;
  return `${body}.${b64(mac(body, secret))}`;
}

export type VerifyResult = { ok: true; payload: TokenPayload } | { ok: false; reason: "malformed" | "signature" | "expired" };

export function verifyToken(token: string, secret: string, now = Date.now()): VerifyResult {
  if (!secret || typeof token !== "string" || token.length > 400) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return { ok: false, reason: "malformed" };
  const body = `${parts[0]}.${parts[1]}`;
  const given = Buffer.from(parts[2], "base64url");
  const want = mac(body, secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return { ok: false, reason: "signature" };
  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!payload || typeof payload.r !== "string" || !/^[a-f0-9]{24}$/.test(payload.r) || (payload.a !== "approve" && payload.a !== "decline") || typeof payload.j !== "string" || typeof payload.e !== "number")
    return { ok: false, reason: "malformed" };
  if (payload.e * 1000 <= now) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}
