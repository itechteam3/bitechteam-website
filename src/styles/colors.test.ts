// Colour rules: every colour lives in the @theme block of global.css (plus the
// literal mirror in tokens.ts for emails/<meta>), the old Figma blues and the
// separate navy are gone, every text/background pair used passes WCAG AA, and
// the white-text logo only ever sits on a dark surface.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR, EMAIL_COLOR } from "./tokens";

const globalCss = readFileSync("src/styles/global.css", "utf8");
const themeBlock = globalCss.slice(globalCss.indexOf("@theme {"), globalCss.indexOf("@layer base"));
const raw = Object.fromEntries([...themeBlock.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const hex = (name: string): string => {
  const v = raw[name];
  if (!v) throw new Error(`no token --color-${name}`);
  const ref = v.match(/^var\(--color-([a-z0-9-]+)\)$/);
  return ref ? hex(ref[1]) : v.toLowerCase();
};
const WHITE = "#ffffff";

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(astro|ts|css|mjs)$/.test(n) ? [p.replace(/\\/g, "/")] : [];
  });
// Emails can't use CSS variables: their palette (same values) lives in src/lib/email/layout.ts.
const ALLOWED = ["src/styles/global.css", "src/styles/tokens.ts", "src/lib/email/layout.ts"];
const LITERAL = /(?<!&)#[0-9a-f]{3,8}(?![0-9a-z_-])|\brgba?\(|\bhsla?\(/gi;

describe("colours live in one place", () => {
  it("no hex/rgb/hsl colour literal outside the theme file (and its literal mirror)", () => {
    for (const f of [...files("src"), ...files("api")].filter((f) => !ALLOWED.includes(f) && !f.endsWith(".test.ts"))) {
      const src = readFileSync(f, "utf8");
      expect(src.match(LITERAL), f).toBeNull();
    }
  });
  it("the literal mirror matches the theme", () => {
    expect(COLOR.brand).toBe(hex("brand"));
    expect(COLOR.brandDeep).toBe(hex("brand-deep"));
    expect(COLOR.ink).toBe(hex("ink"));
    expect(COLOR.muted).toBe(hex("muted"));
    expect(EMAIL_COLOR.brand.toLowerCase()).toBe(hex("brand"));
    expect(EMAIL_COLOR.band.toLowerCase()).toBe(hex("brand-deep"));
    expect(EMAIL_COLOR.tint.toLowerCase()).toBe(hex("brand-tint"));
    expect(EMAIL_COLOR.accent.toLowerCase()).toBe(hex("on-brand-accent"));
    expect(EMAIL_COLOR.ink.toLowerCase()).toBe(hex("ink"));
    expect(EMAIL_COLOR.label.toLowerCase()).toBe(hex("muted"));
  });
  it("uses the bitechteam.org brand family; the Figma blues and the separate navy are gone", () => {
    expect(hex("brand")).toBe("#0c4a6e");
    expect(hex("brand-hover")).toBe("#075985");
    expect(hex("brand-deep")).toBe("#083a57");
    expect(hex("brand-darkest")).toBe("#062c42");
    expect(hex("brand-tint")).toBe("#e3eaee");
    expect(hex("on-brand-accent")).toBe("#9cc7de");
    for (const t of ["navy", "night", "panel", "sky", "sky-ink", "amber", "amber-soft", "amber-line", "warning"]) expect(raw[t], t).toBeUndefined();
    const old = ["246bfd", "145ce8", "0444c2", "1769e8", "337afa", "054deb", "9ec7ff", "38bdf8", "4dadf5", "9fc0ff", "10203f", "101b2b", "10243d", "0a59f5", "348dff", "0757da", "031a50", "b45309", "fffbeb", "f59e0b", "d97706", "fde68a", "fef3c7", "facc15", "eab308"];
    const everything = [...files("src"), ...files("api")].map((f) => readFileSync(f, "utf8").toLowerCase()).join("\n") + readFileSync("public/site.webmanifest", "utf8").toLowerCase();
    for (const o of old) expect(everything.includes("#" + o), o).toBe(false);
  });
});

describe("no amber or yellow", () => {
  it("no amber/yellow tokens, Tailwind classes or placeholder boxes anywhere", () => {
    expect(themeBlock).not.toMatch(/amber|yellow|warning/i);
    for (const f of [...files("src")].filter((f) => !f.endsWith(".test.ts"))) {
      const src = readFileSync(f, "utf8");
      expect(src.match(/\b(bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|shadow)-(amber|yellow|orange)-?/g), f).toBeNull();
      expect(src.match(/<Placeholder\b|data-placeholder/g), f).toBeNull();
    }
  });
});

describe("contrast (WCAG AA)", () => {
  // [foreground, background, minimum]: 4.5 normal text, 3 large text / icons / UI edges.
  const pairs: [string, string, number][] = [
    ["ink", "white", 4.5],
    ["ink", "tint", 4.5],
    ["ink", "surface", 4.5],
    ["ink-soft", "white", 4.5],
    ["muted", "white", 4.5],
    ["muted", "tint", 4.5],
    ["muted", "surface", 4.5],
    ["subtle", "white", 4.5],
    ["subtle", "surface", 4.5],
    ["brand", "white", 4.5],
    ["brand", "tint", 4.5],
    ["brand-hover", "white", 4.5],
    ["white", "brand", 4.5],
    ["white", "brand-hover", 4.5],
    ["white", "brand-deep", 4.5],
    ["white", "brand-darkest", 4.5],
    ["on-dark-soft", "brand-deep", 4.5],
    ["on-dark-soft", "brand-darkest", 4.5],
    ["on-dark-soft", "brand", 4.5],
    ["on-brand-accent", "brand-deep", 4.5],
    ["on-brand-accent", "brand-darkest", 4.5],
    ["on-brand-accent", "brand", 4.5],
    ["success", "white", 4.5],
    // Large text, icons and UI edges.
    ["brand", "white", 3], // focus ring on white
    ["white", "brand-deep", 3], // focus ring on dark
    ["on-brand-accent", "brand-deep", 3], // ghost button border
    ["line-strong", "white", 1.4], // decorative field edge (hover); not a required UI contrast
  ];
  const c = (name: string) => (name === "white" ? WHITE : hex(name));
  it.each(pairs)("%s on %s ≥ %s", (fg, bg, min) => {
    expect(contrast(c(fg), c(bg))).toBeGreaterThanOrEqual(min);
  });
});

describe("logo placement", () => {
  it("the white-text logo is only used in the header and footer", () => {
    const users = files("src").filter((f) => f.endsWith(".astro") && /<Logo\b/.test(readFileSync(f, "utf8")));
    expect(users.sort()).toEqual(["src/components/Footer.astro", "src/components/Header.astro"]);
  });
  it("and both sit on dark brand surfaces where white text passes AA", () => {
    expect(readFileSync("src/components/Footer.astro", "utf8")).toMatch(/<footer class="[^"]*\bbg-brand-darkest\b/);
    expect(readFileSync("src/styles/motion.css", "utf8")).toMatch(/\.bar-bg::before \{[^}]*background: var\(--color-header\)/);
    expect(readFileSync("src/components/Header.astro", "utf8")).toMatch(/id="mobile-menu"[^>]*\bbg-header\b/);
    expect(contrast(WHITE, hex("header"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(WHITE, hex("brand-darkest"))).toBeGreaterThanOrEqual(4.5);
  });
});
