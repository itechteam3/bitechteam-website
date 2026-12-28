// Parity checks only: prepare a build from a saved feed (e.g. the admin's
// `node scripts/feed-from-seed.js > feed.json`) instead of the live feed, with
// the same per-section validation as a real build. Then run `npx astro build`.
//   node scripts/use-feed-file.mjs feed.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CMS_FILE, validateFeed, writeRedirects } from "./fetch-content.mjs";

const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
const v = validateFeed(data);
if (v.publishId === null || v.problems.length) {
  console.error(`invalid feed: ${v.problems.join("; ")}`);
  process.exit(1);
}
mkdirSync(dirname(CMS_FILE), { recursive: true });
writeFileSync(CMS_FILE, JSON.stringify({ publishId: v.publishId, sections: v.sections }));
writeRedirects(v.sections);
console.log(`[cms] prepared a build from ${process.argv[2]}: ${Object.keys(v.sections).join(", ")}`);
