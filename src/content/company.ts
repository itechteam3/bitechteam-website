// Work, About, Careers, FAQ and legal page copy (Figma "Sitemap / Work",
// "About", "Careers", "FAQ", "Privacy", "Terms"). Designer notes in the
// Figma copy ("[Confirm …]", "requires client permission") are placeholders here.
import type { Card, Needed } from "./types";
import { contentPreview } from "./blog";
import type { Hero } from "./services";

const howItWorks = { label: "See how it works", href: "/services#how-it-works", variant: "secondary" as const };
const talk = { label: "Talk to us", href: "/contact" };

/** The closing "Ready to move forward?" block with a "Talk to us" link card. */
export const readyCta = {
  heading: "Ready to move forward?",
  lead: "Tell us what you are building and the right next step can be discussed.",
  card: { title: "Talk to us", body: "Share your goals and receive a relevant response from the team.", href: "/contact" } satisfies Card,
};

// ---------------------------------------------------------------------------
// /work

export type CaseStudy = { status: string; placeholder: string };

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

export const workPage = {
  hero: {
    eyebrow: "Selected work",
    title: "Good ideas, made real",
    lead: "A portfolio of websites, brands and digital products. Only approved client work and verified outcomes are published.",
    actions: [talk, howItWorks],
  } satisfies Hero,
  cases: {
    heading: "Case studies",
    lead: "Client names may be anonymised; publication requires client permission.",
    items: [
      { status: "Client permission required", placeholder: "Case study 1 (client permission required): client name or anonymised label, the problem, what we did, the verified result and an approved project image" },
      { status: "Client permission required", placeholder: "Case study 2 (client permission required): client name or anonymised label, the problem, what we did, the verified result and an approved project image" },
    ] satisfies CaseStudy[],
    templatesCard: { tag: "Demo links needed", title: "Website templates", body: "Live demos on a company domain, not personal hosting.", href: "#templates" },
  },
  byService: {
    heading: "Explore by service",
    lead: "Browse projects by the service delivered.",
    items: [
      { title: "Websites and apps", href: "/services/software-and-web" },
      { title: "Brand and content", href: "/services/digital-marketing-and-content" },
      { title: "Data and AI", href: "/services/data-and-ai-automation" },
    ],
  },
  templates: {
    heading: "Website templates",
    lead: "Website templates we have built. Live demos will be published on a BiTechTeam company domain.",
  },
};

// ---------------------------------------------------------------------------
// /about

// Names, roles and photos as shown on the current site (bitechteam.org/team.html);
// roles verbatim except consistent spacing around "/". Elijah's photo was
// supplied by him. Photos: public/images/team/<slug>.webp (300px) and @2x (600px).
export type TeamMember = { name: string; role: string; photo: string };

export const TEAM: TeamMember[] = [
  { name: "Samuel Inyima", role: "Founder / CEO", photo: "samuel-inyima" },
  { name: "Elijah Ayanlere", role: "Technical Co-founder / CTO", photo: "elijah-ayanlere" },
  { name: "Victor Chisom", role: "Head of Content Creation & Social Media Influencer", photo: "victor-chisom" },
  { name: "Glory Alozie", role: "Head of Quality Assurance Engineering / Business Development & Management", photo: "glory-alozie" },
  { name: "Faith Elijah", role: "Head of Mobile App Development", photo: "faith-elijah" },
  { name: "Temilade Adeniran Oluwatoyin", role: "Legal Officer & Business Strategist", photo: "temilade-adeniran-oluwatoyin" },
];

export const aboutPage = {
  hero: {
    eyebrow: "About BiTechTeam",
    title: "Business thinking. Digital craft.",
    lead: "BiTechTeam brings strategy, design and technology together to help businesses start, run and grow.",
    actions: [talk, howItWorks],
  } satisfies Hero,
  story: {
    heading: "Our story and mission",
    story: "Our story: the company approved origin story",
    mission: { title: "Our mission", placeholder: "Our mission: the approved mission statement" },
    how: { title: "How we work", body: "Understand the need · Plan the right solution · Build and improve." } satisfies Card,
  },
  facts: {
    heading: "Company facts",
    lead: "The registered details of the company.",
    labels: ["Legal company name", "Founding year", "Location", "CAC number"],
    placeholder: "Company facts: registered company name, founding year, location and address (city and country), office hours, phone or WhatsApp number, and CAC number if applicable (confirm from company records; do not infer)",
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
    linkedin: "Team LinkedIn profiles: the LinkedIn URL each team member wants shown (optional)",
  },
};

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

export const openJobs = (): Job[] => (contentPreview() ? [PREVIEW_JOB] : JOBS);

export const careersPage = {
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
};

// ---------------------------------------------------------------------------
// /faq

/** a: our own answer (or a placeholder). help: a BiManage help article slug (null = help centre home). */
export type Faq = { q: string; a: string | Needed } | { q: string; help: string | null };

export const faqPage = {
  hero: {
    eyebrow: "Help and answers",
    title: "Frequently asked questions",
    lead: "Helpful answers about BiTechTeam services, business set up and BiManage.",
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
      heading: "Services and business set up",
      lead: "How to reach the team and start a request.",
      items: [
        { q: "How do I request a quote?", a: "Use the enquiry form and choose the quote enquiry type." },
        { q: "How do I start a business?", a: "Use the Start a business page and send one enquiry." },
        { q: "", a: { placeholder: "General FAQ 7: question and approved answer" } },
        { q: "", a: { placeholder: "Services FAQ 8: question and approved answer" } },
        { q: "", a: { placeholder: "Business set up FAQ 9: question and approved answer" } },
      ] satisfies Faq[],
    },
  ],
};

// ---------------------------------------------------------------------------
// Legal pages. Names are exactly "Privacy Policy" and "Terms of Use".

export const LEGAL = {
  "/privacy": {
    name: "Privacy Policy",
    lead: "How BiTechTeam handles personal information submitted through this website.",
    placeholder: "Privacy Policy: legal text needed (legal approval required). The design plans sections on the data collected, how it is used, retention and deletion, and a privacy contact.",
  },
  "/terms": {
    name: "Terms of Use",
    lead: "The terms for using the BiTechTeam website and the services described on it.",
    placeholder: "Terms of Use: legal text needed (legal approval required). The design plans sections on website use, services and quotes, intellectual property, and liability and contact.",
  },
} as const;
