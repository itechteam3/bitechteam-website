// Reviews: validation, spam checks, photo rules, signed single-use moderation
// links (GET confirm, POST act), audit entries, deploy hook debounce and the
// build-time visibility rules. All data here is fixtures inside the test.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CONSENT_TEXT, normaliseReview, photoProblem, validateReview } from "./schema";
import { signToken, verifyToken, TOKEN_TTL_MS } from "./token";
import { RateLimiter, handleReview, moderateGet, moderatePost, sniffImage, type AuditRecord, type Deps, type ReviewRecord, PHOTO_UNAVAILABLE } from "./server";
import { reviewEmail } from "./email";
import { photoUrl, ratingSummary, reviewsVisible, toPublished } from "./published";
import { triggerDeploy } from "./deploy";
import { signParams } from "./cloudinary";

const SECRET = "test-review-token-secret-0123456789abcdef";
const T0 = Date.UTC(2026, 11, 25, 12, 0, 0);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4]);

const valid = { name: "Ada Obi", company: "Founder, Ada's Kitchen", service: "software-and-web", rating: "5", text: "BiTechTeam built our ordering site quickly and kept us informed.", consent: "on", elapsed: "9000" };

function fakeDeps(over: Partial<Deps> = {}) {
  const store = new Map<string, ReviewRecord>();
  const audit: AuditRecord[] = [];
  const emails: { subject: string; html: string; text: string }[] = [];
  const deploys: string[] = [];
  let n = 0;
  const deps: Deps = {
    env: { MONGODB_URI: "mongodb://x", RESEND_API_KEY: "re_x", ENQUIRY_FROM: "BiTechTeam <no-reply@bitechteam.org>", ENQUIRY_TO: "team@example.com", REVIEW_TOKEN_SECRET: SECRET, ENQUIRY_IP_SALT: "salt" },
    now: () => T0,
    insertReview: async (r) => {
      const id = (++n).toString(16).padStart(24, "a");
      store.set(id, { ...r, _id: id, usedTokens: [...r.usedTokens], history: [...r.history] });
      return id;
    },
    findReview: async (id) => store.get(id) ?? null,
    moderate: async (id, action, jti, at) => {
      const r = store.get(id);
      if (!r || r.status !== "pending" || r.usedTokens.includes(jti)) return null;
      const to = action === "approve" ? "approved" : "declined";
      Object.assign(r, { status: to, moderatedAt: at, moderatedBy: "email link", updatedAt: at });
      r.usedTokens.push(jti);
      r.history.push({ action, from: "pending", to, by: "email link", at });
      return r;
    },
    insertAudit: async (a) => void audit.push(a),
    uploadPhoto: async () => ({ publicId: "bitechteam/reviews/x", url: "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/bitechteam/reviews/x.png", width: 400, height: 400 }),
    sendEmail: async (e) => void emails.push(e),
    verifyTurnstile: async () => true,
    hash: async (v) => `h:${v}`,
    rateLimiter: new RateLimiter(3, 3600_000),
    triggerDeploy: async (r) => void deploys.push(r),
    log: () => {},
    ...over,
  };
  return { deps, store, audit, emails, deploys };
}

const form = (fields: Record<string, string>, photo?: { bytes: Uint8Array; type: string; name?: string }, headers: Record<string, string> = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  if (photo) fd.set("photo", new Blob([photo.bytes as Uint8Array<ArrayBuffer>], { type: photo.type }), photo.name ?? "p.png");
  return new Request("http://site.test/api/review", { method: "POST", body: fd, headers: { accept: "application/json", "x-forwarded-for": "1.2.3.4", ...headers } });
};

