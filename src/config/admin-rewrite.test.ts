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
