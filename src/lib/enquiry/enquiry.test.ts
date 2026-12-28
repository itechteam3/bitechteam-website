import { describe, expect, it, vi } from "vitest";
import { PACKAGES as SITE_PACKAGES, SERVICE_LINES, STAGES as SITE_STAGES } from "../../content/services";
import { prefillFrom } from "./prefill";
import { BUDGETS, PACKAGES, SERVICES, STAGES, START_SERVICES, START_STAGES, normalise, normaliseStart, validate, validateStart } from "./schema";
import { MIN_FILL_MS, RateLimiter, autoReply, escapeHtml, handleEnquiry, teamEmail, toResponse, type Deps, type Env } from "./server";

const valid = {
  type: "quote",
  name: "Ada Obi",
  email: "ada@example.com",
  phone: "+234 801 234 5678",
  service: "software-and-web",
  budget: "300k-1m",
  duration: "1-3-months",
  message: "We need a website for our bakery.",
  consent: "yes",
  elapsed: "8000",
};

const fullEnv: Env = { MONGODB_URI: "mongodb://x", RESEND_API_KEY: "re_x", ENQUIRY_FROM: "BiTechTeam <no-reply@bitechteam.org>", ENQUIRY_TO: "team@example.com", ENQUIRY_IP_SALT: "salt" };

function deps(over: Partial<Deps> = {}): Deps & { sent: unknown[]; saved: unknown[]; logs: string[] } {
  const sent: unknown[] = [];
  const saved: unknown[] = [];
  const logs: string[] = [];
  return {
    env: fullEnv,
    now: () => 1_700_000_000_000,
    save: vi.fn(async (r) => void saved.push(r)),
    sendEmail: vi.fn(async (e) => void sent.push(e)),
    verifyTurnstile: vi.fn(async () => true),
    hash: async (v) => `h:${Buffer.from(v).toString("hex")}`,
    rateLimiter: new RateLimiter(),
    log: (m) => logs.push(m),
    sent,
    saved,
    logs,
    ...over,
  };
}