describe("validation", () => {
  it("accepts a complete review", () => expect(validateReview(normaliseReview(valid))).toEqual([]));
  it("requires name, service, rating 1–5, 20–1000 characters and consent", () => {
    const errs = validateReview(normaliseReview({ name: "", service: "bogus", rating: "6", text: "too short", consent: "" }));
    expect(errs.map((e) => e.field)).toEqual(["name", "service", "rating", "text", "consent"]);
    expect(validateReview(normaliseReview({ ...valid, text: "x".repeat(1001) }))[0].field).toBe("text");
    expect(validateReview(normaliseReview({ ...valid, rating: "2.5" }))[0].field).toBe("rating");
    expect(validateReview(normaliseReview({ ...valid, service: "other" }))).toEqual([]);
  });
  it("consent is required, and the stored text is exactly the agreed wording", async () => {
    const { deps, store } = fakeDeps();
    const r = await handleReview(form({ ...valid, consent: "" }), deps);
    expect(r.status).toBe(400);
    expect((r.body as { field?: string }).field).toBe("consent");
    expect(store.size).toBe(0);
    await handleReview(form(valid), deps);
    const saved = [...store.values()][0];
    expect(CONSENT_TEXT).toBe("I agree BiTechTeam may publish my name, company and review on its website");
    expect(saved.consentText).toBe(CONSENT_TEXT);
    expect(saved.consent).toBe(true);
    expect(saved.consentAt).toEqual(new Date(T0));
  });
  it("photo rules: JPG/PNG/WebP up to 3 MB, real bytes checked", () => {
    expect(photoProblem({ size: 10, type: "image/gif" })).toMatch(/JPG, PNG or WebP/);
    expect(photoProblem({ size: 3 * 1024 * 1024 + 1, type: "image/png" })).toMatch(/3 MB/);
    expect(photoProblem({ size: 1000, type: "image/webp" })).toBeNull();
    expect(sniffImage(PNG)).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>"))).toBeNull();
  });
});

describe("submit", () => {
  it("saves as pending (never published), hashes the IP, emails the team", async () => {
    const { deps, store, emails, deploys } = fakeDeps();
    const r = await handleReview(form(valid), deps);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    const saved = [...store.values()][0];
    expect(saved.status).toBe("pending");
    expect(saved.ipHash).toBe("h:1.2.3.4");
    expect(JSON.stringify({ ...saved, ipHash: null })).not.toContain("1.2.3.4");
    expect(emails).toHaveLength(1);
    expect(emails[0].text).toMatch(/Approve: .*\/api\/review-moderate\?token=/);
    expect(deploys).toEqual([]);
  });
  it("honeypot and too-fast submissions look successful but store nothing", async () => {
    const { deps, store, emails } = fakeDeps();
    expect((await handleReview(form({ ...valid, website: "spam.example" }), deps)).status).toBe(200);
    expect((await handleReview(form({ ...valid, elapsed: "800" }), deps)).status).toBe(200);
    expect(store.size).toBe(0);
    expect(emails).toHaveLength(0);
  });
  it("rate limits per IP (3 an hour)", async () => {
    const { deps } = fakeDeps();
    for (let i = 0; i < 3; i++) expect((await handleReview(form(valid), deps)).status).toBe(200);
    expect((await handleReview(form(valid), deps)).status).toBe(429);
    expect((await handleReview(form(valid, undefined, { "x-forwarded-for": "5.6.7.8" }), deps)).status).toBe(200);
  });
  it("checks Turnstile when the secret is set", async () => {
    const { deps } = fakeDeps({ verifyTurnstile: async () => false });
    deps.env.TURNSTILE_SECRET_KEY = "x";
    const r = await handleReview(form(valid), deps);
    expect(r.status).toBe(400);
    expect((r.body as { field?: string }).field).toBe("turnstile");
  });
  it("uploads the photo when Cloudinary is set; without it keeps the review and says so", async () => {
    const up = vi.fn(async () => ({ publicId: "p", url: "https://res.cloudinary.com/d/image/upload/f_auto,q_auto/p.png", width: 1, height: 1 }));
    const a = fakeDeps({ uploadPhoto: up });
    Object.assign(a.deps.env, { CLOUDINARY_CLOUD_NAME: "d", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" });
    expect((await handleReview(form(valid, { bytes: PNG, type: "image/png" }), a.deps)).status).toBe(200);
    expect(up).toHaveBeenCalledOnce();
    expect([...a.store.values()][0].photo?.publicId).toBe("p");

    const b = fakeDeps({ uploadPhoto: up });
    const r = await handleReview(form(valid, { bytes: PNG, type: "image/png" }), b.deps);
    expect(r).toEqual({ status: 200, body: { ok: true, photoSkipped: PHOTO_UNAVAILABLE } });
    expect([...b.store.values()][0].photo).toBeNull();
    expect(up).toHaveBeenCalledOnce();
  });
  it("refuses a file that isn't really an image", async () => {
    const { deps } = fakeDeps();
    const r = await handleReview(form(valid, { bytes: new TextEncoder().encode("<svg onload=alert(1)></svg>!!"), type: "image/png" }), deps);
    expect(r.status).toBe(400);
    expect((r.body as { field?: string }).field).toBe("photo");
  });
});

describe("tokens", () => {
  const id = "a".repeat(24);
  it("sign and verify", () => {
    const t = signToken(id, "approve", SECRET, T0);
    const v = verifyToken(t, SECRET, T0 + 1000);
    expect(v.ok && v.payload.r === id && v.payload.a === "approve").toBe(true);
  });
  it("expire after 7 days", () => {
    const t = signToken(id, "approve", SECRET, T0);
    expect(verifyToken(t, SECRET, T0 + TOKEN_TTL_MS - 1000).ok).toBe(true);
    expect(verifyToken(t, SECRET, T0 + TOKEN_TTL_MS + 1000)).toEqual({ ok: false, reason: "expired" });
  });
  it("reject tampering and the wrong secret", () => {
    const t = signToken(id, "decline", SECRET, T0);
    const [v, p, s] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, "base64url").toString()), a: "approve" })).toString("base64url");
    expect(verifyToken(`${v}.${forged}.${s}`, SECRET, T0).ok).toBe(false);
    expect(verifyToken(t, `${SECRET}x`, T0).ok).toBe(false);
    expect(verifyToken("nonsense", SECRET, T0).ok).toBe(false);
  });
  it("need a 32+ character secret", () => expect(() => signToken(id, "approve", "short")).toThrow());
});

