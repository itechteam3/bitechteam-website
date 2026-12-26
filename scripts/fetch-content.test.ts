// The build-time CMS fetch: wake + retry timing, and when a build must fail
// (rule a: stale; b: invalid while a publish is pending or the live site is
// CMS-built; c: feed down and the live site is CMS-built or can't be checked)
// versus fall back to committed content with a loud warning. Also the version
// file and the build report.
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CmsFeedError, VERSION_FILE, VERSION_TIMEOUT_MS, fetchWithWake, liveSource, loadFeed, reportFailure, run, siteUrl, validateFeed } from "./fetch-content.mjs";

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

/**
 * A fake network: the feed answers `feedData` (or is down), the live site's
 * content-version.json answers `live` ({ status } | { body } | { down }).
 */
function router(feedData: unknown, live: { status?: number; body?: unknown; down?: boolean }) {
  return async (u: string) => {
    if (u.includes("/content-version.json")) {
      if (live.down) return down();
      return live.body !== undefined ? new Response(JSON.stringify(live.body), { status: 200 }) : new Response("Not found", { status: live.status ?? 404 });
    }
    if (feedData === "down") return down();
    return new Response(JSON.stringify(feedData), { status: 200 });
  };
}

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

describe("feed reachable and valid (rule a)", () => {
  it("uses every valid section", async () => {
    const r = await loadFeed({ env: env(), fetchImpl: ok(feed()), ...quiet });
    expect(Object.keys(r.sections).sort()).toEqual(["careers", "faqs", "services", "team"]);
    expect(r.source).toBe("feed");
    expect(r.publishId).toBe(7);
  });

  it("builds when the pending publish is the one being served (or older)", async () => {
    const r = await loadFeed({ env: env(), fetchImpl: ok(feed({ pendingPublish: { id: 7, requestedAt: "x" } })), ...quiet });
    expect(r.publishId).toBe(7);
  });

  it("fails as stale when a newer publish is pending", async () => {
    await expect(loadFeed({ env: env(), fetchImpl: ok(feed({ pendingPublish: { id: 8, requestedAt: "x" } })), ...quiet })).rejects.toThrow(
      /stale: it has publish 7, but publish 8 is waiting to go live\. The live site was not changed\.$/
    );
  });

  it("refuses team photos that aren't on Cloudinary", () => {
    const v = validateFeed(feed({ team: [{ name: "A", role: "B", photo: { url: "https://evil.example/x.jpg", alt: "" }, photoSlug: "" }] }));
    expect(v.sections.team).toBeUndefined();
  });
});

