// Work, About, Careers, FAQ and legal page copy (Figma "Sitemap / Work",
// "About", "Careers", "FAQ", "Privacy", "Terms"). Designer notes in the
// Figma copy ("[Confirm …]", "requires client permission") was replaced with final copy.
import type { Card, Needed } from "./types";
import { contentPreview } from "./blog";
import type { Hero } from "./services";
import { CMS, mergeFaqGroups, mergeJobs, mergeTeam } from "./cms";
import { definePage } from "./pages";
import { ABOUT_FACT_LINE } from "../config/site";

const howItWorks = { label: "See how it works", href: "/services#how-it-works", variant: "secondary" as const };
const talk = { label: "Talk to us", href: "/contact" };

/** The closing "Ready to move forward?" block with a "Talk to us" link card. */
export const readyCta = definePage("ready-cta", { label: "Shared: “Ready to move forward?” block", path: "" }, {
  heading: "Ready to move forward?",
  lead: "Tell us what you are building and the right next step can be discussed.",
  card: { title: "Talk to us", body: "Share your goals and receive a relevant response from the team.", href: "/contact" } satisfies Card,
});

// ---------------------------------------------------------------------------
// /work (hidden: see src/content/work.ts). Templates are kept for later; not shown.

/**
 * The website templates from the old site's "Digital Products". The audit
 * appendix lists 14 named demos; the "15th" in the audit summary has no name
 * or URL, so it is not listed. Every demo link must move to a BiTechTeam
 * company domain before it is published.
 */
export type Template = { name: string; note?: string; demo: string | Needed };

const demoNeeded = (name: string): Needed => ({ placeholder: `${name}: demo link needed (on a BiTechTeam company domain) and an approved preview image` });

export const TEMPLATE_NAMES = [
  "Willies Real Estate",
  "Academy Site",
  "Crypto website template",
  "Restaurantly",
  "Bizler Multipurpose Business",
  "BITEME Restaurant",
  "Xarkasin Car Dealer",
  "Model Beauty Pageant",
  "VTU",
  "Shifter Transport Logistics",
  "Webuni",
  "Sprin Courses and Events",
  "Kuntosala Gym",
  "Galio Mega Shop",
] as const;

export const TEMPLATES: Template[] = TEMPLATE_NAMES.map((name) => ({
  name,
  note: name === "Crypto website template" ? "Website template only; not an investment offer." : undefined,
  demo: demoNeeded(name),
}));

// ---------------------------------------------------------------------------
// /about

// Names, roles and photos as shown on the current site (bitechteam.org/team.html);
// roles verbatim except consistent spacing around "/". Elijah's photo was
// supplied by him. Photos: public/images/team/<slug>.webp (300px) and @2x (600px).
/** photo: file name in public/images/team (committed); photoUrl: a media-library photo from the admin. */
export type TeamMember = { name: string; role: string; photo: string; photoUrl?: string; photoAlt?: string };

/** The committed team (fallback when the admin's feed isn't available). */
export const COMMITTED_TEAM: TeamMember[] = [
  { name: "Samuel Inyima", role: "Founder / CEO", photo: "samuel-inyima" },
  { name: "Elijah Ayanlere", role: "Technical Co-founder / CTO", photo: "elijah-ayanlere" },
  { name: "Victor Chisom", role: "Head of Content Creation & Social Media Influencer", photo: "victor-chisom" },
  { name: "Glory Alozie", role: "Head of Quality Assurance Engineering / Business Development & Management", photo: "glory-alozie" },
  { name: "Faith Elijah", role: "Head of Mobile App Development", photo: "faith-elijah" },
];

/** The team on About: published in the admin when available, else the committed list. */
export const TEAM: TeamMember[] = mergeTeam(COMMITTED_TEAM, CMS.team);

