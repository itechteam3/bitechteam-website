// The build-time CMS fetch: wake + retry timing, strict publish builds
// (fail on feed down / invalid / stale), lenient normal builds (fall back
// with a loud warning, per section).
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CmsFeedError, fetchWithWake, loadFeed, run, validateFeed } from "./fetch-content.mjs";

const feed = (over: Record<string, unknown> = {}) => ({
  version: 1,
  publishId: 7,
  generatedAt: "2027-01-10T10:00:00.000Z",
  team: [{ name: "Samuel Inyima", role: "Founder / CEO", photo: null, photoSlug: "samuel-inyima" }],
  services: [{ slug: "software-and-web", title: "Software & Web", number: "01", summary: "S", heroLead: "L", heroLeadPhone: "", outcomes: [], scope: [{ title: "Discovery & UX", titlePhone: "", body: "B", bodyPhone: "" }], icon: "code", featured: true }],
  faqs: [{ question: "Q?", answer: "A", category: "services", help: "" }],
  careers: [],
  ...over,
});
const env = (o: Record<string, string> = {}) => ({ CONTENT_API_URL: "https://admin.test/admin/api/public/content", CONTENT_READ_TOKEN: "t".repeat(20), ...o });
const ok = (data: unknown) => async () => new Response(JSON.stringify(data), { status: 200 });
const down = async () => {
  throw new Error("connect ECONNREFUSED");
};

/** A fake clock: sleep() advances it; each request "takes" reqMs. */
function clock(reqMs = 0) {
  let t = 0;
  const sleeps: number[] = [];
  return {
    now: () => t,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      t += ms;
    },
    tick: () => (t += reqMs),
    sleeps,
  };
}
const quiet = { log: () => undefined, warn: () => undefined };

describe("wake + retry", () => {
  it("retries after 5, 10, 15, 20, 30 and 40 s within ~2 minutes, then gives up", async () => {
    const c = clock();
    let calls = 0;
    const r = await fetchWithWake({ url: "u", token: "t", fetchImpl: async () => (calls++, c.tick(), down()), sleep: c.sleep, now: c.now, log: () => undefined });
    expect(r.error).toMatch(/ECONNREFUSED/);
    expect(c.sleeps).toEqual([5000, 10000, 15000, 20000, 30000]); // 80 s waited; +40 s would pass 120 s
    expect(calls).toBe(6);
  });

  it("a sleeping admin that answers on the third try is used", async () => {
    const c = clock();
    let calls = 0;
    const r = await fetchWithWake({ url: "u", token: "t", fetchImpl: async () => (++calls < 3 ? down() : new Response(JSON.stringify(feed()), { status: 200 })), sleep: c.sleep, now: c.now, log: () => undefined });
    expect(r.data).toBeTruthy();
    expect(c.sleeps).toEqual([5000, 10000]);
  });

  it("counts slow requests (Render waking ~50 s) against the 2-minute budget", async () => {
    const c = clock(50_000);
    let calls = 0;
    const r = await fetchWithWake({ url: "u", token: "t", fetchImpl: async () => (calls++, c.tick(), down()), sleep: c.sleep, now: c.now, log: () => undefined });
    expect(r.error).toMatch(/gave up after/);
    expect(calls).toBe(3);
  });

  it("sends the read token header", async () => {
    let headers: Record<string, string> = {};
    await fetchWithWake({ url: "u", token: "secret-token", fetchImpl: async (_u: string, init: { headers: Record<string, string> }) => ((headers = init.headers), new Response(JSON.stringify(feed()))), log: () => undefined });
    expect(headers["x-content-token"]).toBe("secret-token");
  });
});

describe("normal builds (lenient)", () => {
  it("uses every valid section", async () => {
    const r = await loadFeed({ env: env(), fetchImpl: ok(feed()), ...quiet });
    expect(Object.keys(r.sections).sort()).toEqual(["careers", "faqs", "services", "team"]);
    expect(r.mode).toBe("normal");
  });

  it("falls back with a loud warning when the feed is down", async () => {
    const c = clock();
    const warnings: string[] = [];
    const r = await loadFeed({ env: env(), fetchImpl: down, sleep: c.sleep, now: c.now, log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.sections).toEqual({});
    expect(r.mode).toBe("fallback");
    expect(warnings.join("\n")).toMatch(/WARNING: CMS feed unavailable — built from committed content/);
  });

  it("falls back when not configured", async () => {
    const warnings: string[] = [];
    const r = await loadFeed({ env: {}, log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.mode).toBe("fallback");
    expect(warnings.join()).toMatch(/not set/);
  });

  it("falls back per section when one section is invalid", async () => {
    const warnings: string[] = [];
    const r = await loadFeed({ env: env(), fetchImpl: ok(feed({ team: [{ name: "", role: 3 }] })), log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.sections.team).toBeUndefined();
    expect(r.sections.faqs).toHaveLength(1);
    expect(warnings.join()).toMatch(/team/);
  });

  it("falls back entirely on a response that isn't a feed", async () => {
    const r = await loadFeed({ env: env(), fetchImpl: ok({ hello: "world" }), ...quiet });
    expect(r.mode).toBe("fallback");
  });

  it("refuses team photos that aren't on Cloudinary", () => {
    const v = validateFeed(feed({ team: [{ name: "A", role: "B", photo: { url: "https://evil.example/x.jpg", alt: "" }, photoSlug: "" }] }));
    expect(v.sections.team).toBeUndefined();
  });
});

describe("publish builds (strict)", () => {
  const strict = (o: Record<string, string> = {}) => env({ CMS_BUILD_MODE: "publish", CMS_PUBLISH_ID: "7", ...o });

  it("succeeds with a valid, current feed", async () => {
    const r = await loadFeed({ env: strict(), fetchImpl: ok(feed()), ...quiet });
    expect(r.mode).toBe("publish");
    expect(r.publishId).toBe(7);
  });

  it("fails when the feed is down after ~2 minutes", async () => {
    const c = clock();
    await expect(loadFeed({ env: strict(), fetchImpl: down, sleep: c.sleep, now: c.now, ...quiet })).rejects.toThrow(/CMS feed unavailable after 2 min/);
  });

  it("fails on an invalid feed or section", async () => {
    await expect(loadFeed({ env: strict(), fetchImpl: ok({ version: 2 }), ...quiet })).rejects.toBeInstanceOf(CmsFeedError);
    await expect(loadFeed({ env: strict(), fetchImpl: ok(feed({ faqs: [{ question: "" }] })), ...quiet })).rejects.toThrow(/invalid/);
  });

  it("fails on a stale feed (publishId older than this publish)", async () => {
    await expect(loadFeed({ env: strict({ CMS_PUBLISH_ID: "8" }), fetchImpl: ok(feed()), ...quiet })).rejects.toThrow(/stale: it has publish 7, this build needs 8/);
  });

  it("fails when not configured", async () => {
    await expect(loadFeed({ env: { CMS_BUILD_MODE: "publish" }, ...quiet })).rejects.toBeInstanceOf(CmsFeedError);
  });
});

describe("run", () => {
  it("writes only valid sections, and removes an old file when the feed is unavailable", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cms-"));
    const file = join(dir, ".cms", "content.json");
    await run({ env: env(), file, fetchImpl: ok(feed()), ...quiet });
    expect(JSON.parse(readFileSync(file, "utf8")).sections.team[0].name).toBe("Samuel Inyima");
    const c = clock();
    await run({ env: env(), file, fetchImpl: down, sleep: c.sleep, now: c.now, ...quiet });
    expect(existsSync(file)).toBe(false);
  });
});
