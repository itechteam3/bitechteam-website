// Contact, Leave a review, Reviews, the thank-you pages and the 404 page
// (admin "Pages"). Only words live here: form field names, option values,
// limits and routing stay in code (src/lib/enquiry, src/lib/reviews).
import { definePage } from "./pages";
import { BUDGETS, BUSINESS_CATEGORIES, DURATIONS, ENQUIRY_TYPES, SERVICES } from "../lib/enquiry/schema";

const labelsOf = (list: readonly { value: string; label: string }[]) => Object.fromEntries(list.map((o) => [o.value, o.label])) as Record<string, string>;
/** Option lists with the labels from the page content (values unchanged). */
export const withLabels = (list: readonly { value: string; label: string }[], labels: Record<string, string>) => list.map((o) => ({ value: o.value, label: labels[o.value] || o.label }));

const backLinks = [
  { label: "Home", href: "/" },
  { label: "Services", href: "/services" },
  { label: "Packages", href: "/packages" },
];

export const contactPage = definePage(
  "contact",
  { label: "Contact", path: "/contact" },
  {
    hero: {
      eyebrow: "Contact",
      title: "Let’s talk about what you’re building",
      lead: "One smart enquiry form for general contact and project quotes. Starting a business? The Start a Business page has its own form.",
      actions: [
        { label: "Talk to us", href: "#enquiry" },
        { label: "See how it works", href: "#enquiry-how", variant: "secondary" as const },
      ],
    },
    touch: { heading: "Get in touch", email: "Email", phone: "Phone and WhatsApp", whatsapp: "Chat on WhatsApp", location: "Location", follow: "Follow BiTechTeam" },
    form: {
      heading: "Smart enquiry form",
      how: "Step 1 collects your contact details, enquiry type, business type, service, an optional business idea, budget and duration. Step 2 collects the project description and your consent. Fields marked * are required.",
      progress: "Step 1 of 2",
      step1: { legend: "Step 1 of 2: your details and requirements", title: "Step 1 of 2 · Your details and requirements", intro: "Complete these details first. Add your project description and consent on the next step." },
      step2: { legend: "Step 2 of 2: your project and consent", title: "Step 2 of 2 · Your project", intro: "Tell us what you need. The more detail you share, the more useful our reply." },
      fields: {
        type: { label: "Enquiry type *" },
        name: { label: "Full name *", placeholder: "Your name" },
        email: { label: "Email address *", placeholder: "you@example.com" },
        phone: { label: "Phone / WhatsApp", placeholder: "+234…" },
        category: { label: "Business category · Start a business", empty: "Choose a category", hint: "Required when you are starting a business." },
        service: { label: "Service of interest", empty: "Choose a service" },
        idea: { label: "Business idea (optional)", placeholder: "Describe the business idea or recommendation you have in mind…" },
        budget: { label: "Budget range" },
        duration: { label: "Project duration", empty: "Choose a duration" },
        message: { label: "Project description *", placeholder: "What are you building or planning? Goals, timing and anything we should know…" },
      },
      consent: "I agree that BiTechTeam may contact me about this enquiry. *",
      privacyLink: { before: "Read our", label: "Privacy Policy" },
      next: "Continue",
      back: "Back",
      submit: "Send enquiry",
      options: { types: labelsOf(ENQUIRY_TYPES), categories: labelsOf(BUSINESS_CATEGORIES), services: labelsOf(SERVICES), budgets: labelsOf(BUDGETS), durations: labelsOf(DURATIONS) },
    },
    talk: { heading: "Ready to move forward?", lead: "Tell us what you are building and the right next step can be discussed.", card: { title: "Start a conversation", body: "Share your goals and receive a relevant response from the team.", href: "#enquiry" } },
  },
);

export const contactThanksPage = definePage(
  "contact-thanks",
  { label: "Contact: thank you", path: "/contact/thanks" },
  {
    eyebrow: "Enquiry sent",
    heading: "Thanks for getting in touch.",
    body: { before: "Thanks — the BiTechTeam team will reply", email: "at the email address you gave us", after: ". We have also sent you a copy of your enquiry." },
    addSomething: "Need to add something? Email",
    links: backLinks,
  },
);

export const reviewPage = definePage(
  "review",
  { label: "Leave a review", path: "/review" },
  {
    hero: { eyebrow: "Reviews", title: "Leave a review", lead: "Worked with BiTechTeam? Tell others how it went. Your review appears on the website once the team has approved it." },
    form: {
      heading: "Your review",
      intro: "Fields marked * are required. It takes about two minutes.",
      fields: {
        name: { label: "Your name *", placeholder: "Your name" },
        company: { label: "Company / role", placeholder: "e.g. Founder, Ada’s Kitchen", hint: "Optional." },
        service: { label: "Service you used *", empty: "Choose a service" },
        rating: { label: "Your rating *", none: "No rating yet" },
        text: { label: "Your review *", placeholder: "What did BiTechTeam help you with, and how did it go?" },
        photo: { label: "Photo or logo", remove: "Remove photo", hint: "Optional. JPG, PNG or WebP, up to 3 MB. Shown small next to your review." },
      },
      privacyLink: { before: "Read our", label: "Privacy Policy" },
      submit: "Send review",
    },
    done: { eyebrow: "Review sent", heading: "Thanks — your review will appear once approved.", home: "Back to the home page" },
  },
);

export const reviewThanksPage = definePage(
  "review-thanks",
  { label: "Leave a review: thank you", path: "/review/thanks" },
  {
    eyebrow: "Review sent",
    heading: "Thanks — your review will appear once approved.",
    photoNote: "Your review was sent, but photo uploads aren't available right now, so it was saved without the photo.",
    links: backLinks.slice(0, 2),
  },
);

export const reviewsPage = definePage(
  "reviews",
  { label: "Reviews", path: "/reviews" },
  {
    hero: { eyebrow: "Reviews", title: "What clients say", lead: "Reviews from people BiTechTeam has worked with, published with their permission.", actions: [{ label: "Leave a review", href: "/review" }] },
    leaveLink: "Worked with us? Leave a review",
  },
);

export const notFoundPage = definePage(
  "not-found",
  { label: "Page not found (404)", path: "/404" },
  {
    eyebrow: "Error 404",
    heading: "We can’t find that page.",
    body: "The link may be old or the page may have moved. Try one of these instead.",
    links: backLinks.slice(0, 2),
  },
);