describe("email-link moderation", () => {
  async function setup() {
    const f = fakeDeps();
    await handleReview(form(valid), f.deps);
    const id = [...f.store.keys()][0];
    const approve = signToken(id, "approve", SECRET, T0);
    const decline = signToken(id, "decline", SECRET, T0);
    const post = (token: string) => new Request("http://site.test/api/review-moderate", { method: "POST", body: new URLSearchParams({ token }), headers: { "user-agent": "test-agent" } });
    return { ...f, id, approve, decline, post };
  }

  it("GET only shows a confirmation page with a POST form; nothing changes", async () => {
    const s = await setup();
    const r = await moderateGet(s.approve, s.deps);
    expect(r.status).toBe(200);
    expect(r.html).toMatch(/<form method="post" action="\/api\/review-moderate">/);
    expect(r.html).toContain("Approve review");
    expect(s.store.get(s.id)!.status).toBe("pending");
    expect(s.audit).toHaveLength(0);
    expect(s.deploys).toHaveLength(0);
  });

  it("POST approves, records moderatedBy + audit (admin_audit shape), triggers a rebuild", async () => {
    const s = await setup();
    const r = await moderatePost(s.post(s.approve), s.deps);
    expect(r.status).toBe(200);
    const rec = s.store.get(s.id)!;
    expect(rec.status).toBe("approved");
    expect(rec.moderatedBy).toBe("email link");
    expect(rec.moderatedAt).toEqual(new Date(T0));
    expect(s.audit).toHaveLength(1);
    expect(s.audit[0]).toMatchObject({ actor: null, actorName: "Email link", action: "review.approve", targetType: "review", targetId: s.id, changes: { status: { from: "pending", to: "approved" } } });
    expect(Object.keys(s.audit[0]).sort()).toEqual(["action", "actor", "actorEmail", "actorName", "actorRole", "changes", "createdAt", "ip", "summary", "targetId", "targetType", "userAgent"]);
    expect(s.deploys).toHaveLength(1);
  });

  it("links are single use, and the other link stops working once handled", async () => {
    const s = await setup();
    expect((await moderatePost(s.post(s.approve), s.deps)).status).toBe(200);
    expect((await moderatePost(s.post(s.approve), s.deps)).status).toBe(409);
    expect((await moderateGet(s.approve, s.deps)).status).toBe(409);
    expect((await moderatePost(s.post(s.decline), s.deps)).status).toBe(409);
    expect(s.store.get(s.id)!.status).toBe("approved");
    expect(s.audit).toHaveLength(1);
  });

  it("decline keeps the review (hidden) and does not rebuild", async () => {
    const s = await setup();
    expect((await moderatePost(s.post(s.decline), s.deps)).status).toBe(200);
    expect(s.store.get(s.id)!.status).toBe("declined");
    expect(s.audit[0].action).toBe("review.decline");
    expect(s.deploys).toHaveLength(0);
  });

  it("expired and forged links are refused", async () => {
    const s = await setup();
    const later = { ...s.deps, now: () => T0 + TOKEN_TTL_MS + 1 };
    expect((await moderateGet(s.approve, later)).status).toBe(410);
    expect((await moderatePost(s.post(s.approve.slice(0, -2) + "xx"), s.deps)).status).toBe(400);
    expect(s.store.get(s.id)!.status).toBe("pending");
  });
});

