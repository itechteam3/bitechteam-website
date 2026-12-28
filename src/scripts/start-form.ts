// Progressive enhancement for the Start a Business form (/start-a-business).
// Without this script the form posts to /api/enquiry and lands on
// /start-a-business/thanks. With it: inline errors, a JSON submit, and on
// success the confirmation replaces the form (no new page).
import { normaliseStart, validateStart, type FieldError } from "../lib/enquiry/schema";

const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
const SPINNER =
  '<svg class="btn-spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".3" stroke-width="3"></circle><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path></svg>';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function init(form: HTMLFormElement) {
  const started = Date.now();
  const status = document.getElementById("start-status")!;
  const wrap = document.getElementById("start-form-wrap")!;
  const done = document.getElementById("start-confirmation")!;
  const submit = form.querySelector<HTMLButtonElement>("[data-submit]")!;
  const submitLabel = submit.textContent;
  form.noValidate = true;

  const data = () => {
    const out: Record<string, unknown> = {};
    const fd = new FormData(form);
    fd.forEach((v, k) => {
      if (typeof v !== "string") return;
      if (k === "services") (out.services as string[] | undefined) ? (out.services as string[]).push(v) : (out.services = [v]);
      else out[k] = v;
    });
    if (!out.services) out.services = [];
    return out;
  };

  const errorEl = (field: string) => document.getElementById(`err-${field}`);
  const controls = (field: string) => form.querySelectorAll<HTMLElement>(`[name="${field}"]`);
  const clearErrors = () => {
    form.querySelectorAll<HTMLElement>(".field-error").forEach((p) => ((p.hidden = true), (p.textContent = "")));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  };
  const showErrors = (errors: FieldError[]) => {
    clearErrors();
    for (const e of errors) {
      const p = errorEl(e.field);
      if (p) ((p.textContent = e.message), (p.hidden = false));
      controls(e.field).forEach((c) => c.setAttribute("aria-invalid", "true"));
    }
    const first = errors.find((e) => errorEl(e.field));
    if (first) (controls(first.field)[0] ?? errorEl(first.field))?.focus();
  };
  const setStatus = (html: string) => {
    status.innerHTML = html;
    status.classList.toggle("hidden", !html);
  };

  form.addEventListener("change", (ev) => {
    const name = (ev.target as HTMLInputElement).name;
    const p = name && errorEl(name);
    if (p && !p.hidden) ((p.hidden = true), controls(name).forEach((c) => c.removeAttribute("aria-invalid")));
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    setStatus("");
    const body = data();
    body.elapsed = String(Date.now() - started);
    const errors = validateStart(normaliseStart(body));
    if (errors.length) return showErrors(errors);

    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.innerHTML = `${SPINNER}<span>Sending…</span>`;
    try {
      const res = await fetch(form.action, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; errors?: FieldError[] };
      if (res.ok && json.ok) {
        wrap.hidden = true;
        done.hidden = false;
        document.getElementById("enquire")?.scrollIntoView({ block: "start" });
        document.getElementById("start-confirmation-title")?.focus();
        return;
      }
      if (res.status === 400 && json.errors?.length) showErrors(json.errors);
      else if (res.status === 429) setStatus(escape(json.message ?? "You've sent several enquiries in a short time. Please wait a while and try again."));
      else throw new Error(String(res.status));
      if (json.errors?.some((e) => e.field === "turnstile")) (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();
    } catch {
      setStatus(
        `Sorry, your enquiry could not be sent just now. Your answers are still here, so please try again in a few minutes, or email us at <a class="font-semibold underline" href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`,
      );
      status.focus?.();
    }
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
    submit.textContent = submitLabel;
  });
}

const form = document.getElementById("start-form");
if (form instanceof HTMLFormElement) init(form);