const post = (body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  new Request("https://x/api/enquiry", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4", ...headers }, body: JSON.stringify(body) });

describe("enquiry validation", () => {
  it("accepts a complete enquiry", () => expect(validate(normalise(valid))).toEqual([]));

  it("reports friendly errors in form order", () => {
    const errors = validate(normalise({ type: "nope", email: "bad", phone: "abc", budget: "x" }));
    expect(errors.map((e) => e.field)).toEqual(["type", "name", "email", "phone", "budget", "message", "consent"]);
    for (const e of errors) expect(e.message.length).toBeGreaterThan(10);
  });

  it("checks lengths", () => {
    const f = (o: object) => validate(normalise({ ...valid, ...o })).map((e) => e.field);
    expect(f({ name: "A" })).toEqual(["name"]);
    expect(f({ name: "A".repeat(101) })).toEqual(["name"]);
    expect(f({ message: "short" })).toEqual(["message"]);
    expect(f({ message: "x".repeat(4001) })).toEqual(["message"]);
    expect(f({ idea: "x".repeat(1001) })).toEqual(["idea"]);
    expect(f({ email: `${"a".repeat(250)}@x.com` })).toEqual(["email"]);
  });

  it("needs a business category for Start a business", () => {
    expect(validate(normalise({ ...valid, type: "start-a-business" })).map((e) => e.field)).toEqual(["category"]);
    expect(validate(normalise({ ...valid, type: "start-a-business", category: "food" }))).toEqual([]);
  });

  it("uses naira-only budgets", () => {
    for (const b of BUDGETS) expect(b.label).not.toMatch(/\$/);
    expect(BUDGETS.filter((b) => b.value !== "not-sure").every((b) => b.label.includes("₦"))).toBe(true);
  });

  it("keeps option lists in step with the site content", () => {
    expect(SERVICES.filter((s) => s.value !== "not-sure").map((s) => s.value)).toEqual(SERVICE_LINES.map((s) => s.slug));
    expect(PACKAGES.map((p) => p.value)).toEqual(SITE_PACKAGES.map((p) => p.slug));
    expect(STAGES.map((s) => s.value)).toEqual(SITE_STAGES.map((s) => s.value));
  });
});

describe("query prefill", () => {
  it("reads the links used across the site", () => {
    expect(prefillFrom("?type=quote&package=web-and-software")).toEqual({ type: "quote", package: "web-and-software", service: "software-and-web" });
    expect(prefillFrom("?type=start-a-business&stage=ready")).toEqual({ type: "start-a-business", stage: "ready" });
    expect(prefillFrom("?type=service&service=data-and-ai-automation")).toEqual({ type: "quote", service: "data-and-ai-automation" });
    expect(prefillFrom("?service=training-and-consultancy")).toEqual({ type: "quote", service: "training-and-consultancy" });
  });
  it("ignores unknown values", () => {
    expect(prefillFrom("?type=<script>&package=nope&stage=x&service=y")).toEqual({});
  });
});

describe("POST /api/enquiry", () => {
  it("stores, emails the team and auto-replies", async () => {
    const d = deps();
    const r = await handleEnquiry(post(valid), d);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(d.sent).toHaveLength(2);
    const [team, reply] = d.sent as { to: string; replyTo: string }[];
    expect(team).toMatchObject({ to: "team@example.com", replyTo: "ada@example.com" });
    expect(reply).toMatchObject({ to: "ada@example.com", replyTo: "bitechteamlimited@gmail.com" });
    const rec = d.saved[0] as Record<string, unknown>;
    expect(rec).toMatchObject({ status: "new", email: "ada@example.com", ipHash: `h:${Buffer.from("1.2.3.4").toString("hex")}`, emails: { team: true, autoReply: true }, sourcePage: "/contact" });
    expect(JSON.stringify(rec)).not.toContain("1.2.3.4");
  });

  it("returns the error shape for invalid input", async () => {
    const r = await handleEnquiry(post({ ...valid, email: "nope", consent: "" }), deps());
    expect(r.status).toBe(400);
    expect(r.body).toEqual({
      message: "Please check the highlighted fields.",
      field: "email",
      errors: [
        { field: "email", message: expect.any(String) },
        { field: "consent", message: expect.any(String) },
      ],
    });
  });

  it("drops honeypot and too-fast submissions quietly", async () => {
    for (const extra of [{ website: "http://spam" }, { elapsed: String(MIN_FILL_MS - 1) }]) {
      const d = deps();
      expect(await handleEnquiry(post({ ...valid, ...extra }), d)).toEqual({ status: 200, body: { ok: true } });
      expect(d.sent).toHaveLength(0);
      expect(d.saved).toHaveLength(0);
    }
  });

  it("accepts a no-JS form post without a fill time", async () => {
    const { elapsed: _e, ...noJs } = valid;
    const body = new URLSearchParams(noJs as Record<string, string>);
    const req = new Request("https://x/api/enquiry", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body });
    const d = deps();
    const r = await handleEnquiry(req, d);
    expect(r.status).toBe(200);
    const res = toResponse(req, r);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/contact/thanks");
  });

  it("checks Turnstile only when the secret is set", async () => {
    const off = deps();
    expect((await handleEnquiry(post(valid), off)).status).toBe(200);
    expect(off.verifyTurnstile).not.toHaveBeenCalled();

    const missing = deps({ env: { ...fullEnv, TURNSTILE_SECRET_KEY: "s" } });
    const r = await handleEnquiry(post(valid), missing);
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ field: "turnstile" });

    const bad = deps({ env: { ...fullEnv, TURNSTILE_SECRET_KEY: "s" }, verifyTurnstile: vi.fn(async () => false) });
    expect((await handleEnquiry(post({ ...valid, "cf-turnstile-response": "t" }), bad)).status).toBe(400);

    const good = deps({ env: { ...fullEnv, TURNSTILE_SECRET_KEY: "s" } });
    expect((await handleEnquiry(post({ ...valid, "cf-turnstile-response": "t" }), good)).status).toBe(200);
    expect(good.verifyTurnstile).toHaveBeenCalledWith("t", "1.2.3.4");
  });

  it("rate limits to 5 per hour per IP", async () => {
    const d = deps();
    for (let i = 0; i < 5; i++) expect((await handleEnquiry(post(valid), d)).status).toBe(200);
    const r = await handleEnquiry(post(valid), d);
    expect(r.status).toBe(429);
    expect(r.body).toMatchObject({ message: expect.stringContaining("bitechteamlimited@gmail.com") });
    expect((await handleEnquiry(post(valid, { "x-forwarded-for": "5.6.7.8" }), d)).status).toBe(200);
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.take("k", 0)).toBe(true);
    expect(limiter.take("k", 500)).toBe(false);
    expect(limiter.take("k", 1001)).toBe(true);
  });

  it("still succeeds when MongoDB is down but the team email went out", async () => {
    const d = deps({ save: vi.fn(async () => Promise.reject(Object.assign(new Error("connect ada@example.com"), { name: "MongoServerSelectionError" }))) });
    expect((await handleEnquiry(post(valid), d)).status).toBe(200);
    expect(d.logs.join("\n")).toContain("save failed (MongoServerSelectionError)");
    expect(d.logs.join("\n")).not.toContain("ada@example.com");
  });

  it("still succeeds when email fails but the enquiry was saved", async () => {
    const d = deps({ sendEmail: vi.fn(async () => Promise.reject(new Error("x"))) });
    expect((await handleEnquiry(post(valid), d)).status).toBe(200);
    expect((d.saved[0] as { emails: unknown }).emails).toEqual({ team: false, autoReply: false });
  });

  it("fails with the email fallback when nothing could be delivered", async () => {
    const d = deps({ save: vi.fn(async () => Promise.reject(new Error("x"))), sendEmail: vi.fn(async () => Promise.reject(new Error("x"))) });
    const r = await handleEnquiry(post(valid), d);
    expect(r.status).toBe(502);
    expect(r.body).toMatchObject({ message: expect.stringContaining("bitechteamlimited@gmail.com"), errors: [] });
  });

  it("rejects unreadable bodies", async () => {
    const req = new Request("https://x/api/enquiry", { method: "POST", headers: { "content-type": "text/plain" }, body: "hi" });
    expect((await handleEnquiry(req, deps())).status).toBe(415);
  });
});