describe("escaping", () => {
  it("the notification email escapes everything the visitor typed", () => {
    const evil = "<script>alert(1)</script>\"'&";
    const e = reviewEmail(
      { _id: "a".repeat(24), name: evil, company: evil, service: "software-and-web", rating: 4, text: `${evil}\nline two`, photo: null, consentText: CONSENT_TEXT, consentAt: new Date(T0), createdAt: new Date(T0) },
      { ENQUIRY_FROM: "x@y.z" },
      { approve: "A.B.C", decline: "D.E.F" },
      T0,
    );
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;&amp;");
    expect(e.html).toContain("line two");
    expect(e.subject).not.toMatch(/[\r\n]/);
    expect(e.html).toContain("Approve");
    expect(e.html).toContain("Reject");
    expect(e.html).toContain("Driven by Innovation. Built for Growth.");
    expect(e.html).toContain("prefers-color-scheme:dark");
    expect(e.text).toContain("Reject: https://");
  });
  it("the confirmation page escapes the review", async () => {
    const f = fakeDeps();
    await handleReview(form({ ...valid, name: "<img src=x onerror=alert(1)>" }), f.deps);
    const id = [...f.store.keys()][0];
    const r = await moderateGet(signToken(id, "approve", SECRET, T0), f.deps);
    expect(r.html).not.toContain("<img src=x");
    expect(r.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("visibility (build time)", () => {
  const row = (over: Record<string, unknown> = {}) => ({ _id: "x", name: "N", company: "", service: "software-and-web", rating: 5, text: "Great work, delivered on time.", status: "approved", consent: true, createdAt: new Date(T0), photo: null, ...over });
  it("only approved reviews with consent are published", () => {
    const list = toPublished([row(), row({ status: "pending" }), row({ status: "declined" }), row({ consent: false }), row({ consent: "true" }), row({ rating: 9 })]);
    expect(list).toHaveLength(1);
  });
  it("0 approved: nothing shows; 1: page + links, no summary; 3: summary with average + count", () => {
    expect(reviewsVisible(toPublished([]))).toBe(false);
    expect(ratingSummary(toPublished([]))).toBeNull();
    const one = toPublished([row()]);
    expect(reviewsVisible(one)).toBe(true);
    expect(ratingSummary(one)).toBeNull();
    const three = toPublished([row({ rating: 5 }), row({ rating: 4 }), row({ rating: 4 })]);
    expect(ratingSummary(three)).toEqual({ average: 4.3, count: 3 });
  });
  it("photos are Cloudinary only, sized f_auto,q_auto,w_160", () => {
    const [r] = toPublished([row({ photo: { url: "https://res.cloudinary.com/d/image/upload/f_auto,q_auto/v1/p.png", width: 1, height: 1 } })]);
    expect(photoUrl(r.photo!.url)).toBe("https://res.cloudinary.com/d/image/upload/f_auto,q_auto,c_fill,g_auto,w_160,h_160/v1/p.png");
    expect(toPublished([row({ photo: { url: "https://evil.example/p.png" } })])[0].photo).toBeNull();
  });
  it("no seeded or sample reviews anywhere in src/content", () => {
    const dir = "src/content";
    for (const f of readdirSync(dir).filter((n) => !n.endsWith(".test.ts"))) {
      const src = readFileSync(join(dir, f), "utf8");
      expect(src, f).not.toMatch(/\brating\s*:\s*[1-5]\b/);
      expect(src, f).not.toMatch(/TESTIMONIALS|kind:\s*"quote"/);
    }
  });
});

describe("deploy hook", () => {
  it("is debounced through the claim and skipped when not configured", async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 201 }));
    let last = 0;
    const deps = { hookUrl: "https://api.vercel.com/v1/integrations/deploy/prj/abc", now: () => T0, fetch: fetchFn as unknown as typeof fetch, log: () => {}, claim: async (now: number, w: number) => (now - last >= w ? ((last = now), true) : false) };
    expect(await triggerDeploy(deps, "a")).toBe("started");
    expect(await triggerDeploy(deps, "b")).toBe("skipped");
    expect(fetchFn).toHaveBeenCalledOnce();
    expect(await triggerDeploy({ ...deps, hookUrl: "" }, "c")).toBe("not-configured");
  });
  it("Cloudinary signature matches the documented algorithm", () => {
    // Cloudinary docs example: sha1("public_id=sample_image&timestamp=1315060510abcd")
    expect(signParams({ timestamp: 1315060510, public_id: "sample_image" }, "abcd")).toBe("b4ad47fb4e25c7bf5f92a20089f9db59bc302313");
  });
});
