// Newsletter sign-up (double opt-in), confirm and unsubscribe, with fakes for
// MongoDB, Resend and Turnstile. Also the daily blog wake (cron) endpoint.
import { describe, expect, it } from "vitest";
import { handleWake, scheduledCheckUrl } from "../blog-wake";
import type { NewsletterEmail } from "./email";
import { CONSENT_TEXT, MAX_CONFIRM_SENDS, RATE_LIMIT, RateLimiter, confirmGet, confirmPost, handleSubscribe, subscribeResponse, unsubscribeGet, unsubscribePost, type Deps, type Env, type Subscriber } from "./server";
import { CONFIRM_TTL_MS, confirmToken, unsubscribeToken, verifyNewsletterToken } from "./token";

const SECRET = "x".repeat(40);
const ENV: Env = { MONGODB_URI: "mongodb://test", RESEND_API_KEY: "re_test", ENQUIRY_FROM: "BiTechTeam <no-reply@bitechteam.org>", ENQUIRY_IP_SALT: "salt", NEWSLETTER_TOKEN_SECRET: SECRET, PUBLIC_SITE_URL: "https://www.bitechteam.org" };

function world(env: Env = ENV, t0 = Date.UTC(2026, 11, 28, 12)) {
  const db = new Map<string, Subscriber>();
  const sent: NewsletterEmail[] = [];
  const logs: string[] = [];
  let n = 0;
  let clock = t0;
  const deps: Deps = {
    env,
    now: () => clock,
    hash: async (v) => `h:${v}`,
    rateLimiter: new RateLimiter(RATE_LIMIT.max, RATE_LIMIT.windowMs),
    verifyTurnstile: async (token) => token === "good",
    sendEmail: async (e) => void sent.push(e),
    newNonce: () => `nonce${++n}`,
    findByEmail: async (email) => [...db.values()].find((s) => s.email === email) ?? null,
    findById: async (id) => db.get(id) ?? null,
    insert: async (s) => {
      const id = (db.size + 1).toString(16).padStart(24, "0");
      db.set(id, { ...s, _id: id });
      return id;
    },
    update: async (id, expect, set, history) => {
      const s = db.get(id);
      if (!s) return null;
      if (expect.status && s.status !== expect.status) return null;
      if (expect.confirmNonce && s.confirmNonce !== expect.confirmNonce) return null;
      const next = { ...s, ...set, history: history ? [...s.history, history] : s.history };
      db.set(id, next);
      return next;
    },
    log: (m) => void logs.push(m),
  };
  return { db, sent, logs, deps, tick: (ms: number) => (clock += ms), first: () => [...db.values()][0]! };
}

const post = (body: Record<string, unknown>, ip = "1.2.3.4") =>
  new Request("https://www.bitechteam.org/api/newsletter", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });
const valid = { email: "  Person@Example.com ", consent: "on", source: "/about" };
const tokenIn = (e: NewsletterEmail, path: string) => decodeURIComponent(new RegExp(`${path}\\?token=([^"&\\s]+)`).exec(e.text)![1]);
const form = (url: string, fields: Record<string, string>) => new Request(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields).toString() });
const CONFIRM = "https://www.bitechteam.org/api/newsletter-confirm";
const UNSUB = "https://www.bitechteam.org/api/newsletter-unsubscribe";

