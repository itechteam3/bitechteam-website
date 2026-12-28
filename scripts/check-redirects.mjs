// After `astro build`: the redirect list this build serves (dist/redirects.json,
// from the admin's published "Redirects" or the committed list) must only point
// at pages this build has, and never take over a page, loop or chain. A bad
// list fails the build, so Vercel keeps the current deployment.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRedirects } from "../src/lib/redirects.mjs";

/** Every page in a built site: "/", "/about", "/start-a-business/thanks", … */
export function builtRoutes(dir = "dist", base = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() && !e.name.startsWith("_") ? builtRoutes(join(dir, e.name), `${base}/${e.name}`) : e.name === "index.html" ? [base || "/"] : []
  );
}

export function checkBuild(dir = "dist") {
  const file = join(dir, "redirects.json");
  if (!existsSync(file)) return [`${file} is missing (scripts/fetch-content.mjs writes it)`];
  const { redirects } = JSON.parse(readFileSync(file, "utf8"));
  return checkRedirects(redirects, builtRoutes(dir));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const problems = checkBuild();
  if (problems.length) {
    console.error(`\n[redirects] ERROR: the redirect list can't be served:\n  ${problems.join("\n  ")}\nThe live site was not changed.\n`);
    process.exit(1);
  }
  console.log("[redirects] OK");
}
