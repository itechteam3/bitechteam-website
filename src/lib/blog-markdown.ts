// Blog post bodies (admin "Blog"): a safe Markdown subset, the same one the
// admin's editor previews. Supported: ## and ### headings, paragraphs, - / *
// lists, 1. lists, **bold**, *italic*, `inline code`, ``` fenced code blocks,
// > blockquotes, and [links](https://… | mailto:… | /site-path).
// Every character of the source is HTML-escaped FIRST; only the tags this file
// writes reach the page. No raw HTML, no images, no other link schemes
// (javascript:, data:, http: …): those stay as plain text.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Allowed link targets (checked on the escaped text, so quotes can't break out). */
const LINK = /(?<!!)\[([^\]\n]+)\]\(((?:https:\/\/|mailto:|\/(?!\/))[^\s)"'<>]*)\)/g;

function inline(src: string): string {
  // Inline code first: its content is kept literally (no bold/links inside).
  const codes: string[] = [];
  const withCode = src.replace(/`([^`\n]+)`/g, (_m, c: string) => {
    codes.push(`<code>${esc(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  return esc(withCode)
    .replace(LINK, (_m, text: string, href: string) => (href.startsWith("/") ? `<a href="${href}">${text}</a>` : `<a href="${href}" rel="noopener noreferrer" target="_blank">${text}</a>`))
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codes[Number(i)] ?? "");
}

export function blogMarkdownToHtml(src: string): string {
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  let para: string[] = [];
  let quote: string[] = [];
  let code: string[] | null = null;
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(" "))}</p>`);
    para = [];
  };
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) out.push(`<blockquote><p>${inline(quote.join(" "))}</p></blockquote>`);
    quote = [];
  };
  const flushAll = () => {
    flushPara();
    closeList();
    flushQuote();
  };
  for (const raw of String(src || "").replace(/\u0000/g, "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (code) {
      if (/^\s*```\s*$/.test(line)) {
        out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
        code = null;
      } else code.push(raw);
      continue;
    }
    if (/^\s*```/.test(line)) {
      flushAll();
      code = [];
      continue;
    }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    const ul = /^\s*[-*]\s+(.+)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    const q = /^\s*>\s?(.*)$/.exec(line);
    if (!line.trim()) flushAll();
    else if (h) {
      flushAll();
      const tag = h[1].length === 2 ? "h2" : "h3";
      out.push(`<${tag}>${inline(h[2])}</${tag}>`);
    } else if (q) {
      flushPara();
      closeList();
      if (q[1].trim()) quote.push(q[1].trim());
    } else if (ul || ol) {
      flushPara();
      flushQuote();
      const want = ul ? "ul" : "ol";
      if (list !== want) {
        closeList();
        out.push(`<${want}>`);
        list = want;
      }
      out.push(`<li>${inline((ul || ol)![1])}</li>`);
    } else {
      closeList();
      flushQuote();
      para.push(line.trim());
    }
  }
  if (code) out.push(`<pre><code>${esc((code as string[]).join("\n"))}</code></pre>`);
  flushAll();
  return out.join("");
}

/** Plain text of a body (reading time, RSS fallbacks). */
export const blogPlainText = (src: string) =>
  String(src || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*`_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Minutes to read at ~200 words a minute (at least 1). */
export const readingMinutes = (src: string) => Math.max(1, Math.round(blogPlainText(src).split(" ").filter(Boolean).length / 200));
