// /admin is the admin app on Render, proxied through this site so its cookie
// stays first-party. Vercel's "/admin/:path+" doesn't match "/admin/" itself,
// so the bare and trailing-slash forms need their own rules (otherwise they
// fall through to this site's 404).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { rewrites: { source: string; destination: string }[] };
const ADMIN = "https://bitechteam-admin.onrender.com";

describe("admin proxy rewrites", () => {
  it("covers /admin, /admin/ and every path under it", () => {
    const by = Object.fromEntries(config.rewrites.map((r) => [r.source, r.destination]));
    expect(by["/admin"]).toBe(`${ADMIN}/admin/`);
    expect(by["/admin/"]).toBe(`${ADMIN}/admin/`);
    expect(by["/admin/:path+"]).toBe(`${ADMIN}/admin/:path+`);
  });
});

// /index.html is a real built file, so the catch-all redirect function never sees it
// (rewrites only run after real files). Its 301 to / has to live in vercel.json.
import { describe as describeIndex, it as itIndex, expect as expectIndex } from "vitest";
import vercelIndex from "../../vercel.json";
describeIndex("/index.html", () => {
  itIndex("301s to / before the file is served", () => {
    expectIndex((vercelIndex as { redirects?: unknown[] }).redirects).toContainEqual({ source: "/index.html", destination: "/", statusCode: 301 });
  });
});