export const aboutPage = definePage("about", { label: "About", path: "/about" }, {
  hero: {
    eyebrow: "About BiTechTeam",
    title: "Business thinking. Digital craft.",
    lead: "BiTechTeam is a technology-powered business development company helping individuals and businesses turn ideas into structured ventures, establish their digital foundations and grow with the right technology and support.",
    actions: [talk, howItWorks],
  } satisfies Hero,
  story: {
    heading: "Our story and mission",
    story:
      "BiTechTeam started in 2023 to help businesses with the digital side of growing: websites, software, branding and the practical steps of setting up. In December 2025 we registered with the Corporate Affairs Commission as BiTechTeam Limited. Today we bring five service lines, business setup support and our own product, BiManage, together under one team.",
    mission: { title: "Our mission", body: "To give businesses the technology, digital presence and practical support they need to start, run and grow with confidence." } satisfies Card,
    vision: { title: "Our vision", body: "A future where every ambitious business, from a first idea to an established company, runs on simple, reliable digital tools." } satisfies Card,
    how: { title: "How we work", body: "Understand the need · Plan the right solution · Build and improve." } satisfies Card,
  },
  values: {
    heading: "What we value",
    cards: [
      { title: "Clarity", body: "Plain language, agreed scope and no surprises." },
      { title: "Craft", body: "Work that is useful, well made and built to last." },
      { title: "Ownership", body: "We take responsibility for what we deliver, start to finish." },
      { title: "Partnership", body: "We work alongside you and keep the next step clear." },
    ] satisfies Card[],
  },
  facts: {
    heading: "Company facts",
    lead: "The registered details of the company.",
    line: ABOUT_FACT_LINE,
    labels: { email: "Email", legalName: "Legal name", founded: "Founded", location: "Location", phone: "Phone" },
  },
  bring: {
    heading: "What we bring",
    cards: [
      { title: "Product thinking", body: "Turning real needs into useful experiences." },
      { title: "Technology & craft", body: "Building useful, thoughtful digital products." },
      { title: "Business understanding", body: "Keeping the work practical and purposeful." },
    ] satisfies Card[],
  },
  team: {
    heading: "The people behind BiTechTeam",
    lead: "Meet the team behind our services and products.",
  },
});

// ---------------------------------------------------------------------------
// /careers

export type Job = {
  slug: string;
  title: string;
  /** e.g. "Full time", "Contract". */
  type: string;
  location: string;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  /** Where to apply: a verified email address or URL. */
  apply: { label: string; href: string };
  /** From the admin: the full description (Markdown) instead of the two lists. */
  description?: string;
  /** From the admin: YYYY-MM-DD; the role is hidden after this day. */
  closingDate?: string;
};

/** Open roles. Empty means the "no open roles" state shows. */
export const JOBS: Job[] = [];

/** Layout-check preview only (CONTENT_PREVIEW=1 at build time); never in production. */
const PREVIEW_JOB: Job = {
  slug: "preview-role",
  title: "[Preview role]",
  type: "[Type]",
  location: "[Location]",
  summary: "[Preview summary: replaced by a real listing]",
  responsibilities: ["[Responsibility]", "[Responsibility]"],
  requirements: ["[Requirement]", "[Requirement]"],
  apply: { label: "[Application contact]", href: "/contact" },
};

export const openJobs = (): Job[] => (contentPreview() ? [PREVIEW_JOB] : mergeJobs(JOBS, CMS.careers));

export const careersPage = definePage("careers", { label: "Careers", path: "/careers" }, {
  hero: {
    eyebrow: "Careers",
    title: "Build useful things with us",
    lead: "Explore opportunities to work across strategy, design, technology and business development.",
    actions: [talk, howItWorks],
  } satisfies Hero,
  roles: {
    heading: "Open roles",
    lead: "Explore current opportunities or check back for future roles.",
    empty: { tag: "No open roles", title: "No open roles right now", body: "There are no open positions at the moment. Check back for future opportunities." },
  },
  apply: {
    heading: "How to apply",
    lead: "When a role becomes available, the listing will include its responsibilities, requirements and application details.",
    card: { title: "Application details", body: "A verified application contact will be published with each open role." } satisfies Card,
  },
  /** Headings on each role's page. */
  listing: { aboutTheRole: "About the role", howToApply: "How to apply" },
});

// ---------------------------------------------------------------------------
// /faq

/** a: our own answer (or a placeholder). help: a BiManage help article slug (null = help centre home). */
export type Faq = { q: string; a: string | Needed } | { q: string; help: string | null };

