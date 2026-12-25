// Progressive enhancement for the /contact enquiry form. Without this script
// the form is one long page that posts to /api/enquiry. With it: two steps
// with a progress bar, inline errors, prefill from the link that brought the
// visitor here, and a JSON submit that goes to /contact/thanks on success.
import { applyPrefill, prefillFrom } from "../lib/enquiry/prefill";
import { PACKAGES, STAGES, STEP_1, labelOf, normalise, validate, type FieldError } from "../lib/enquiry/schema";

const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
// Submit button states: a spinner while sending, a check when sent (motion.css
// spins/pops them only without reduced motion).
const SPINNER =
  '<svg class="btn-spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".3" stroke-width="3"></circle><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path></svg>';
const CHECK =
  '<svg class="btn-check" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const THANKS_EMAIL_KEY = "bt-enquiry-email";

function init(form: HTMLFormElement) {
  const started = Date.now();
  const $ = <T extends Element>(sel: string) => form.querySelector<T>(sel);
  const steps = [...form.querySelectorAll<HTMLFieldSetElement>("[data-step]")];
  const progress = document.getElementById("enquiry-progress")!;
  const status = document.getElementById("enquiry-status")!;
  const submit = $<HTMLButtonElement>("[data-submit]")!;
  const submitLabel = submit.textContent;
  let step = 1;

  // Prefill from ?type=…&package=…&stage=…&service=…
  const values = prefillFrom(location.search);
  applyPrefill(form, values);
  const context = [values.package && `Package: ${labelOf(PACKAGES, values.package)}`, values.stage && `Business stage: ${labelOf(STAGES, values.stage)}`].filter(Boolean);
  const note = document.getElementById("enquiry-context");
  if (note && context.length) {
    note.textContent = `${context.join(" · ")}. This will be included with your enquiry.`;
    note.classList.remove("hidden");
  }
  try {
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.origin === location.origin && ref.pathname !== "/contact") ($<HTMLInputElement>('[name="source"]')!).value = ref.pathname.slice(0, 200);
  } catch {}

  // Two steps.
  form.noValidate = true;
  form.classList.add("is-stepped");
  progress.classList.remove("hidden");
  form.querySelectorAll("[data-js-only]").forEach((el) => el.classList.remove("hidden"));
  steps[1].classList.remove("mt-8", "border-t", "pt-6");

  const show = (n: number, focus = true) => {
    step = n;
    steps.forEach((s) => (s.hidden = Number(s.dataset.step) !== n));
    progress.querySelector("[data-progress-label]")!.textContent = `Step ${n} of 2`;
    (progress.querySelector("[data-progress-bar]") as HTMLElement).style.width = n === 1 ? "50%" : "100%";
    if (focus) document.getElementById(`step-${n}-title`)?.focus();
  };
  show(1, false);

  const data = () => {
    const out: Record<string, unknown> = {};
    new FormData(form).forEach((v, k) => typeof v === "string" && (out[k] = v));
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
    if (!first) return;
    if ((STEP_1 as readonly string[]).includes(first.field) && step !== 1) show(1, false);
    else if (!(STEP_1 as readonly string[]).includes(first.field) && step !== 2) show(2, false);
    const target = controls(first.field)[0] ?? document.getElementById(`err-${first.field}`);
    target?.focus();
  };
  const setStatus = (html: string) => {
    status.innerHTML = html;
    status.classList.toggle("hidden", !html);
  };

  form.addEventListener("input", (ev) => {
    const name = (ev.target as HTMLInputElement).name;
    if (!name) return;
    const p = errorEl(name);
    if (p && !p.hidden) ((p.hidden = true), controls(name).forEach((c) => c.removeAttribute("aria-invalid")));
  });

  $("[data-next]")!.addEventListener("click", () => {
    setStatus("");
    const errors = validate(normalise(data())).filter((e) => (STEP_1 as readonly string[]).includes(e.field));
    if (errors.length) return showErrors(errors);
    clearErrors();
    show(2);
  });
  $("[data-back]")!.addEventListener("click", () => show(1));
  // Enter in a step 1 field moves on instead of submitting half a form.
  form.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && step === 1 && (ev.target as HTMLElement).tagName === "INPUT") {
      ev.preventDefault();
      ($<HTMLButtonElement>("[data-next]"))!.click();
    }
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    if (step === 1) return ($<HTMLButtonElement>("[data-next]"))!.click();
    setStatus("");
    const body = data();
    body.elapsed = String(Date.now() - started);
    const errors = validate(normalise(body));
    if (errors.length) return showErrors(errors);

    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.innerHTML = `${SPINNER}<span>Sending…</span>`;
    try {
      const res = await fetch(form.action, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; errors?: FieldError[] };
      if (res.ok && json.ok) {
        try {
          sessionStorage.setItem(THANKS_EMAIL_KEY, String(body.email ?? ""));
        } catch {}
        submit.innerHTML = `${CHECK}<span>Sent</span>`;
        submit.removeAttribute("aria-busy");
        setTimeout(() => location.assign("/contact/thanks"), reduceMotion() ? 0 : 450);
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

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const form = document.getElementById("enquiry-form");
if (form instanceof HTMLFormElement) init(form);
