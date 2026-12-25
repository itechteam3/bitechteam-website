// Turns the query string used by links elsewhere on the site into starting
// values for the enquiry form:
//   /contact?type=quote&package=<slug>              (Packages)
//   /contact?type=start-a-business&stage=<value>    (Start a business)
//   /contact?type=service&service=<slug>            (service detail pages)
//   /contact?service=<slug>
// Unknown values are ignored.
import { BUDGETS, BUSINESS_CATEGORIES, DURATIONS, ENQUIRY_TYPES, PACKAGES, SERVICES, STAGES, type Option } from "./schema";

export type Prefill = Partial<Record<"type" | "service" | "package" | "stage" | "category" | "budget" | "duration", string>>;

const pick = (opts: readonly Option[], v: string | null) => (v && opts.some((o) => o.value === v) ? v : undefined);

/** Package slug -> the service line it belongs to (so the service select is filled too). */
const PACKAGE_SERVICE: Record<string, string> = {
  "brand-and-content": "digital-marketing-and-content",
  "web-and-software": "software-and-web",
  "business-set-up": "business-setup-and-development",
};

export function prefillFrom(search: string | URLSearchParams): Prefill {
  const q = typeof search === "string" ? new URLSearchParams(search) : search;
  const out: Prefill = {};
  const rawType = q.get("type");
  // Service detail pages send type=service: a request about a service is a quote.
  out.type = rawType === "service" ? "quote" : pick(ENQUIRY_TYPES, rawType);
  out.package = pick(PACKAGES, q.get("package"));
  out.stage = pick(STAGES, q.get("stage"));
  out.service = pick(SERVICES, q.get("service")) ?? (out.package ? PACKAGE_SERVICE[out.package] : undefined);
  out.category = pick(BUSINESS_CATEGORIES, q.get("category"));
  out.budget = pick(BUDGETS, q.get("budget"));
  out.duration = pick(DURATIONS, q.get("duration"));
  if (!out.type && out.package) out.type = "quote";
  if (!out.type && out.stage) out.type = "start-a-business";
  if (!out.type && out.service) out.type = "quote";
  for (const k of Object.keys(out) as (keyof Prefill)[]) if (out[k] === undefined) delete out[k];
  return out;
}

/** Applies prefill values to a form's controls (selects, radios, hidden inputs). */
export function applyPrefill(form: HTMLFormElement, values: Prefill) {
  for (const [name, value] of Object.entries(values)) {
    if (!value) continue;
    const els = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`);
    els.forEach((el) => {
      if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")) el.checked = el.value === value;
      else el.value = value;
    });
  }
}