const faqPageCommitted = {
  hero: {
    eyebrow: "Help and answers",
    title: "Frequently asked questions",
    lead: "Helpful answers about BiTechTeam services, business setup and BiManage.",
    actions: [talk, howItWorks],
  } satisfies Hero,
  groups: [
    {
      id: "bimanage",
      heading: "BiManage",
      lead: "BiManage is a BiTechTeam product. Its own help centre has the current answers.",
      // Answered by BiManage's own help centre (the article is linked when the
      // build-time fetch finds it; otherwise the help centre home).
      items: [
        { q: "Is there a free plan?", help: "daily-credits" },
        { q: "Can I take payments online?", help: "how-customers-buy" },
        { q: "Does it work on my phone?", help: null },
        { q: "Can my team use it?", help: "invite-team-member" },
      ] satisfies Faq[],
    },
    {
      id: "services",
      heading: "Services and business setup",
      lead: "How to reach the team and start a request.",
      items: [
        { q: "How do I request a quote?", a: "Use the enquiry form and choose the quote enquiry type." },
        { q: "How do I start a business?", a: "Use the Start a business page and send one enquiry." },
        { q: "Where is BiTechTeam based?", a: "We are based in Lagos State, Nigeria. You can reach us by email, phone or WhatsApp." },
        { q: "Can I combine more than one service?", a: "Yes. Describe everything you need in one enquiry and the team will suggest how the pieces fit together." },
        { q: "Do you register businesses with the CAC?", a: "CAC registration is coordinated through our partners. We help you prepare what is needed and keep you updated along the way." },
      ] satisfies Faq[],
    },
  ],
};

/** FAQ page words (admin "Pages" → FAQ): the intro and each group's heading; the questions are the admin's FAQs. */
const faqWords = definePage("faq", { label: "FAQ", path: "/faq" }, {
  hero: faqPageCommitted.hero,
  groups: Object.fromEntries(faqPageCommitted.groups.map((g) => [g.id, { heading: g.heading, lead: g.lead }])) as Record<"bimanage" | "services", { heading: string; lead: string }>,
});
const faqGroups = faqPageCommitted.groups.map((g) => ({ ...g, ...faqWords.groups[g.id as "bimanage" | "services"] }));

/** FAQ page: questions published in the admin when available (per group), else the committed ones. */
export const faqPage = { hero: faqWords.hero, groups: mergeFaqGroups(faqGroups, CMS.faqs) };

// ---------------------------------------------------------------------------
// Legal pages. Names are exactly "Privacy Policy" and "Terms of Use".

