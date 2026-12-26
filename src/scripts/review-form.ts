// Progressive enhancement for /review: inline errors, a live rating label and
// character count, photo preview, and a multipart submit that shows the
// success state in place. Without JS the form posts and lands on /review/thanks.
import { REVIEW_LIMITS, normaliseReview, photoProblem, validateReview, type FieldError } from "../lib/reviews/schema";

const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
const SPINNER =
  '<svg class="btn-spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".3" stroke-width="3"></circle><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path></svg>';
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function init(form: HTMLFormElement) {
  const started = Date.now();
  const $ = <T extends Element>(sel: string) => form.querySelector<T>(sel);
  const status = document.getElementById("review-status")!;
  const done = document.getElementById("review-done")!;
  const submit = $<HTMLButtonElement>("[data-submit]")!;
  const submitLabel = submit.textContent;
  const text = $<HTMLTextAreaElement>("#r-text")!;
  const count = document.getElementById("count-text")!;
  const ratingValue = document.getElementById("rating-value")!;
  const stars = form.querySelector<HTMLElement>(".star-rating")!;
  const photo = $<HTMLInputElement>("#r-photo")!;
  const preview = $<HTMLImageElement>("[data-photo-preview]")!;
  const remove = $<HTMLButtonElement>("[data-photo-remove]")!;
  form.noValidate = true;

  const setStatus = (html: string) => {
    status.innerHTML = html;
    status.classList.toggle("hidden", !html);
    if (html) status.focus();
  };
  const fieldEl = (f: string) => (f === "rating" ? stars : form.querySelector<HTMLElement>(`[name="${f}"]`));
  const clearErrors = () => {
    form.querySelectorAll<HTMLElement>(".field-error").forEach((p) => ((p.hidden = true), (p.textContent = "")));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  };
  const showErrors = (errors: FieldError[]) => {
    clearErrors();
    for (const e of errors) {
      const p = document.getElementById(`err-${e.field}`);
      if (p) ((p.textContent = e.message), (p.hidden = false));
      fieldEl(e.field)?.setAttribute("aria-invalid", "true");
    }
    const first = errors[0]?.field;
    if (first === "rating") form.querySelector<HTMLInputElement>('[name="rating"]')?.focus();
    else if (first) fieldEl(first)?.focus();
    if (errors.some((e) => !document.getElementById(`err-${e.field}`))) setStatus(errors.map((e) => escape(e.message)).join("<br>"));
  };

  form.querySelectorAll<HTMLInputElement>('[name="rating"]').forEach((r) =>
    r.addEventListener("change", () => {
      ratingValue.textContent = `${r.value} out of 5`;
      stars.removeAttribute("aria-invalid");
      document.getElementById("err-rating")!.hidden = true;
    }),
  );

  const updateCount = () => {
    const n = text.value.trim().length;
    count.textContent = n === 0 ? `Between ${REVIEW_LIMITS.text.min} and ${REVIEW_LIMITS.text.max} characters.` : n < REVIEW_LIMITS.text.min ? `${n} characters: ${REVIEW_LIMITS.text.min - n} more to go.` : `${n} of ${REVIEW_LIMITS.text.max} characters.`;
  };
  text.addEventListener("input", updateCount);

  let previewUrl = "";
  const clearPhoto = () => {
    photo.value = "";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    preview.hidden = true;
    preview.removeAttribute("src");
    remove.hidden = true;
  };
  photo.addEventListener("change", () => {
    const f = photo.files?.[0];
    const err = document.getElementById("err-photo")!;
    err.hidden = true;
    photo.removeAttribute("aria-invalid");
    if (!f) return clearPhoto();
    const problem = photoProblem(f);
    if (problem) {
      clearPhoto();
      err.textContent = problem;
      err.hidden = false;
      photo.setAttribute("aria-invalid", "true");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(f);
    preview.src = previewUrl;
    preview.alt = "Preview of your photo or logo";
    preview.hidden = false;
    remove.hidden = false;
  });
  remove.addEventListener("click", () => (clearPhoto(), photo.focus()));

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    setStatus("");
    const fd = new FormData(form);
    fd.set("elapsed", String(Date.now() - started));
    const fields: Record<string, unknown> = {};
    fd.forEach((v, k) => typeof v === "string" && (fields[k] = v));
    const errors = validateReview(normaliseReview(fields));
    const problem = photoProblem(photo.files?.[0]);
    if (problem) errors.push({ field: "photo", message: problem });
    if (errors.length) return showErrors(errors);
    if (!photo.files?.[0]) fd.delete("photo");

    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.innerHTML = `${SPINNER}<span>Sending…</span>`;
    try {
      const res = await fetch(form.action, { method: "POST", headers: { accept: "application/json" }, body: fd });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; errors?: FieldError[]; photoSkipped?: string };
      if (res.ok && json.ok) {
        form.hidden = true;
        done.hidden = false;
        const note = done.querySelector<HTMLElement>("[data-photo-note]")!;
        if (json.photoSkipped) ((note.textContent = json.photoSkipped), (note.hidden = false));
        done.focus();
        done.scrollIntoView({ block: "start" });
        clearPhoto();
        return;
      }
      if (res.status === 400 && json.errors?.length) showErrors(json.errors);
      else if (res.status === 429 || res.status === 413) setStatus(escape(json.message ?? "Please wait a while and try again."));
      else throw new Error(String(res.status));
      if (json.errors?.some((e) => e.field === "turnstile")) (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();
    } catch {
      setStatus(`Sorry, your review could not be sent just now. Your answers are still here, so please try again in a few minutes, or email it to us at <a class="font-semibold underline" href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`);
    }
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
    submit.textContent = submitLabel;
  });
}

const form = document.getElementById("review-form");
if (form instanceof HTMLFormElement) init(form);
