// Tech-company motion layer (no library). Loaded once per page from BaseLayout.
// Nothing here runs with prefers-reduced-motion: reduce. Desktop-only effects
// (card tilt, cursor spotlight, magnetic buttons) need a fine pointer that can
// hover. Everything writes transform / translate / opacity only.
// - Scroll progress bar under the header (scaleX).
// - Rotating "We help you …" phrase with a typing caret (home hero). The
//   letters are written to data-text and drawn by CSS (::before), never as
//   text nodes, so the page text keeps the one visually hidden sentence.
//   The width is reserved in CSS.
// - Cards tilt toward the cursor (max 6deg), dark sections get a soft
//   spotlight that follows the cursor, buttons lean slightly toward it.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

function onFrame<T extends Event>(fn: (e: T) => void) {
  let queued: T | null = null;
  return (e: T) => {
    if (!queued) requestAnimationFrame(() => (fn(queued!), (queued = null)));
    queued = e;
  };
}

function progress() {
  const bars = [...document.querySelectorAll<HTMLElement>(".scroll-progress")];
  if (!bars.length) return;
  let max = 1;
  const measure = () => (max = Math.max(1, document.documentElement.scrollHeight - innerHeight));
  const paint = () => {
    const p = Math.min(1, Math.max(0, scrollY / max));
    for (const b of bars) b.style.transform = `scaleX(${p.toFixed(4)})`;
  };
  addEventListener("scroll", onFrame(paint), { passive: true });
  addEventListener("resize", onFrame(() => (measure(), paint())));
  addEventListener("load", () => (measure(), paint()));
  requestAnimationFrame(() => (measure(), paint()));
}

function typing() {
  const slot = document.querySelector<HTMLElement>("[data-typing]");
  const live = slot?.querySelector<HTMLElement>(".typing-live");
  if (!slot || !live) return;
  const words: string[] = JSON.parse(slot.dataset.typing || "[]");
  if (words.length < 2) return;
  document.documentElement.classList.add("typing-on");
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(slot);
  let w = 0;
  let n = words[0].length;
  let deleting = false;
  const show = (t: string) => (live.dataset.text = t);
  show(words[0]);
  const tick = () => {
    let wait = deleting ? 45 : 85;
    if (visible && !document.hidden) {
      const word = words[w];
      if (!deleting && n === word.length) {
        deleting = true;
        wait = 1700;
      } else if (deleting && n === 0) {
        deleting = false;
        w = (w + 1) % words.length;
        wait = 250;
      } else n += deleting ? -1 : 1;
      show(words[w].slice(0, n));
    } else wait = 400;
    setTimeout(tick, wait);
  };
  setTimeout(tick, 1900);
}

function tilt() {
  let current: HTMLElement | null = null;
  const reset = () => {
    if (!current) return;
    current.classList.remove("is-tilting");
    current.style.removeProperty("--rx");
    current.style.removeProperty("--ry");
    current = null;
  };
  document.addEventListener(
    "pointermove",
    onFrame((e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".lift") ?? null;
      if (card !== current) reset();
      if (!card) return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--rx", `${(-py * 6).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${(px * 6).toFixed(2)}deg`);
      card.classList.add("is-tilting");
      current = card;
    }),
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", reset);
}

function spotlight() {
  for (const host of document.querySelectorAll<HTMLElement>("[data-spotlight]")) {
    const glow = document.createElement("span");
    glow.className = "spotlight";
    glow.setAttribute("aria-hidden", "true");
    host.prepend(glow);
    host.addEventListener(
      "pointermove",
      onFrame((e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        glow.style.transform = `translate(${Math.round(e.clientX - r.left)}px, ${Math.round(e.clientY - r.top)}px)`;
      }),
      { passive: true },
    );
  }
}

function magnetic() {
  const els = document.querySelectorAll<HTMLElement>("[data-magnetic], .btn-on-dark, .btn-glow, a.bg-primary, button.bg-primary");
  for (const el of els) {
    el.classList.add("magnet");
    el.addEventListener(
      "pointermove",
      onFrame((e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
        el.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
      }),
      { passive: true },
    );
    el.addEventListener("pointerleave", () => (el.style.translate = ""));
  }
}

if (!reduce) {
  progress();
  typing();
  if (fine) {
    tilt();
    spotlight();
    magnetic();
  }
}
