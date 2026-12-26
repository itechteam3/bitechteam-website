// The "Leave a review" form: fields, options and validation. Shared by the
// /review page (browser) and api/review.ts, so both always agree.
// No dependencies beyond the enquiry option list: bundled into both.
import { SERVICES } from "../enquiry/schema.js";

export type Option = { value: string; label: string };

/** The site's five service lines, plus "Other". */
export const REVIEW_SERVICES: Option[] = [...SERVICES.filter((s) => s.value !== "not-sure"), { value: "other", label: "Other" }];

/** Shown next to the checkbox and stored with every review, word for word. */
export const CONSENT_TEXT = "I agree BiTechTeam may publish my name, company and review on its website";

export const REVIEW_LIMITS = {
  name: { min: 2, max: 80 },
  company: { max: 120 },
  text: { min: 20, max: 1000 },
  photoBytes: 3 * 1024 * 1024,
} as const;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type ReviewInput = {
  name: string;
  company: string;
  service: string;
  rating: number;
  text: string;
  consent: boolean;
};

export type FieldError = { field: string; message: string };

const has = (opts: readonly Option[], v: string) => opts.some((o) => o.value === v);
export const serviceLabel = (v: string) => REVIEW_SERVICES.find((o) => o.value === v)?.label ?? "";

export function normaliseReview(input: Record<string, unknown>): ReviewInput {
  const s = (k: string) => (typeof input[k] === "string" ? (input[k] as string) : "").replace(/\r\n?/g, "\n").trim();
  const c = input.consent;
  const r = Number(s("rating") || input.rating);
  return {
    name: s("name").replace(/\s+/g, " "),
    company: s("company").replace(/\s+/g, " "),
    service: s("service"),
    rating: Number.isInteger(r) ? r : 0,
    // Collapse runs of blank lines; keep single line breaks.
    text: s("text").replace(/\n{3,}/g, "\n\n"),
    consent: c === true || c === "on" || c === "true" || c === "yes",
  };
}

/** Friendly, field-level errors in form order. Empty list = valid. */
export function validateReview(r: ReviewInput): FieldError[] {
  const errors: FieldError[] = [];
  const err = (field: string, message: string) => errors.push({ field, message });
  const L = REVIEW_LIMITS;

  if (!r.name) err("name", "Please tell us your name.");
  else if (r.name.length < L.name.min) err("name", "Your name looks too short.");
  else if (r.name.length > L.name.max) err("name", `Please keep your name under ${L.name.max} characters.`);

  if (r.company.length > L.company.max) err("company", `Please keep this under ${L.company.max} characters.`);

  if (!r.service) err("service", "Choose the service you used.");
  else if (!has(REVIEW_SERVICES, r.service)) err("service", "Choose a service from the list.");

  if (!(r.rating >= 1 && r.rating <= 5)) err("rating", "Choose a rating from 1 to 5 stars.");

  if (!r.text) err("text", "Please write a few words about your experience.");
  else if (r.text.length < L.text.min) err("text", `Please write at least ${L.text.min} characters.`);
  else if (r.text.length > L.text.max) err("text", `Please keep your review under ${L.text.max} characters.`);

  if (!r.consent) err("consent", "Please tick the box so we can publish your review.");
  return errors;
}

/** The photo checks the browser can do before upload (the server sniffs the bytes too). */
export function photoProblem(file: { size: number; type: string } | null | undefined): string | null {
  if (!file || file.size === 0) return null;
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "Please choose a JPG, PNG or WebP image.";
  if (file.size > REVIEW_LIMITS.photoBytes) return "That image is larger than 3 MB. Please choose a smaller one.";
  return null;
}