describe("newsletter sign-up", () => {
  it("requires a valid email and the consent box", async () => {
    const w = world();
    const r1 = await handleSubscribe(post({ email: "person@example.com" }), w.deps);
    expect(r1.status).toBe(400);
    expect(r1.body).toMatchObject({ field: "consent" });
    const r2 = await handleSubscribe(post({ email: "nope", consent: "on" }), w.deps);
    expect(r2.status).toBe(400);
    expect(r2.body).toMatchObject({ field: "email" });
    expect(w.db.size).toBe(0);
    expect(w.sent).toHaveLength(0);
  });

  it("stores a pending subscriber with the minimum data and sends a branded confirmation with an unsubscribe link", async () => {
    const w = world();
    const r = await handleSubscribe(post(valid), w.deps);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    const s = w.first();
    expect(s).toMatchObject({ email: "person@example.com", status: "pending", consentText: CONSENT_TEXT, sourcePage: "/about", ipHash: "h:1.2.3.4", confirmedAt: null, unsubscribedAt: null });
    expect(s.history).toEqual([{ from: null, to: "pending", by: "website", at: expect.any(Date) }]);
    expect(Object.keys(s).sort()).toEqual(["_id", "confirmNonce", "confirmSentAt", "confirmSends", "confirmedAt", "consentAt", "consentText", "createdAt", "email", "history", "ipHash", "sourcePage", "status", "unsubscribedAt", "updatedAt"].sort());
    expect(w.sent).toHaveLength(1);
    const e = w.sent[0];
    expect(e.to).toBe("person@example.com");
    expect(e.html).toContain("/email/bitechteam-logo-white.png");
    expect(e.html).toContain("/api/newsletter-confirm?token=");
    expect(e.html).toContain("/api/newsletter-unsubscribe?token=");
    expect(e.headers["List-Unsubscribe"]).toMatch(/^<https:\/\/www\.bitechteam\.org\/api\/newsletter-unsubscribe\?token=/);
    expect(e.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("drops honeypot submissions silently", async () => {
    const w = world();
    const r = await handleSubscribe(post({ ...valid, website: "spam.example" }), w.deps);
    expect(r.status).toBe(200);
    expect(w.db.size).toBe(0);
    expect(w.sent).toHaveLength(0);
  });

  it("requires Turnstile when the secret is set", async () => {
    const w = world({ ...ENV, TURNSTILE_SECRET_KEY: "ts" });
    expect((await handleSubscribe(post(valid), w.deps)).status).toBe(400);
    expect((await handleSubscribe(post({ ...valid, "cf-turnstile-response": "bad" }), w.deps)).status).toBe(400);
    expect(w.db.size).toBe(0);
    expect((await handleSubscribe(post({ ...valid, "cf-turnstile-response": "good" }), w.deps)).status).toBe(200);
    expect(w.db.size).toBe(1);
  });

  it(`rate-limits per IP (${RATE_LIMIT.max} an hour)`, async () => {
    const w = world();
    for (let i = 0; i < RATE_LIMIT.max; i++) expect((await handleSubscribe(post({ ...valid, email: `p${i}@example.com` }), w.deps)).status).toBe(200);
    expect((await handleSubscribe(post({ ...valid, email: "late@example.com" }), w.deps)).status).toBe(429);
    expect((await handleSubscribe(post({ ...valid, email: "other@example.com" }, "9.9.9.9"), w.deps)).status).toBe(200);
  });

  it("answers the same for a confirmed address and sends nothing (no enumeration)", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const res = await confirmPost(form(CONFIRM, { token: tokenIn(w.sent[0], "newsletter-confirm") }), w.deps);
    expect(res.status).toBe(303);
    const before = w.sent.length;
    const again = await handleSubscribe(post(valid, "5.5.5.5"), w.deps);
    expect(again).toEqual({ status: 200, body: { ok: true } });
    expect(w.sent.length).toBe(before);
    expect(w.first().status).toBe("confirmed");
  });

  it(`resends to a pending address at most ${MAX_CONFIRM_SENDS} times a day`, async () => {
    const w = world();
    for (let i = 0; i < 5; i++) await handleSubscribe(post(valid, `10.0.0.${i}`), w.deps);
    expect(w.sent).toHaveLength(MAX_CONFIRM_SENDS);
    w.tick(24 * 60 * 60 * 1000 + 1);
    await handleSubscribe(post(valid, "10.0.1.1"), w.deps);
    expect(w.sent).toHaveLength(MAX_CONFIRM_SENDS + 1);
  });

  it("refuses politely when it isn't configured", async () => {
    const w = world({ ...ENV, NEWSLETTER_TOKEN_SECRET: "short" });
    expect((await handleSubscribe(post(valid), w.deps)).status).toBe(503);
  });

  it("no-JS posts land on /newsletter/thanks", async () => {
    const w = world();
    const req = form("https://www.bitechteam.org/api/newsletter", { email: "a@example.com", consent: "on" });
    const res = subscribeResponse(req, await handleSubscribe(req, w.deps));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/newsletter/thanks");
  });
});

describe("double opt-in confirmation", () => {
  it("GET shows a one-click page (button + hash-allowed script); POST confirms and sends the welcome email", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const token = tokenIn(w.sent[0], "newsletter-confirm");
    const page = await confirmGet(new Request(`${CONFIRM}?token=${encodeURIComponent(token)}`), w.deps);
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('<form id="go" method="post" action="/api/newsletter-confirm">');
    expect(page.headers.get("content-security-policy")).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(w.first().status).toBe("pending"); // GET alone changes nothing (email scanners)
    const res = await confirmPost(form(CONFIRM, { token }), w.deps);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/newsletter/confirmed");
    expect(w.first()).toMatchObject({ status: "confirmed", confirmNonce: null });
    expect(w.first().confirmedAt).toBeInstanceOf(Date);
    expect(w.sent[1].subject).toMatch(/subscribed/);
    expect(w.sent[1].html).toContain("/api/newsletter-unsubscribe?token=");
    expect(w.sent[1].headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("confirmation links expire after 48 hours", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const token = tokenIn(w.sent[0], "newsletter-confirm");
    w.tick(CONFIRM_TTL_MS + 1000);
    expect((await confirmGet(new Request(`${CONFIRM}?token=${encodeURIComponent(token)}`), w.deps)).status).toBe(410);
    expect((await confirmPost(form(CONFIRM, { token }), w.deps)).status).toBe(410);
    expect(w.first().status).toBe("pending");
  });

  it("an old confirmation link can't resubscribe someone who unsubscribed, or beat a newer link", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const oldToken = tokenIn(w.sent[0], "newsletter-confirm");
    // Unsubscribe from the confirmation email, then try the old confirm link.
    await unsubscribePost(form(UNSUB, { token: tokenIn(w.sent[0], "newsletter-unsubscribe") }), w.deps);
    expect(w.first().status).toBe("unsubscribed");
    expect((await confirmPost(form(CONFIRM, { token: oldToken }), w.deps)).status).toBe(409);
    expect(w.first().status).toBe("unsubscribed");
    // Signing up again gives a new nonce: the old link still doesn't work, the new one does.
    await handleSubscribe(post(valid, "7.7.7.7"), w.deps);
    expect(w.first().status).toBe("pending");
    expect(w.first().history.map((h) => h.to)).toEqual(["pending", "unsubscribed", "pending"]);
    expect((await confirmPost(form(CONFIRM, { token: oldToken }), w.deps)).status).toBe(409);
    const fresh = tokenIn(w.sent[w.sent.length - 1], "newsletter-confirm");
    expect((await confirmPost(form(CONFIRM, { token: fresh }), w.deps)).status).toBe(303);
    expect(w.first().status).toBe("confirmed");
  });

  it("refuses tampered or wrong-purpose tokens", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const unsub = tokenIn(w.sent[0], "newsletter-unsubscribe");
    expect((await confirmPost(form(CONFIRM, { token: unsub }), w.deps)).status).toBe(400);
    const t = tokenIn(w.sent[0], "newsletter-confirm");
    expect((await confirmPost(form(CONFIRM, { token: t.slice(0, -2) + "AA" }), w.deps)).status).toBe(400);
    expect(verifyNewsletterToken(confirmToken("a".repeat(24), "n", SECRET), "c", "y".repeat(40)).ok).toBe(false);
  });
});

describe("unsubscribe", () => {
  it("GET shows the one-click page, POST unsubscribes and is idempotent", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const token = tokenIn(w.sent[0], "newsletter-unsubscribe");
    const page = await unsubscribeGet(new Request(`${UNSUB}?token=${encodeURIComponent(token)}`), w.deps);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('action="/api/newsletter-unsubscribe"');
    expect(w.first().status).toBe("pending");
    const r1 = await unsubscribePost(form(UNSUB, { token }), w.deps);
    expect(r1.status).toBe(303);
    expect(r1.headers.get("location")).toBe("/newsletter/unsubscribed");
    expect(w.first().status).toBe("unsubscribed");
    expect(w.first().unsubscribedAt).toBeInstanceOf(Date);
    const r2 = await unsubscribePost(form(UNSUB, { token }), w.deps);
    expect(r2.status).toBe(303);
    expect(w.first().history.filter((h) => h.to === "unsubscribed")).toHaveLength(1);
  });

  it("supports RFC 8058 one-click POST (token in the URL) and never expires", async () => {
    const w = world();
    await handleSubscribe(post(valid), w.deps);
    const token = tokenIn(w.sent[0], "newsletter-unsubscribe");
    w.tick(5 * 365 * 24 * 60 * 60 * 1000);
    const res = await unsubscribePost(form(`${UNSUB}?token=${encodeURIComponent(token)}`, { "List-Unsubscribe": "One-Click" }), w.deps);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("Unsubscribed.");
    expect(w.first().status).toBe("unsubscribed");
  });

  it("refuses an invalid token", async () => {
    const w = world();
    expect((await unsubscribePost(form(UNSUB, { token: "v1.abc.def" }), w.deps)).status).toBe(400);
    expect((await unsubscribeGet(new Request(`${UNSUB}?token=nope`), w.deps)).status).toBe(400);
    expect(verifyNewsletterToken(unsubscribeToken("b".repeat(24), SECRET), "u", SECRET).ok).toBe(true);
  });
});