const LEGAL_COMMITTED = {
  "/privacy": {
    name: "Privacy Policy",
    lead: "How BiTechTeam handles personal information submitted through this website.",
    updated: "28 December 2026",
    sections: [
      {
        heading: "Who we are",
        body: [
          "This website is run by BiTechTeam Limited, a company registered with the Corporate Affairs Commission (CAC), RC 9131260, based in Lagos State, Nigeria. For anything about your personal information, email bitechteamlimited@gmail.com.",
        ],
      },
      {
        heading: "What we collect",
        body: [
          "When you send an enquiry we collect what you type into the form: your name, email address, and (if you give them) phone or WhatsApp number, enquiry type, business category, service of interest, business idea, budget range, project duration and project description, plus your consent and the page you came from.",
          "The Start a Business form also asks for your preferred contact method, business stage, business type or industry, a short description of your idea and the help you need, and (if you give them) your business name, budget range, target launch date and other details.",
          "If you sign up for our newsletter we keep only what that needs: your email address, whether your subscription is pending, confirmed or unsubscribed, when you gave consent and the exact consent wording you agreed to, the page you signed up on, and a one-way (salted) hash of your IP address used to stop abuse. We never store the IP address itself.",
          "To keep spam out we record when the form was submitted and, where it is switched on, use a Cloudflare Turnstile check. We do not use advertising or tracking cookies. Your browser keeps your email address for the current tab only, to show it on the thank-you page.",
        ],
      },
      {
        heading: "Why we use it",
        body: [
          "We use your details only to reply to your enquiry, prepare a quote or proposal you asked for, and follow up about it. Our lawful basis is your consent and the steps you ask us to take before any agreement.",
          "Newsletter emails go only to addresses that confirmed the sign-up by clicking the link we email (double opt-in), on the basis of your consent. Every newsletter email has a one-click unsubscribe link, and you can also unsubscribe by emailing bitechteamlimited@gmail.com.",
          "We do not sell your information or use it for unrelated marketing.",
        ],
      },
      {
        heading: "Who handles it for us",
        body: [
          "Enquiries are stored in a secure database (MongoDB) and sent by email through our email provider (Resend). The website is hosted on Vercel. These providers process data on our behalf and may store it outside Nigeria, with safeguards in place.",
        ],
      },
      {
        heading: "How long we keep it",
        body: [
          "We keep a newsletter subscription until you unsubscribe. After that we keep only the record that you unsubscribed, so we don't email you again, unless you ask us to delete it. An address that never confirms gets no emails beyond the confirmation email.",
          "We keep enquiries for as long as we need them to respond and follow up. If we do not end up working together, we delete them within 24 months of our last contact. If we do work together, records are kept as long as the law requires.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "Under the Nigeria Data Protection Act 2023 you can ask to see the information we hold about you, correct it, delete it, object to how it is used, or withdraw your consent at any time. Email bitechteamlimited@gmail.com and we will respond.",
          "To have your newsletter record deleted completely, email us from the subscribed address and we will delete it.",
          "You can also complain to the Nigeria Data Protection Commission (NDPC).",
        ],
      },
      {
        heading: "Changes",
        body: ["If this policy changes, we will update this page and the date below."],
      },
    ],
  },
  "/terms": {
    name: "Terms of Use",
    lead: "The terms for using the BiTechTeam website and the services described on it.",
    updated: "25 December 2026",
    sections: [
      {
        heading: "About these terms",
        body: [
          "These terms apply when you use www.bitechteam.org, run by BiTechTeam Limited (RC 9131260), Lagos State, Nigeria. By using the website you agree to them.",
        ],
      },
      {
        heading: "Using the website",
        body: [
          "Use the website lawfully and do not try to disrupt it, gain unauthorised access, or send spam or harmful content through its forms.",
        ],
      },
      {
        heading: "Services, packages and quotes",
        body: [
          "The website describes our services and packages for information. Nothing on it is an offer that binds either side: scope, timeline and price are agreed with you in writing before any work begins.",
          "BiManage, our business management platform, has its own terms on its own website.",
        ],
      },
      {
        heading: "Intellectual property",
        body: [
          "The website's content, design and the BiTechTeam name and logo belong to BiTechTeam Limited. Do not copy or reuse them without our written permission. Product and tool names shown on the site belong to their owners.",
        ],
      },
      {
        heading: "Links and availability",
        body: [
          "We may link to other websites; we are not responsible for their content. We try to keep this website available and accurate but provide it as it is, without warranties.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "To the extent the law allows, BiTechTeam Limited is not liable for losses arising from using this website or relying on its general information. Nothing in these terms limits liability that cannot be limited by law.",
        ],
      },
      {
        heading: "Governing law",
        body: ["These terms are governed by the laws of the Federal Republic of Nigeria."],
      },
      {
        heading: "Contact",
        body: ["Questions about these terms: bitechteamlimited@gmail.com. If the terms change, we will update this page and the date below."],
      },
    ],
  },
};

/** Legal sections as limited markdown ("## Heading" then paragraphs): edited in the admin as rich text. */
const toMarkdown = (sections: readonly { heading: string; body: readonly string[] }[]) => sections.map((x) => [`## ${x.heading}`, ...x.body].join("\n\n")).join("\n\n");
const legalPage = (key: "privacy" | "terms", path: "/privacy" | "/terms") => {
  const l = LEGAL_COMMITTED[path];
  return definePage(key, { label: l.name, path }, { eyebrow: "Legal", name: l.name, lead: l.lead, updated: l.updated, updatedLabel: "Last updated:", markdown: toMarkdown(l.sections) });
};
export const LEGAL = { "/privacy": legalPage("privacy", "/privacy"), "/terms": legalPage("terms", "/terms") };