describe("emails", () => {
  const evil = normalise({ ...valid, name: "<img src=x onerror=alert(1)> Bob", message: 'Hi <script>alert("x")</script> & bye' });
  it("escapes HTML", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    for (const e of [teamEmail(evil, fullEnv, "/packages"), autoReply(evil, fullEnv)]) {
      expect(e.html).not.toContain("<script>");
      expect(e.html).not.toContain("<img src=x");
      expect(e.html).toContain("&lt;script&gt;");
    }
  });
  it("keeps subjects on one line", () => {
    expect(teamEmail(normalise({ ...valid, name: "Ada\nBcc: x@y.z" }), fullEnv, "").subject).not.toMatch(/\n/);
  });
});

// ---------------------------------------------------------------------------
// Start a Business form (/start-a-business, Dec 2026 handoff section 4)

const startValid = {
  form: "start-a-business",
  name: "Ada Obi",
  email: "ada@example.com",
  phone: "0801 234 5678",
  contactMethod: "whatsapp",
  stage: "idea",
  businessName: "",
  industry: "Bakery",
  idea: "A bakery selling bread and cakes in Ikeja.",
  services: ["business-planning", "cac-registration"],
  budget: "",
  launchDate: "2027-03-01",
  message: "",
  consent: "yes",
  source: "/start-a-business",
  elapsed: "9000",
};

describe("Start a Business enquiry", () => {
  it("validates with friendly, field-level errors", () => {
    expect(validateStart(normaliseStart(startValid))).toEqual([]);
    const errors = validateStart(normaliseStart({ contactMethod: "phone", launchDate: "soon", services: ["nope"] }));
    expect(errors.map((e) => e.field)).toEqual(["name", "email", "phone", "stage", "industry", "idea", "services", "launchDate", "consent"]);
    for (const e of errors) expect(e.message.length).toBeGreaterThan(10);
    expect(validateStart(normaliseStart({ ...startValid, services: [] })).map((e) => e.field)).toEqual(["services"]);
    // Business name, budget, launch date and extra details are optional.
    expect(validateStart(normaliseStart({ ...startValid, launchDate: "", contactMethod: "email", phone: "" }))).toEqual([]);
  });

  it("offers the handoff's stages and services", () => {
    expect(START_STAGES.map((s) => s.label)).toEqual(["Just an idea", "Preparing to launch", "Already registered", "Operating and looking to improve"]);
    expect(START_SERVICES.map((s) => s.label)).toEqual([
      "Business planning",
      "CAC registration assistance",
      "Domain / hosting",
      "Branding",
      "Website / app",
      "Digital marketing",
      "Business tools / BiManage",
      "Consultancy / other",
    ]);
  });

  it("saves the tag, stage, services, source page and time, and sends both branded emails", async () => {
    const d = deps();
    const r = await handleEnquiry(post(startValid), d);
    expect(r).toEqual({ status: 200, body: { ok: true }, start: true });
    const rec = d.saved[0] as Record<string, unknown>;
    expect(rec).toMatchObject({
      type: "start-a-business",
      tag: "Start a Business",
      stage: "idea",
      services: ["business-planning", "cac-registration"],
      sourcePage: "/start-a-business",
      status: "new",
      industry: "Bakery",
      contactMethod: "whatsapp",
      launchDate: "2027-03-01",
    });
    expect(rec.createdAt).toEqual(new Date(1_700_000_000_000));
    const [team, reply] = d.sent as { to: string; replyTo: string; subject: string; html: string; text: string }[];
    expect(team).toMatchObject({ to: "team@example.com", replyTo: "ada@example.com" });
    expect(team.subject).toContain("Start a Business");
    expect(team.text).toContain("CAC registration assistance");
    expect(reply).toMatchObject({ to: "ada@example.com", replyTo: "bitechteamlimited@gmail.com" });
    // Never claims anything has started or been bought.
    expect(reply.text).toMatch(/Nothing has been registered or purchased yet/);
    expect(reply.text).not.toMatch(/registration has started|you have purchased/i);
  });

  it("keeps a no-JS post's repeated checkboxes and lands on the start thanks page", async () => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(startValid)) {
      if (k === "elapsed") continue;
      if (Array.isArray(v)) v.forEach((x) => body.append(k, x));
      else body.append(k, String(v));
    }
    const req = new Request("https://x/api/enquiry", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body });
    const d = deps();
    const r = await handleEnquiry(req, d);
    expect((d.saved[0] as { services: string[] }).services).toEqual(["business-planning", "cac-registration"]);
    expect(toResponse(req, r).headers.get("location")).toBe("/start-a-business/thanks");
  });

  it("tags a Start a business enquiry sent from /contact too", async () => {
    const d = deps();
    await handleEnquiry(post({ ...valid, type: "start-a-business", category: "food" }), d);
    expect(d.saved[0]).toMatchObject({ type: "start-a-business", tag: "Start a Business" });
  });
});