describe("blog wake (daily cron)", () => {
  const env = { CRON_SECRET: "c".repeat(32), CONTENT_API_URL: "https://bitechteam-admin.onrender.com/admin/api/public/content", CONTENT_READ_TOKEN: "t".repeat(32) };
  const req = (auth?: string) => new Request("https://www.bitechteam.org/api/blog-wake", { headers: auth ? { authorization: auth } : {} });

  it("needs the cron secret", async () => {
    let called = 0;
    const f = (async () => (called++, Response.json({ released: 0 }))) as unknown as typeof fetch;
    expect((await handleWake(req(), env, f)).status).toBe(401);
    expect((await handleWake(req("Bearer wrong"), env, f)).status).toBe(401);
    expect((await handleWake(req(`Bearer ${env.CRON_SECRET}`), { ...env, CRON_SECRET: "" }, f)).status).toBe(401);
    expect(called).toBe(0);
  });

  it("asks the admin's scheduled-check with the content token and passes on the count", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const f = (async (url: string, init: RequestInit) => (calls.push({ url, init }), Response.json({ released: 2 }))) as unknown as typeof fetch;
    const res = await handleWake(req(`Bearer ${env.CRON_SECRET}`), env, f);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, released: 2 });
    expect(calls[0].url).toBe("https://bitechteam-admin.onrender.com/admin/api/public/scheduled-check");
    expect(calls[0].init.method).toBe("POST");
    expect((calls[0].init.headers as Record<string, string>)["x-content-token"]).toBe(env.CONTENT_READ_TOKEN);
    expect(scheduledCheckUrl("https://x.example/other")).toBeNull();
  });
});
