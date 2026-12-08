// The enquiry form's fields, options and validation rules. Shared by the
// /contact page (browser) and the serverless function (api/enquiry.ts), so the
// two always agree. No dependencies: this file is bundled into both.

export type Option = { value: string; label: string };

export const ENQUIRY_TYPES = [
  { value: "contact", label: "Contact" },
  { value: "quote", label: "Quote" },
  { value: "start-a-business", label: "Start a business" },
] as const satisfies readonly Option[];

/** Figma "Business category · Start a business". */
export const BUSINESS_CATEGORIES: Option[] = [
  "Retail",
  "Service",
  "Food",
  "Freelance",
  "Consulting",
  "Technology",
  "Health",
  "Finance",
  "Education",
  "Hospitality",
  "Other",
].map((l) => ({ value: l.toLowerCase(), label: l }));

/** Kept in step with SERVICE_LINES in src/content/services.ts (a test checks). */
export const SERVICES: Option[] = [
  { value: "software-and-web", label: "Software & Web" },
  { value: "digital-marketing-and-content", label: "Digital Marketing & Content" },
  { value: "business-setup-and-development", label: "Business Setup & Development" },
  { value: "data-and-ai-automation", label: "Data & AI Automation" },
  { value: "training-and-consultancy", label: "Training & Consultancy" },
  { value: "not-sure", label: "Not sure yet" },
];

/** Kept in step with PACKAGES in src/content/services.ts (a test checks). */
export const PACKAGES: Option[] = [
  { value: "fast-service", label: "Fast service" },
  { value: "brand-and-content", label: "Brand and content" },
  { value: "web-and-software", label: "Web and software" },
  { value: "business-set-up", label: "Business set up" },
];

/** Kept in step with STAGES in src/content/services.ts (a test checks). */
export const STAGES: Option[] = [
  { value: "exploring", label: "Exploring an idea" },
  { value: "ready", label: "Ready to set up" },
  { value: "ongoing", label: "Needs ongoing support" },
];

/**
 * Budget ranges, naira only. PLACEHOLDER: the exact ranges are a draft for the
 * team to confirm (listed in src/content/PLACEHOLDERS.md notes).
 */
export const BUDGETS: Option[] = [
  { value: "under-300k", label: "Under ₦300k" },
  { value: "300k-1m", label: "₦300k – ₦1m" },
  { value: "1m-3m", label: "₦1m – ₦3m" },
  { value: "3m-plus", label: "₦3m+" },
  { value: "not-sure", label: "Not sure yet" },
];

/** Project duration options. PLACEHOLDER: draft buckets for the team to confirm. */
export const DURATIONS: Option[] = [
  { value: "under-1-month", label: "Under 1 month" },
  { value: "1-3-months", label: "1 – 3 months" },
  { value: "3-6-months", label: "3 – 6 months" },
  { value: "6-months-plus", label: "6 months or more" },
  { value: "not-sure", label: "Not sure yet" },
];

export const LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254 },
  phone: { max: 25 },
  idea: { max: 1000 },
  message: { min: 10, max: 4000 },
} as const;

/** Fields on step 1 (with JS the form shows these first); the rest are step 2. */
export const STEP_1 = ["type", "name", "email", "phone", "category", "service", "idea", "budget", "duration"] as const;
export const STEP_2 = ["message", "consent"] as const;

export type EnquiryType = (typeof ENQUIRY_TYPES)[number]["value"];

export type Enquiry = {
  type: EnquiryType;
  name: string;
  email: string;
  phone: string;
  category: string;
  service: string;
  package: string;
  stage: string;
  idea: string;
  budget: string;
  duration: string;
  message: string;
  consent: boolean;
};

export type FieldError = { field: string; message: string };

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
const PHONE = /^\+?[0-9 ()-]{7,}$/;

const has = (opts: readonly Option[], v: string) => opts.some((o) => o.value === v);
export const labelOf = (opts: readonly Option[], v: string) => opts.find((o) => o.value === v)?.label ?? v;

/** Accepts a plain object of strings (FormData entries or JSON) and tidies it. */
export function normalise(input: Record<string, unknown>): Enquiry {
  const s = (k: string) => (typeof input[k] === "string" ? (input[k] as string) : "").replace(/\r\n?/g, "\n").trim();
  const c = input.consent;
  return {
    type: s("type") as EnquiryType,
    name: s("name").replace(/\s+/g, " "),
    email: s("email").toLowerCase(),
    phone: s("phone"),
    category: s("category"),
    service: s("service"),
    package: s("package"),
    stage: s("stage"),
    idea: s("idea"),
    budget: s("budget"),
    duration: s("duration"),
    message: s("message"),
    consent: c === true || c === "on" || c === "true" || c === "yes",
  };
}

/** Friendly, field-level errors in form order. Empty list = valid. */
export function validate(e: Enquiry): FieldError[] {
  const errors: FieldError[] = [];
  const err = (field: string, message: string) => errors.push({ field, message });

  if (!has(ENQUIRY_TYPES, e.type)) err("type", "Choose what your enquiry is about.");

  if (!e.name) err("name", "Please tell us your name.");
  else if (e.name.length < LIMITS.name.min) err("name", "Your name looks too short.");
  else if (e.name.length > LIMITS.name.max) err("name", `Please keep your name under ${LIMITS.name.max} characters.`);

  if (!e.email) err("email", "Please add your email address so we can reply.");
  else if (e.email.length > LIMITS.email.max || !EMAIL.test(e.email)) err("email", "That email address doesn't look right. Check it and try again.");

  if (e.phone && (e.phone.length > LIMITS.phone.max || !PHONE.test(e.phone) || e.phone.replace(/\D/g, "").length < 7))
    err("phone", "That phone number doesn't look right. Use digits, for example +234 801 234 5678.");

  if (e.type === "start-a-business" && !e.category) err("category", "Choose the kind of business you want to start.");
  else if (e.category && !has(BUSINESS_CATEGORIES, e.category)) err("category", "Choose a business category from the list.");

  if (e.service && !has(SERVICES, e.service)) err("service", "Choose a service from the list.");
  if (e.idea.length > LIMITS.idea.max) err("idea", `Please keep this under ${LIMITS.idea.max} characters.`);
  if (e.budget && !has(BUDGETS, e.budget)) err("budget", "Choose a budget range from the list.");
  if (e.duration && !has(DURATIONS, e.duration)) err("duration", "Choose a project duration from the list.");

  if (!e.message) err("message", "Tell us a little about your project or question.");
  else if (e.message.length < LIMITS.message.min) err("message", "Please add a few more words so we understand what you need.");
  else if (e.message.length > LIMITS.message.max) err("message", `Please keep this under ${LIMITS.message.max} characters.`);

  if (!e.consent) err("consent", "Please tick the box so we can contact you about this enquiry.");

  // Hidden fields from links on other pages: drop silently if unknown (never an error the visitor can't fix).
  return errors;
}

/** Hidden context fields only keep known values. */
export function cleanContext(e: Enquiry): Enquiry {
  return { ...e, package: has(PACKAGES, e.package) ? e.package : "", stage: has(STAGES, e.stage) ? e.stage : "" };
}
