// Footer newsletter form: inline errors, Turnstile loaded on first use, a JSON
// submit and the "Check your inbox." state in place. Without JS the form posts
// and lands on /newsletter/thanks.
type FieldError = { field: string; message: string };
type TurnstileApi = { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void };

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ts = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

function loadTurnstile(): Promise<TurnstileApi | null> {
  if (ts()) return Promise.resolve(ts()!);
  return new Promise((resolve) => {
    const wait = () => {
      let n = 0;
      const t = setInterval(() => {
        if (ts() || ++n > 100) {
          clearInterval(t);
          resolve(ts() ?? null);
        }
      }, 100);
    };
    // The contact, review and start pages load Turnstile already.
    if (document.querySelector("script[src^='https://challenges.cloudflare.com/turnstile/']")) return wait();
    const s = document.createElement("script");
    s.src = TURNSTILE_SRC;
    s.async = true;
    s.onload = wait;
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

export function initNewsletter(form: HTMLFormElement) {
  const card = form.closest<HTMLElement>("[data-newsletter-card]")!;
  const status = form.querySelector<HTMLElement>("[data-newsletter-status]")!;
  const submit = form.querySelector<HTMLButtonElement>("[data-submit]")!;
  const holder = form.querySelector<HTMLElement>("[data-newsletter-turnstile]");
  const key = form.dataset.turnstileKey;
  let widget: string | null = null;
  let started = false;

  const start = () => {
    if (started || !key || !holder) return;
    started = true;
    void loadTurnstile().then((t) => {
      if (t) widget = t.render(holder, { sitekey: key, theme: "light" });
    });
  };
  form.addEventListener("focusin", start);
  form.addEventListener("pointerdown", start);

  const setStatus = (html: string) => {
    status.innerHTML = html;
    status.classList.toggle("hidden", !html);
    if (html) status.focus();
  };
  const clearErrors = () => {
    form.querySelectorAll<HTMLElement>(".field-error").forEach((p) => ((p.hidden = true), (p.textContent = "")));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  };
  const showErrors = (errors: FieldError[]) => {
    clearErrors();
    for (const e of errors) {
      const p = form.querySelector<HTMLElement>(`#nl-err-${e.field}`);
      if (p) ((p.textContent = e.message), (p.hidden = false));
      form.querySelector(`[name="${e.field}"]`)?.setAttribute("aria-invalid", "true");
    }
    const first = errors[0]?.field;
    if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    if (errors.some((e) => !form.querySelector(`#nl-err-${e.field}`))) setStatus(errors.map((e) => escape(e.message)).join("<br>"));
  };

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    setStatus("");
    const data = Object.fromEntries([...new FormData(form).entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
    const errors: FieldError[] = [];
    const email = (data.email ?? "").trim();
    if (!email) errors.push({ field: "email", message: "Enter your email address." });
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push({ field: "email", message: "Enter a valid email address, like name@example.com." });
    if (!data.consent) errors.push({ field: "consent", message: "Tick the box to agree to receive email updates." });
    if (errors.length) return showErrors(errors);
    clearErrors();
    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    try {
      const res = await fetch(form.action, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ ...data, email }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; errors?: FieldError[] };
      if (res.ok && body.ok) {
        const tpl = card.querySelector<HTMLTemplateElement>("template[data-newsletter-sent]")!;
        const node = tpl.content.firstElementChild!.cloneNode(true) as HTMLElement;
        const p = node.querySelector<HTMLElement>("[data-sent-body]")!;
        p.textContent = (p.textContent ?? "").replace("{email}", email);
        card.replaceChildren(node);
        node.focus();
        return;
      }
      if (body.errors?.length) showErrors(body.errors);
      else setStatus(escape(body.message ?? "Sorry, something went wrong. Please try again."));
      if (widget) ts()?.reset(widget);
    } catch {
      setStatus("We couldn't reach the server. Check your connection and try again.");
    } finally {
      submit.disabled = false;
      submit.removeAttribute("aria-busy");
    }
  });
}
