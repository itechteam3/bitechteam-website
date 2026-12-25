// Motion rules: reduced motion disables every animation, only transform and
// opacity animate, the CSS tokens match the JS mirror (both mirror BiManage),
// and count-ups hold the final number in the HTML.
import { readFileSync } from "node:fs";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import CountUp from "../components/CountUp.astro";
import Marquee from "../components/Marquee.astro";
import { CLIENT_LOGOS, TESTIMONIALS } from "../content/social-proof";
import { MOTION, formatCount } from "../lib/motion";

// Read from disk: Vitest stubs CSS imports.
const css = readFileSync(new URL("./motion.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const MARKER = "@media (prefers-reduced-motion: no-preference)";

/** The CSS with every no-preference media block removed. */
function outsideNoPreference(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const at = src.indexOf(MARKER, i);
    if (at === -1) return out + src.slice(i);
    out += src.slice(i, at);
    let j = src.indexOf("{", at) + 1;
    let depth = 1;
    for (; j < src.length && depth > 0; j++) {
      if (src[j] === "{") depth++;
      else if (src[j] === "}") depth--;
    }
    i = j;
  }
  return out;
}

describe("motion.css", () => {
  const outside = outsideNoPreference(css);

  it("keeps every animation, transition and view transition inside prefers-reduced-motion: no-preference", () => {
    expect(css).toContain(MARKER);
    expect(outside).not.toMatch(/(^|[;{\s])animation(-[a-z-]+)?\s*:/);
    expect(outside).not.toMatch(/(^|[;{\s])transition(-[a-z-]+)?\s*:/);
    expect(outside).not.toMatch(/@view-transition/);
  });

  it("only hides scroll-reveal content inside no-preference", () => {
    expect(outside).not.toMatch(/data-reveal|data-stagger|motion-js/);
  });

  it("only shrinks the header, opens the menu and pulses inside no-preference", () => {
    expect(outside).not.toMatch(/is-scrolled|is-open|is-closing/);
    expect(css).toMatch(/html\.is-scrolled:not\(\.menu-open\) \.bar--desktop \.bar-bg/);
  });

  it("smooth scrolling is only on without reduced motion", () => {
    const global = readFileSync(new URL("./global.css", import.meta.url), "utf8");
    const smooth = global.indexOf("scroll-behavior: smooth");
    expect(smooth).toBeGreaterThan(-1);
    expect(global.lastIndexOf(MARKER, smooth)).toBeGreaterThan(-1);
    expect(global).toMatch(/scroll-margin-top/);
  });

  it("animates only transform and opacity (plus paint-only colour transitions on hover/focus)", () => {
    const transitions = [...css.matchAll(/transition\s*:\s*([^;]+);/g)].map((m) => m[1]);
    expect(transitions.length).toBeGreaterThan(0);
    for (const t of transitions) for (const part of t.split(",")) expect(part.trim().split(/\s+/)[0], t).toMatch(/^(transform|translate|opacity|color|background-color|border-color)$/);
    // No layout properties ever transition or animate.
    expect(css).not.toMatch(/transition[^;]*(width|height|top|left|right|bottom|margin|padding)/);
    const frames = [...css.matchAll(/@keyframes[^{]+\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    expect(frames.length).toBeGreaterThan(0);
    // SVG stroke-dashoffset (data pulses) is paint-only and allowed.
    for (const f of frames) for (const prop of f.matchAll(/([a-z-]+)\s*:/g)) expect(prop[1]).toMatch(/^(transform|opacity|stroke-dashoffset)$/);
  });

  it("mirrors the BiManage motion tokens", () => {
    const token = (name: string) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
    expect(token("motion-fast")).toBe(`${MOTION.fast}ms`);
    expect(token("motion-base")).toBe(`${MOTION.base}ms`);
    expect(token("motion-slow")).toBe(`${MOTION.slow}ms`);
    expect(token("motion-count")).toBe(`${MOTION.count}ms`);
    expect(token("motion-stagger")).toBe(`${MOTION.stagger}ms`);
    expect(token("motion-distance")).toBe(`${MOTION.distance}px`);
    expect(token("ease-out")).toBe(MOTION.easeOut);
    expect(token("ease-in")).toBe(MOTION.easeIn);
  });
});

describe("tech layer", () => {
  it("the scroll bar, circuit pulses, typing caret, CTA ring and heading reveal only move inside no-preference", () => {
    const outside = outsideNoPreference(css);
    expect(outside).not.toMatch(/animation\s*:/);
    expect(outside).toMatch(/\.scroll-progress \{[^}]*display: none/);
    expect(outside).toMatch(/\.circuit-pulse::before \{[^}]*opacity: 0/);
  });
  it("the canvas network only runs on capable desktops", () => {
    const src = readFileSync(new URL("../scripts/hero-network.ts", import.meta.url), "utf8");
    for (const gate of ["prefers-reduced-motion: reduce", "pointer: fine", "min-width: 1024px", "hardwareConcurrency", "deviceMemory", "saveData", "Math.min(60", "Math.min(1.5", "IntersectionObserver", "document.hidden"])
      expect(src, gate).toContain(gate);
  });
  it("desktop-only effects need a fine pointer and nothing runs with reduced motion", () => {
    const src = readFileSync(new URL("../scripts/fx.ts", import.meta.url), "utf8");
    expect(src).toMatch(/if \(!reduce\) \{[\s\S]*if \(fine\) \{[\s\S]*tilt\(\);[\s\S]*spotlight\(\);[\s\S]*magnetic\(\);/);
  });
  it("card tilt is capped at 6 degrees", () => {
    const src = readFileSync(new URL("../scripts/fx.ts", import.meta.url), "utf8");
    expect(src).toContain("py * 6");
    expect(src).toContain("px * 6");
  });
});

describe("Marquee", () => {
  it("renders nothing without real items (none are supplied yet)", async () => {
    const container = await AstroContainer.create();
    expect(TESTIMONIALS).toEqual([]);
    expect(CLIENT_LOGOS).toEqual([]);
    expect((await container.renderToString(Marquee, { props: { label: "x", items: [] } })).trim()).toBe("");
  });

  it("renders a labelled list plus a hidden, inert loop copy", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Marquee, { props: { label: "Testimonials", items: [{ kind: "quote", quote: "Q", name: "N" }] } });
    expect(html).toContain('aria-label="Testimonials"');
    expect(html).toContain("data-loop");
    expect(html.match(/<li/g)?.length).toBe(2);
    expect(html).toMatch(/<li[^>]*marquee-copy[^>]*aria-hidden="true"[^>]*inert/);
  });
});

describe("CountUp", () => {
  it("renders the final value in the HTML (correct without JavaScript)", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(CountUp, { props: { value: 1.28, decimals: 2, prefix: "₦", suffix: "m" } });
    expect(html).toMatch(/>₦1\.28m<\/span>/);
    expect(html).toContain('data-count="1.28"');
  });

  it("formats like the client count-up", () => {
    expect(formatCount(28, { suffix: "%" })).toBe("28%");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(0, { decimals: 2, prefix: "₦" })).toBe("₦0.00");
  });
});
