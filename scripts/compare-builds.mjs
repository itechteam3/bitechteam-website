// Parity check: compares two builds page by page: the visible text (tags,
// scripts and styles removed, whitespace collapsed), <title>, meta description,
// robots, canonical and share image. Prints the differences; exit 1 if any.
//   node scripts/compare-builds.mjs <distA> <distB>
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { builtRoutes } from "./check-redirects.mjs";

const file = (dir, r) => join(dir, r === "/" ? "" : r, "index.html");
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
export function pageFacts(html) {
  const meta = (re) => (html.match(re) || [])[1] || "";
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<head\b[\s\S]*?<\/head>/i, " ")
    .replace(/<[^>]+>/g, " ");
  return {
    title: meta(/<title>([\s\S]*?)<\/title>/),
    description: meta(/<meta name="description" content="([^"]*)"/),
    robots: meta(/<meta name="robots" content="([^"]*)"/),
    canonical: meta(/<link rel="canonical" href="([^"]*)"/),
    image: meta(/<meta property="og:image" content="([^"]*)"/),
    text: decode(body).replace(/\s+/g, " ").trim(),
  };
}

export function compare(a, b) {
  const ra = builtRoutes(a).sort();
  const rb = builtRoutes(b).sort();
  const out = [];
  for (const r of ra.filter((x) => !rb.includes(x))) out.push(`${r}: only in ${a}`);
  for (const r of rb.filter((x) => !ra.includes(x))) out.push(`${r}: only in ${b}`);
  for (const r of ra.filter((x) => rb.includes(x))) {
    const fa = pageFacts(readFileSync(file(a, r), "utf8"));
    const fb = pageFacts(readFileSync(file(b, r), "utf8"));
    for (const k of Object.keys(fa)) {
      if (fa[k] === fb[k]) continue;
      let i = 0;
      while (fa[k][i] === fb[k][i]) i++;
      out.push(`${r} ${k}: …${fa[k].slice(Math.max(0, i - 40), i + 60)}… ≠ …${fb[k].slice(Math.max(0, i - 40), i + 60)}…`);
    }
  }
  const a404 = join(a, "404.html");
  const b404 = join(b, "404.html");
  if (existsSync(a404) && existsSync(b404) && pageFacts(readFileSync(a404, "utf8")).text !== pageFacts(readFileSync(b404, "utf8")).text) out.push("/404.html: text differs");
  return { routes: ra.length, differences: out };
}

if (process.argv[1] && process.argv[1].endsWith("compare-builds.mjs")) {
  const { routes, differences } = compare(process.argv[2], process.argv[3]);
  console.log(`${routes} pages compared, ${differences.length} difference(s)`);
  for (const d of differences) console.log(`  ${d}`);
  process.exit(differences.length ? 1 : 0);
}
