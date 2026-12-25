// Tiny motion runtime (no library). Loaded once per page from BaseLayout.
// - Scroll reveals: main sections fade/rise in once (IntersectionObserver).
// - Count-ups: [data-count] elements count from 0 to their value when first
//   visible. The HTML always holds the final value, so without JS or with
//   reduced motion the real number is shown.
// - Ambient loops ([data-loop]) pause when off-screen; html.tab-hidden pauses
//   everything while the tab is hidden.
// - Header: html.is-scrolled once the page is scrolled past 24px (a sentinel
//   watched by IntersectionObserver, no scroll handler); the CSS shrinks the
//   bar with transforms.
// - Footer columns and [data-stagger-items] groups fade in one after another.
// With prefers-reduced-motion: reduce none of this runs (CSS keeps all
// animation behind prefers-reduced-motion: no-preference as well).
import { MOTION, easeOutCubic, formatCount } from "../lib/motion";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");

function countUp(el: HTMLElement) {
  const value = Number(el.dataset.count);
  if (!Number.isFinite(value)) return;
  const opts = { decimals: Number(el.dataset.decimals ?? 0), prefix: el.dataset.prefix ?? "", suffix: el.dataset.suffix ?? "" };
  const final = formatCount(value, opts);
  if (reduce.matches) {
    el.textContent = final;
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / MOTION.count);
    el.textContent = t < 1 ? formatCount(value * easeOutCubic(t), opts) : final;
    if (t < 1) requestAnimationFrame(step);
    else el.classList.add("count-done"); // short glow (motion.css)
  };
  requestAnimationFrame(step);
}

function init() {
  const root = document.documentElement;
  document.addEventListener("visibilitychange", () => root.classList.toggle("tab-hidden", document.hidden));
  if (!("IntersectionObserver" in window)) return;

  // Header shrink: a 1px sentinel 24px down the page (added after all
  // layout reads below, so it never forces an extra layout).
  const watchScroll = () => {
    const sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:24px;left:0;width:1px;height:1px;pointer-events:none";
    document.body.prepend(sentinel);
    new IntersectionObserver(([e]) => root.classList.toggle("is-scrolled", !e.isIntersecting)).observe(sentinel);
  };
  if (reduce.matches) return watchScroll();

  // Reveal every "leaf" section in main (sections that hold no other section),
  // except ones that animate themselves (data-no-reveal, e.g. the home hero).
  const sections = [...document.querySelectorAll<HTMLElement>("main section, body > footer")].filter(
    (s) => !s.querySelector("section") && !s.closest("[data-no-reveal]"),
  );
  // Read every position first, then write (one layout, no thrashing).
  // Already on screen when the script runs: leave it as it is (no flicker).
  const onScreen = sections.map((s) => s.getBoundingClientRect().top < innerHeight * 0.92);
  sections.forEach((s, i) => {
    if (onScreen[i]) s.classList.add("is-visible");
    s.setAttribute("data-reveal", "");
    s.querySelectorAll<HTMLElement>(":is(ul, ol).grid, [data-stagger-items]").forEach((list) =>
      [...list.children].forEach((li, i) => (li as HTMLElement).style.setProperty("--i", String(Math.min(i, MOTION.maxStagger)))),
    );
  });
  const counters = [...document.querySelectorAll<HTMLElement>("[data-count]")];
  // Start counters at 0 straight away so the final number does not flash first.
  for (const c of counters) c.textContent = formatCount(0, { decimals: Number(c.dataset.decimals ?? 0), prefix: c.dataset.prefix ?? "", suffix: c.dataset.suffix ?? "" });
  root.classList.add("motion-js");
  watchScroll();

  const once = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        if (el.hasAttribute("data-count")) countUp(el);
        else el.classList.add("is-visible");
        once.unobserve(el);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
  );
  sections.forEach((s) => once.observe(s));
  counters.forEach((c) => once.observe(c));

  const loops = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle("is-paused", !e.isIntersecting);
  });
  document.querySelectorAll("[data-loop]").forEach((l) => loops.observe(l));
}

init();
