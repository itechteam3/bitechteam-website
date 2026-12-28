// Builds the whole site (committed content, no admin fetch) into a temporary
// folder and fails if any page's text repeats a sentence or carries two
// merged versions of one (scripts/duplicate-text.mjs). Also unit-tests the checker.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { checkBuild, findDuplicates, sentencesOf } from "./duplicate-text.mjs";

describe("duplicate sentence checker", () => {
  it("finds a sentence repeated in hidden phone/desktop copies", () => {
    const html = `<body><p><span class="lg:hidden">Final deliverables are agreed after discovery.</span><span class="hidden lg:inline">Final deliverables are agreed after discovery and documented before work begins.</span></p></body>`;
    expect(findDuplicates(html).map((p) => p.kind)).toEqual(["merged"]);
  });

  it("finds the same sentence twice (sr-only and visible, other blocks)", () => {
    const html = `<body><span class="sr-only">We build software, websites, AI tools and products.</span><div>We build software, websites, AI tools and products.</div></body>`;
    expect(findDuplicates(html)).toEqual([{ kind: "repeat", text: "We build software, websites, AI tools and products." }]);
  });

  it("splits a full stop glued to the next sentence and ignores short labels", () => {
    expect(sentencesOf("Pricing depends on scope.Pricing depends on scope and requirements.")).toHaveLength(2);
    expect(findDuplicates("<body><a>Talk to us</a><a>Talk to us</a></body>")).toEqual([]);
  });

  it("skips head, scripts, styles and svg", () => {
    const s = "This sentence is long enough to be checked by the test.";
    expect(findDuplicates(`<head><title>${s}</title></head><body><script>"${s}"</script><svg><text>${s}</text></svg><p>${s}</p></body>`)).toEqual([]);
  });
});

describe("every built page", () => {
  const out = mkdtempSync(join(tmpdir(), "bt-dupes-"));
  afterAll(() => rmSync(out, { recursive: true, force: true }));

  it("has no repeated or merged sentences", () => {
    const res = spawnSync(process.execPath, ["node_modules/astro/astro.js", "build", "--outDir", out], { encoding: "utf8", env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" } });
    expect(res.status, res.stderr.slice(-2000)).toBe(0);
    expect(checkBuild(out)).toEqual({});
  }, 600_000);
});
