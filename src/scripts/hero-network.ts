// Home hero: a connected node network on canvas, in the brand accent, that
// leans gently toward the cursor. Only on capable desktops: fine pointer,
// 1024px+, more than 4 CPU cores, more than 4 GB memory (when reported), no
// Save-Data, no reduced motion. Everyone else keeps the SVG circuit backdrop.
// At most 60 nodes, device pixel ratio capped at 1.5, paused off-screen and in
// hidden tabs.
type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

const canvas = document.querySelector<HTMLCanvasElement>(".hero-network");
const shell = canvas?.closest<HTMLElement>(".hero-shell");
const nav = navigator as Nav;
const capable =
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  matchMedia("(hover: hover) and (pointer: fine)").matches &&
  matchMedia("(min-width: 1024px)").matches &&
  (nav.hardwareConcurrency ?? 0) > 4 &&
  (nav.deviceMemory ?? 8) > 4 &&
  !nav.connection?.saveData;

const ctx = capable && canvas && shell ? canvas.getContext("2d") : null;
if (ctx && canvas && shell) run(canvas, shell, ctx);

function run(canvas: HTMLCanvasElement, shell: HTMLElement, ctx: CanvasRenderingContext2D) {
  shell.classList.add("net-on");
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--color-on-brand-accent").trim();
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  const LINK = 130;
  const MOUSE = 190;
  let w = 0;
  let h = 0;
  let nodes: { x: number; y: number; vx: number; vy: number }[] = [];
  const mouse = { x: 0, y: 0, on: false };

  const resize = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(60, Math.round((w * h) / 18000));
    nodes = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35 }));
  };
  resize();
  addEventListener("resize", resize);
  shell.addEventListener(
    "pointermove",
    (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.on = true;
    },
    { passive: true },
  );
  shell.addEventListener("pointerleave", () => (mouse.on = false));

  let visible = true;
  let raf = 0;
  const line = (ax: number, ay: number, bx: number, by: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  const frame = () => {
    raf = 0;
    if (!visible || document.hidden) return;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 1;
    for (const n of nodes) {
      if (mouse.on) {
        const dx = mouse.x - n.x;
        const dy = mouse.y - n.y;
        const d = Math.hypot(dx, dy);
        if (d < MOUSE && d > 1) {
          n.vx += (dx / d) * 0.012;
          n.vy += (dy / d) * 0.012;
        }
      }
      n.vx *= 0.99;
      n.vy *= 0.99;
      if (Math.hypot(n.vx, n.vy) < 0.08) {
        n.vx += (Math.random() - 0.5) * 0.04;
        n.vy += (Math.random() - 0.5) * 0.04;
      }
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) line(a.x, a.y, b.x, b.y, (1 - d / LINK) * 0.32);
      }
      if (mouse.on) {
        const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (d < MOUSE) line(a.x, a.y, mouse.x, mouse.y, (1 - d / MOUSE) * 0.55);
      }
    }
    ctx.globalAlpha = 0.85;
    for (const n of nodes) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    start();
  }).observe(shell);
  document.addEventListener("visibilitychange", start);
  start();
}