describe("feed reachable but invalid (rule b)", () => {
  const badSection = () => feed({ team: [{ name: "", role: 3 }] });

  it("falls back per section with a WARNING while the CMS isn't live", async () => {
    const warnings: string[] = [];
    const r = await loadFeed({ env: env(), fetchImpl: router(badSection(), { status: 404 }), log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.sections.team).toBeUndefined();
    expect(r.sections.faqs).toHaveLength(1);
    expect(warnings.join()).toMatch(/WARNING: some CMS sections were invalid.*team/);
  });

  it("falls back entirely on a bad envelope while the live site is code-built", async () => {
    const r = await loadFeed({ env: env(), fetchImpl: router({ hello: "world" }, { body: { source: "code", publishId: null } }), ...quiet });
    expect(r.source).toBe("code");
    expect(r.sections).toEqual({});
  });

  it("fails when a publish is pending", async () => {
    const err = await loadFeed({ env: env(), fetchImpl: router({ ...badSection(), pendingPublish: { id: 9 } }, { status: 404 }), ...quiet }).catch((e) => e);
    expect(err).toBeInstanceOf(CmsFeedError);
    expect(err.pendingId).toBe(9);
    expect(err.message).toMatch(/invalid sections.*publish 9 is waiting.*The live site was not changed\.$/);
  });

  it("fails on a bad envelope that still says a publish is pending", async () => {
    await expect(loadFeed({ env: env(), fetchImpl: router({ version: 2, pendingPublish: { id: 3 } }, { status: 404 }), ...quiet })).rejects.toThrow(/isn't a valid content feed.*publish 3/);
  });

  it("fails when the live site is CMS-built", async () => {
    await expect(loadFeed({ env: env(), fetchImpl: router(badSection(), { body: { source: "feed", publishId: 6 } }), ...quiet })).rejects.toThrow(/live site is built from published content \(publish 6\)\. The live site was not changed\.$/);
  });

  it("fails when the live site can't be checked", async () => {
    await expect(loadFeed({ env: env(), fetchImpl: router(badSection(), { down: true }), ...quiet })).rejects.toThrow(/couldn't be checked/);
  });
});

describe("feed unreachable or not configured (rule c)", () => {
  it("checks the live site's version file once (one retry), 15 s each, at PUBLIC_SITE_URL", async () => {
    const seen: Array<{ url: string; cache?: string }> = [];
    const r = await liveSource({ env: { PUBLIC_SITE_URL: "https://preview.example/" }, fetchImpl: async (u: string, init: { cache?: string }) => (seen.push({ url: u, cache: init.cache }), down()) });
    expect(r.source).toBe("error");
    expect(seen).toHaveLength(2);
    expect(seen[0]!.url).toMatch(/^https:\/\/preview\.example\/content-version\.json\?t=\d+$/);
    expect(seen[0]!.cache).toBe("no-store");
    expect(VERSION_TIMEOUT_MS).toBe(15_000);
    expect(siteUrl({})).toBe("https://www.bitechteam.org");
  });

  it("falls back with a loud WARNING when the version file is missing (404)", async () => {
    const c = clock();
    const warnings: string[] = [];
    const r = await loadFeed({ env: env(), fetchImpl: router("down", { status: 404 }), sleep: c.sleep, now: c.now, log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.sections).toEqual({});
    expect(r.source).toBe("code");
    expect(warnings.join("\n")).toMatch(/WARNING: CMS feed unavailable — built from committed content/);
  });

  it("falls back when the live site says source code", async () => {
    const c = clock();
    const r = await loadFeed({ env: env(), fetchImpl: router("down", { body: { source: "code", publishId: null } }), sleep: c.sleep, now: c.now, ...quiet });
    expect(r.source).toBe("code");
  });

  it("fails when the live site is built from the feed", async () => {
    const c = clock();
    await expect(loadFeed({ env: env(), fetchImpl: router("down", { body: { source: "feed", publishId: 5 } }), sleep: c.sleep, now: c.now, ...quiet })).rejects.toThrow(
      /CMS feed unavailable .*built from published content \(publish 5\).*The live site was not changed\.$/
    );
  });

  it("fails when the version check itself errors", async () => {
    const c = clock();
    await expect(loadFeed({ env: env(), fetchImpl: router("down", { down: true }), sleep: c.sleep, now: c.now, ...quiet })).rejects.toThrow(/couldn't be checked.*The live site was not changed\.$/);
  });

  it("not configured: falls back while the CMS isn't live, fails once it is", async () => {
    const warnings: string[] = [];
    const r = await loadFeed({ env: {}, fetchImpl: router("down", { status: 404 }), log: () => undefined, warn: (m: string) => warnings.push(m) });
    expect(r.source).toBe("code");
    expect(warnings.join()).toMatch(/not set/);
    await expect(loadFeed({ env: {}, fetchImpl: router("down", { body: { source: "feed", publishId: 1 } }), ...quiet })).rejects.toBeInstanceOf(CmsFeedError);
  });
});

describe("build report", () => {
  it("posts { publishId, reason } to /build-report when a pending publish fails", async () => {
    const posts: Array<{ url: string; init: { headers: Record<string, string>; body: string } }> = [];
    const dir = mkdtempSync(join(tmpdir(), "cms-"));
    const fetchImpl = async (u: string, init: { method?: string; headers: Record<string, string>; body: string }) => {
      if (init.method === "POST") return posts.push({ url: u, init }), new Response(null, { status: 204 });
      return new Response(JSON.stringify(feed({ pendingPublish: { id: 8 } })));
    };
    await expect(run({ env: env(), file: join(dir, "c.json"), versionFile: join(dir, "v.json"), fetchImpl, ...quiet })).rejects.toThrow(/stale/);
    expect(posts).toHaveLength(1);
    expect(posts[0]!.url).toBe("https://admin.test/admin/api/public/build-report");
    expect(posts[0]!.init.headers["x-content-token"]).toBe("t".repeat(20));
    const body = JSON.parse(posts[0]!.init.body);
    expect(body.publishId).toBe(8);
    expect(body.reason).toMatch(/stale/);
    expect(existsSync(join(dir, "v.json"))).toBe(false);
  });

  it("ignores errors and doesn't report when no publish is pending", async () => {
    expect(await reportFailure({ env: env(), fetchImpl: down, publishId: 3, reason: "x" })).toBe(false);
    let posted = 0;
    const dir = mkdtempSync(join(tmpdir(), "cms-"));
    const fetchImpl = async (u: string, init: { method?: string } = {}) => (init.method === "POST" && posted++, u.includes("content-version") ? Response.json({ source: "feed", publishId: 2 }) : down());
    const c = clock();
    await expect(run({ env: env(), file: join(dir, "c.json"), versionFile: join(dir, "v.json"), fetchImpl, sleep: c.sleep, now: c.now, ...quiet })).rejects.toBeInstanceOf(CmsFeedError);
    expect(posted).toBe(0);
  });

  it("truncates the reason to 400 characters", async () => {
    let body = "";
    await reportFailure({ env: env(), fetchImpl: async (_u: string, init: { body: string }) => ((body = init.body), new Response(null, { status: 204 })), publishId: 1, reason: "x".repeat(900) });
    expect(JSON.parse(body).reason).toHaveLength(400);
  });
});

describe("run", () => {
  it("writes only valid sections and the version file, and removes old files when the feed is unavailable", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cms-"));
    const file = join(dir, ".cms", "content.json");
    const versionFile = join(dir, "public", "content-version.json");
    await run({ env: env(), file, versionFile, fetchImpl: ok(feed()), now: () => Date.UTC(2027, 0, 10, 11), ...quiet });
    expect(JSON.parse(readFileSync(file, "utf8")).sections.team[0].name).toBe("Samuel Inyima");
    expect(JSON.parse(readFileSync(versionFile, "utf8"))).toEqual({ publishId: 7, publishedAt: "2027-01-10T10:00:00.000Z", source: "feed", builtAt: "2027-01-10T11:00:00.000Z" });
    const c = clock();
    await run({ env: env(), file, versionFile, fetchImpl: router("down", { status: 404 }), sleep: c.sleep, now: c.now, ...quiet });
    expect(existsSync(file)).toBe(false);
    expect(JSON.parse(readFileSync(versionFile, "utf8"))).toMatchObject({ publishId: null, publishedAt: null, source: "code" });
  });

  it("the version file is gitignored and served uncached", () => {
    expect(VERSION_FILE.replace(/\\/g, "/")).toBe("public/content-version.json");
    expect(readFileSync(".gitignore", "utf8")).toMatch(/^\/public\/content-version\.json$/m);
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
    const h = vercel.headers.find((x: { source: string }) => x.source === "/content-version.json");
    expect(h.headers).toContainEqual({ key: "Cache-Control", value: "no-store, max-age=0" });
  });

  it("no build-mode variables are left", () => {
    const banned = ["CMS_BUILD", "_MODE"].join("");
    for (const f of ["scripts/fetch-content.mjs", ".env.example", "README.md", "vercel.json", "package.json"]) expect(readFileSync(f, "utf8")).not.toContain(banned);
    expect(readFileSync("scripts/fetch-content.mjs", "utf8")).not.toContain(["CMS_PUBLISH", "_ID"].join(""));
  });
});
