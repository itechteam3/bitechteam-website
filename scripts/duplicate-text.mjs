// Fails when a built page's text repeats a sentence (Dec 2026 handoff,
// section 5: "No duplicated or merged sentences remain").
//
// It reads the page's whole text content, the way a crawler or the "live page
// text" review sees it: hidden phone/desktop copies, sr-only text and
// aria-hidden text all count. Only <head>, <script>, <style>, <svg>,
// <template> and <noscript> are skipped (not page text).
//
// Two checks per page:
//   1. Repeats: the same sentence (whitespace normalised, case-insensitive)
//      appears twice anywhere on the page.
//   2. Merged versions: within one block of text, a sentence is followed by a
//      longer version of itself (e.g. "Deliverables are agreed after
//      discovery.Deliverables are agreed after discovery and documented.").
// What is ignored, and why:
//   - Text shorter than MIN_CHARS (25 characters), e.g. "Talk to us".
//   - Labels: text with no sentence-ending punctuation and fewer than
//     LABEL_WORDS (10) words, e.g. service names ("Digital Marketing &
//     Content") in the footer and on cards, or a repeated link label ("Read
//     the answer in the BiManage help centre" on each FAQ card). These are
//     names and buttons, not sentences.
// There are NO page, header or footer exclusions.
//
//   node scripts/duplicate-text.mjs            # checks dist/ (after astro build)
//   node scripts/duplicate-text.mjs --dir=out  # another build folder
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const MIN_CHARS = 25;
export const LABEL_WORDS = 10;

/** A sentence worth checking (not a short string or a label). */
export const isSentence = (s) => s.length >= MIN_CHARS && (/[.!?]$/.test(s) || s.split(/\s+/).length >= LABEL_WORDS);

const INLINE = new Set(["a", "abbr", "b", "bdi", "bdo", "cite", "code", "data", "dfn", "em", "i", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var", "wbr", "label", "output"]);

const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** The page's text as blocks (one per block-level element run), whitespace normalised. */
export function textBlocks(html) {
  const body = html
    .replace(/<head[\s\S]*?<\/head>/i, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1>/gi, " ");
  const marked = body.replace(/<\/?([a-zA-Z][\w-]*)\b[^>]*>/g, (_, tag) => {
    const t = tag.toLowerCase();
    return t === "br" ? " " : INLINE.has(t) ? "" : "\n";
  });
  return decode(marked)
    .split("\n")
    .map((b) => b.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Sentences of one block. A full stop glued to the next capital ("discovery.Final") also splits. */
export function sentencesOf(block) {
  return block
    .split(/(?<=[.!?])\s+|(?<=[a-z)][.!?])(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const key = (s) => s.toLowerCase().replace(/[.!?]+$/, "").trim();

/** Problems on one page: [{ kind: "repeat" | "merged", text }]. */
export function findDuplicates(html) {
  const problems = [];
  const seen = new Map();
  for (const block of textBlocks(html)) {
    const sentences = sentencesOf(block);
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      if (!isSentence(s)) continue;
      const k = key(s);
      seen.set(k, (seen.get(k) ?? 0) + 1);
      if (seen.get(k) === 2) problems.push({ kind: "repeat", text: s });
      const next = sentences[i + 1];
      if (next && next.length > s.length && key(next).startsWith(k)) problems.push({ kind: "merged", text: `${s} | ${next}` });
    }
  }
  return problems;
}

function* htmlFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(p);
    else if (e.name.endsWith(".html")) yield p;
  }
}

/** { page: problems[] } for every page in a build folder (pages without problems are left out). */
export function checkBuild(dir) {
  const out = {};
  for (const file of htmlFiles(dir)) {
    const page = "/" + relative(dir, file).split(sep).join("/").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
    const problems = findDuplicates(readFileSync(file, "utf8"));
    if (problems.length) out[page.replace(/\/$/, "") || "/"] = problems;
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = process.argv.find((a) => a.startsWith("--dir="));
  const dir = arg ? arg.slice(6) : "dist";
  if (!existsSync(dir)) {
    console.error(`No ${dir}/: build the site first.`);
    process.exit(2);
  }
  const result = checkBuild(dir);
  const pages = Object.keys(result);
  if (!pages.length) {
    console.log("duplicate-text: no repeated or merged sentences on any page.");
  } else {
    for (const p of pages) for (const x of result[p]) console.error(`${p}: ${x.kind}: ${x.text}`);
    console.error(`duplicate-text: ${pages.length} page(s) repeat a sentence.`);
    process.exit(1);
  }
}
