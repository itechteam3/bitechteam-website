// Services, service detail, Start a business and Packages copy (Figma "Sitemap /
// Services", "Service detail", "Start a business", "Packages"). Only Software &
// Web has a detail frame in Figma; the other four detail pages use the same
// template, with copy taken from the Services page; outcomes and scope lines are final copy for the
// rest.
import type { Card, Needed, Section, Text } from "./types";
import { CMS, mergeServices } from "./cms";
import { definePage } from "./pages";
import { CONTACT_METHODS, START_SERVICES, START_STAGES } from "../lib/enquiry/schema";

export type Link = { label: string; href: string };
export type Action = Link & { variant?: "primary" | "secondary" };

export type Hero = {
  eyebrow: string;
  title: Text;
  lead: Text;
  actions: Action[];
};

export type CardSection = Section & { id?: string; cards: Card[]; placeholder?: string };

export type ServiceLine = {
  slug: string;
  /** Short name used in navigation, cards and breadcrumbs. */
  name: string;
  number: string;
  /** One line from the Services page card. */
  summary: string;
  hero: Hero;
  outcomes: CardSection;
  scope: CardSection;
  process: CardSection;
  work: Section & { caseStudy: string; related: Card };
  faq: CardSection;
  cta: Section;
};

export const ENQUIRY_SERVICE = (slug: string) => `/contact?type=service&service=${slug}`;

// ---------------------------------------------------------------------------
// Shared pieces

/** The generic three-step process from the Services page. */
const engagementSteps: Card[] = [
  { title: "01 · Tell us what you need", body: "Share your goals, context and the support you are looking for." },
  { title: "02 · We review and clarify", body: "The team reviews the request and follows up where more detail is needed." },
  { title: "03 · Agree the next step", body: "We confirm the scope, delivery approach or partner handover before work begins." },
];

const afterEnquiry: Card = {
  title: "What happens after I enquire?",
  body: "The team reviews your request and confirms the next step.",
};

const costQuestion: Card = {
  title: "How much does it cost?",
  body: "Pricing depends on your requirements and project scope. After reviewing your enquiry, we will provide a quote outlining the proposed deliverables and costs.",
};

const detailFaq = (cards: Card[]): CardSection => ({
  eyebrow: "Common questions",
  heading: { phone: "Before you request a quote.", desktop: "What to know before requesting a quote." },
  lead: { phone: "The team will confirm details that depend on your project.", desktop: "The team will confirm details that depend on your project." },
  cards,
});

const detailWork = (name: string, related: Card): ServiceLine["work"] => ({
  eyebrow: { phone: "Related work", desktop: "See relevant work" },
  heading: { phone: "Evidence led project examples.", desktop: "Approved project examples." },
  lead: {
    phone: "Approved project examples appear after client permission is confirmed.",
    desktop: "Approved case studies, screenshots and outcomes will be added when client permission and project details are confirmed.",
  },
  caseStudy: `${name} case study: approved project name, summary and verified outcome (client permission required)`,
  related,
});


// ---------------------------------------------------------------------------
// The five service lines

/** The committed service lines (fallback when the admin's feed isn't available). */
export const COMMITTED_SERVICE_LINES: ServiceLine[] = [
  {
    slug: "software-and-web",
    name: "Software & Web",
    number: "01",
    summary: "Websites, mobile apps, custom software and quality assurance shaped around real business needs.",
    hero: {
      eyebrow: "Service detail",
      title: "Software & web development",
      lead: {
        phone: "Digital products built around real business needs, from websites and mobile apps to custom software and quality assurance.",
        desktop: "Digital products shaped around real business needs, from websites and mobile apps to custom software, integrations and quality assurance.",
      },
      actions: [
        { label: "Talk to us", href: ENQUIRY_SERVICE("software-and-web") },
        { label: "See deliverables", href: "#deliverables", variant: "secondary" },
      ],
    },
    outcomes: {
      eyebrow: "Business outcomes",
      heading: { phone: "Build around the problem.", desktop: "Build around the problem, not just the technology." },
      lead: { phone: "Clarify users, workflows and constraints first.", desktop: "Clarify the audience, workflows and constraints before choosing a build approach." },
      cards: [
        { title: "A clearer digital experience", body: { phone: "Make websites and apps easier to use.", desktop: "Make websites and apps easier for customers to understand and use." } },
        { title: "Connected workflows", body: "Shape software around the way the business works." },
        { title: "A maintainable foundation", body: { phone: "Plan for usability and quality.", desktop: "Plan for usability, quality assurance and future improvement." } },
      ],
    },
    scope: {
      id: "deliverables",
      eyebrow: "What the work can include",
      heading: { phone: "A scope shaped around your needs.", desktop: "A scope shaped around your requirements." },
      lead: "Final deliverables are agreed after discovery and documented before work begins.",
      cards: [
        { title: "Discovery & UX", body: { phone: "Requirements, user flows and interface design.", desktop: "Requirements, user flows, information architecture and interface design." } },
        { title: "Web & application development", body: { phone: "Responsive websites and application experiences.", desktop: "Responsive websites, web applications and mobile experiences." } },
        { title: "Quality assurance", body: { phone: "Functional and responsive checks.", desktop: "Functional review, responsive checks and agreed refinements." } },
      ],
    },
    process: {
      eyebrow: { phone: "How we work", desktop: "How the work moves forward" },
      heading: "A transparent delivery process.",
      lead: { phone: "Discover → Define → Design & build → Test & hand over.", desktop: "Know what is being planned, reviewed and handed over at each stage." },
      cards: [
        { title: "01 · Discover", body: { phone: "Understand goals, users and constraints.", desktop: "Understand goals, users, requirements and constraints." } },
        { title: "02 · Define", body: { phone: "Agree scope and milestones.", desktop: "Agree scope, priorities, deliverables and milestones." } },
        { title: "03 · Design & build", body: { phone: "Create and review the solution.", desktop: "Create, implement and review the agreed solution." } },
        { title: "04 · Test & hand over", body: { phone: "Check quality and hand over.", desktop: "Check quality and provide the agreed handover." } },
      ],
    },
    work: detailWork("Software & Web", {
      title: "Related services",
      body: "Explore Digital Marketing & Content or Data & AI Automation where relevant.",
      href: "/services",
    }),
    faq: detailFaq([
      { title: { phone: "How much does it cost?", desktop: "How much does a website or app cost?" }, body: costQuestion.body },
      {
        title: { phone: "Can you improve an existing product?", desktop: "Can you work with an existing product?" },
        body: { phone: "Yes. Share the current setup and desired changes.", desktop: "Yes. Share the current setup and the improvements you need." },
      },
      afterEnquiry,
    ]),
    cta: {
      eyebrow: "Ready to discuss your project?",
      heading: "Tell us what you need to build.",
      lead: "Share your goals and requirements. Our team will review your request and confirm the next steps.",
    },
  },
  ...(
    [
      {
        slug: "digital-marketing-and-content",
        name: "Digital Marketing & Content",
        number: "02",
        title: "Digital marketing & content",
        summary: "Brand identity, graphic design, social media, email campaigns and creative content.",
        areas: ["Brand identity", "Graphic design", "Social media", "Email campaigns", "Creative content"],
        related: "Explore Software & Web or Business Setup & Development where relevant.",
        cta: "Tell us what you want to promote.",
        outcomes: [{ title: "A recognisable brand", body: "A consistent identity and look that people remember." }, { title: "Content that keeps you visible", body: "Design and content ready for social media and campaigns." }, { title: "Campaigns with a clear goal", body: "Email and social campaigns planned around what you want to promote." }],
        areaBodies: {"Brand identity": "Logo, colours and the basics of how your brand looks and sounds.", "Graphic design": "Flyers, social graphics, presentations and other visuals.", "Social media": "Planning and content for the channels your customers use.", "Email campaigns": "Newsletters and campaigns that reach your customers directly.", "Creative content": "Copy, images and short videos that tell your story."} as Record<string, string>,
      },
      {
        slug: "business-setup-and-development",
        name: "Business Setup & Development",
        number: "03",
        title: "Business setup & development",
        summary: "Business planning, consulting, project management and partner coordinated setup support.",
        areas: ["Business planning", "Consulting", "Project management", "Domain & Hosting (partner pathway)", "CAC Registration Assistance (partner pathway)"],
        related: "Starting a new business? See the Start a business page or explore Training & Consultancy.",
        relatedHref: "/start-a-business",
        cta: "Tell us where your business is today.",
        outcomes: [{ title: "A clear plan", body: "A business plan and next steps you can act on." }, { title: "Setup handled properly", body: "Registration, domain and hosting coordinated through trusted partners." }, { title: "Projects that stay on track", body: "Project management that keeps work moving and visible." }],
        areaBodies: {"Business planning": "Turning an idea into a practical plan with clear next steps.", "Consulting": "Advice on structure, operations and growth decisions.", "Project management": "Planning, tracking and coordinating work to an agreed timeline.", "Domain & Hosting (partner pathway)": "Your web address and hosting, set up through our partners.", "CAC Registration Assistance (partner pathway)": "Help preparing your CAC registration, completed through our partners."} as Record<string, string>,
      },
      {
        slug: "data-and-ai-automation",
        name: "Data & AI Automation",
        number: "04",
        title: "Data & AI automation",
        summary: "Data science, AI tools, workflow automation and cybersecurity support.",
        areas: ["Data science", "AI tools", "Workflow automation", "Cybersecurity support"],
        related: "Explore Software & Web or Training & Consultancy where relevant.",
        cta: "Tell us which work you want to simplify.",
        outcomes: [{ title: "Less manual work", body: "Repetitive tasks automated so your team can focus on the work that matters." }, { title: "Better use of your data", body: "Information organised so it can inform decisions." }, { title: "Safer systems", body: "Practical cybersecurity support for the tools you rely on." }],
        areaBodies: {"Data science": "Collecting, cleaning and analysing data to answer business questions.", "AI tools": "Practical AI assistants and tools built around your workflows.", "Workflow automation": "Connecting tools and automating routine steps.", "Cybersecurity support": "Reviewing and improving how your systems and data are protected."} as Record<string, string>,
      },
      {
        slug: "training-and-consultancy",
        name: "Training & Consultancy",
        number: "05",
        title: "Training & consultancy",
        summary: "Practical training and guidance to help individuals and teams build confidence with digital tools.",
        areas: ["Practical training", "Guidance for individuals", "Support for teams", "Confidence with digital tools"],
        related: "Explore Data & AI Automation or Business Setup & Development where relevant.",
        cta: "Tell us who needs support.",
        outcomes: [{ title: "Confident teams", body: "People who can use their digital tools with confidence." }, { title: "Practical skills", body: "Training built around the tools and tasks you use every day." }, { title: "Guidance when you need it", body: "Advice on choosing and adopting the right digital tools." }],
        areaBodies: {"Practical training": "Hands-on sessions focused on real tasks.", "Guidance for individuals": "One-to-one support for founders and professionals.", "Support for teams": "Training and follow-up for teams adopting new tools.", "Confidence with digital tools": "Building everyday digital skills step by step."} as Record<string, string>,
      },
    ] as const
  ).map(
    (s): ServiceLine => ({
      slug: s.slug,
      name: s.name,
      number: s.number,
      summary: s.summary,
      hero: {
        eyebrow: "Service detail",
        title: s.title,
        lead: s.summary,
        actions: [
          { label: "Talk to us", href: ENQUIRY_SERVICE(s.slug) },
          { label: "See deliverables", href: "#deliverables", variant: "secondary" },
        ],
      },
      outcomes: {
        eyebrow: "Business outcomes",
        heading: "What this support helps you achieve.",
        cards: [...s.outcomes],
      },
      scope: {
        id: "deliverables",
        eyebrow: "What the work can include",
        heading: { phone: "A scope shaped around your needs.", desktop: "A scope shaped around your requirements." },
        lead: "Final deliverables are agreed after discovery and documented before work begins.",
        cards: s.areas.map((a) => ({ title: a, body: s.areaBodies[a] })),
      },
      process: {
        eyebrow: { phone: "How we work", desktop: "How the work moves forward" },
        heading: "A clear way to work together.",
        lead: "Every request follows a consistent process, with clear ownership and next steps.",
        cards: engagementSteps,
      },
      work: detailWork(s.name, { title: "Related services", body: s.related, href: "relatedHref" in s ? s.relatedHref : "/services" }),
      faq: detailFaq([costQuestion, { title: "Can I combine this with other services?", body: "Yes. Tell us the areas you need help with and the team can review them together." }, afterEnquiry]),
      cta: {
        eyebrow: "Ready to move forward?",
        heading: s.cta,
        lead: "Share your goals and requirements. Our team will review your request and confirm the next steps.",
      },
    }),
  ),
];

const sectionWords = ({ cards: _cards, ...rest }: CardSection) => rest;

/** A service page's words beyond the admin's "Services" type (admin "Pages" → Service: …): hero, section headings, process, work, questions and closing call to action. */
function servicePage(slug: string) {
  const c = COMMITTED_SERVICE_LINES.find((x) => x.slug === slug)!;
  return definePage(
    `service-${slug}`,
    { label: `Service: ${c.name}`, path: `/services/${slug}` },
    { hero: { eyebrow: c.hero.eyebrow, title: c.hero.title, actions: c.hero.actions }, outcomes: sectionWords(c.outcomes), scope: sectionWords(c.scope), process: c.process, work: c.work, faq: c.faq, cta: c.cta },
  );
}
const withPage = (s: ServiceLine): ServiceLine => {
  if (!COMMITTED_SERVICE_LINES.some((x) => x.slug === s.slug)) return s;
  const w = servicePage(s.slug);
  return { ...s, hero: { ...s.hero, ...w.hero }, outcomes: { ...w.outcomes, cards: s.outcomes.cards }, scope: { ...w.scope, cards: s.scope.cards }, process: w.process, work: w.work, faq: w.faq, cta: w.cta };
};

/** Service lines with the words published in the admin when available. */
export const SERVICE_LINES: ServiceLine[] = mergeServices(COMMITTED_SERVICE_LINES, CMS.services).map(withPage);

export const serviceBySlug = (slug: string) => SERVICE_LINES.find((s) => s.slug === slug);

// ---------------------------------------------------------------------------
// /services

export const servicesPage = definePage("services", { label: "Services", path: "/services" }, {
  hero: {
    eyebrow: "Services",
    title: "Services that move businesses forward",
    lead: "From software and web to marketing, business setup, data and training, BiTechTeam brings the right expertise together.",
    actions: [
      { label: "Talk to us", href: "/contact" },
      { label: "See how it works", href: "#how-it-works", variant: "secondary" },
    ],
  } satisfies Hero,
  overview: {
    eyebrow: "Explore our services",
    heading: "Find the support that fits your next step.",
    lead: "Five connected service areas. Choose a category to explore its dedicated services and enquiry route.",
  } satisfies Section,
  engagement: {
    id: "how-it-works",
    eyebrow: "A clear way to work together",
    heading: "From first conversation to a defined scope.",
    lead: "Every request follows a consistent process, with clear ownership and next steps.",
    cards: engagementSteps,
  } satisfies CardSection,
  pathways: {
    eyebrow: "Business support pathways",
    heading: "Some requests need a coordinated partner process.",
    lead: "These are assisted pathways, not automated platform features. Sensitive documents are handled through a secure process arranged separately.",
    cards: [
      { tag: "Partner-coordinated", title: "Domain & Hosting", body: "Get help choosing a domain and arranging hosting through our service partners. Availability, pricing and provisioning are confirmed before proceeding." },
      { tag: "Partner-coordinated", title: "CAC Registration Assistance", body: "Request guidance for company registration, coordinated through our registration partner. Identity documents are not collected through the public enquiry form." },
    ],
  } satisfies CardSection,
  faq: {
    eyebrow: "Before you get started",
    heading: "A few useful things to know.",
    lead: "If your question is not covered here, send the team an enquiry.",
    cards: [
      { title: "Can I request more than one service?", body: "Yes. Tell us the areas you need help with and the team can review them together." },
      { title: "Are domain, hosting and CAC automated?", body: "No. They are partner-coordinated services with a separate fulfilment process, explained before you commit." },
      { title: "How do I get a quote?", body: "Submit an enquiry with your goals and requirements. Scope and pricing are confirmed after review." },
    ],
  } satisfies CardSection,
  cta: {
    eyebrow: "Ready to move forward?",
    heading: "Tell us what you are trying to achieve.",
    lead: "Start with one enquiry. The team will help identify the right service and next step.",
  } satisfies Section,
});

// ---------------------------------------------------------------------------
// /start-a-business

/** "Start My Business" and other start links go to the dedicated form on /start-a-business. */
export const START_ENQUIRY = "/start-a-business#enquire";

/** Stage values the /contact form still accepts from older links (?stage=…). */
export const STAGES = [
  { value: "exploring", title: "I’m exploring an idea" },
  { value: "ready", title: "I’m ready to set up" },
  { value: "ongoing", title: "I need ongoing support" },
] as const;

const PARTNER = "Partner-coordinated";

/** /start-a-business copy: the approved handoff wording (Dec 2026, section 3). */
export const startPage = definePage("start-a-business", { label: "Start a Business", path: "/start-a-business" }, {
  hero: {
    eyebrow: "Start a Business",
    title: "Start Your Business with BiTechTeam",
    intro: "Everything you need to get your business started, in one place.",
    lead: "You have the idea. We help you work out the next steps. BiTechTeam brings business planning, registration assistance, domain and hosting coordination, branding, website development and digital business tools together, so you can start with a clearer path and the right support.",
    actions: [
      { label: "Start My Business", href: "#enquire" },
      { label: "See how it works", href: "#how-it-works", variant: "secondary" },
    ] satisfies Action[],
  },
  foundation: {
    eyebrow: "What we can help with",
    heading: "Build your business foundation",
    cards: [
      { title: "Business idea and planning", body: "Get help clarifying your idea, target customers, business model and practical next steps. Any formal business-plan deliverable should be scoped and quoted." },
      { tag: PARTNER, title: "CAC registration assistance", body: "Get guidance on the information and documentation required. BiTechTeam coordinates the request through its registration partner; statutory approval and processing remain subject to CAC and partner processes." },
      { tag: PARTNER, title: "Domain name and hosting", body: "Get help choosing a domain and arranging hosting through BiTechTeam’s service partners. Availability, pricing and provisioning are confirmed before proceeding." },
      { title: "Brand identity and design", body: "Build a consistent identity with agreed branding and graphic-design deliverables." },
      { title: "Website and digital presence", body: "Establish your online presence with a website or web solution scoped to your needs." },
      { title: "Business tools and operations", body: "Explore BiManage, a BiTechTeam product, for the platform workflows that are confirmed as available.", href: "/products/bimanage" },
      { title: "Marketing and growth support", body: "Discuss content, social media and digital marketing support as your business prepares to reach customers." },
    ] satisfies Card[],
  },
  how: {
    id: "how-it-works",
    eyebrow: "Step by step",
    heading: "How it works",
    cards: [
      { title: "01 · Tell us", body: "Tell us about your business idea." },
      { title: "02 · Review", body: "We review your stage, needs and priorities." },
      { title: "03 · Recommend", body: "We recommend a practical setup plan and explain the scope, costs and partner-led steps." },
      { title: "04 · Approve", body: "You approve the work and any partner costs before we proceed." },
      { title: "05 · Coordinate", body: "We coordinate the agreed work and keep you informed about the next steps." },
    ] satisfies Card[],
    cta: { label: "Start My Business", href: "#enquire" },
  },
  trust: "Some services, including CAC registration and domain/hosting, are coordinated through third-party partners. BiTechTeam will explain the process, requirements, fees and expected next steps before you commit. Timelines and approvals may depend on the relevant provider or authority.",
  form: {
    eyebrow: "Start a Business enquiry",
    heading: "Tell us about your business",
    lead: "A few details help our team guide you. Fields marked * are required.",
    submit: "Send My Business Setup Enquiry",
    privacy: "Please do not upload or send identity documents here. If CAC registration goes ahead, the team arranges a separate, secure process for documents.",
    /** Field labels, hints and options (values and routing stay in code). */
    groups: { aboutYou: "About you", stage: "Business stage *", business: "Your business", help: "What help do you need? *", plans: "Your plans" },
    fields: {
      name: { label: "Full name *", placeholder: "Your name" },
      email: { label: "Email *", placeholder: "you@example.com" },
      phone: { label: "Phone / WhatsApp", placeholder: "+234…", hint: "Needed if you prefer a call or WhatsApp." },
      contactMethod: { label: "Preferred contact method *" },
      businessName: { label: "Business name (optional)", placeholder: "Leave empty if not chosen yet" },
      industry: { label: "Business type / industry *", placeholder: "For example: fashion retail, catering" },
      idea: { label: "Brief description of the idea *", placeholder: "What will the business do, and who is it for?" },
      services: { hint: "Choose all that apply." },
      budget: { label: "Preferred budget range (optional)", placeholder: "Any range you have in mind" },
      launchDate: { label: "Target launch date (optional)" },
      message: { label: "Additional details (optional)", placeholder: "Anything else we should know" },
    },
    consent: "I agree that BiTechTeam may contact me about this enquiry. *",
    privacyLink: { before: "Read our", label: "Privacy Policy" },
    options: {
      contactMethods: Object.fromEntries(CONTACT_METHODS.map((o) => [o.value, o.label])) as Record<string, string>,
      stages: Object.fromEntries(START_STAGES.map((o) => [o.value, o.label])) as Record<string, string>,
      services: Object.fromEntries(START_SERVICES.map((o) => [o.value, o.label])) as Record<string, string>,
    },
  },
  /** Shown after a successful submission (and on /start-a-business/thanks without JavaScript). */
  confirmation: {
    eyebrow: "Enquiry received",
    heading: "Thank you. We have received your enquiry.",
    body: "Our team will review your business setup enquiry and contact you using your preferred contact method to discuss the next steps.",
    note: "Nothing has been registered or purchased yet. Before any work begins, we explain the scope, costs and any partner-led steps for you to approve.",
  },
  /** /start-a-business/thanks (no JavaScript): the confirmation above plus these. */
  thanks: { addSomething: "Need to add something? Email", links: [{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: "Packages", href: "/packages" }] },
});

// ---------------------------------------------------------------------------
// /packages

export type Package = {
  slug: string;
  name: string;
  /** Matches a value in PACKAGE_FILTERS.category. */
  category: string;
  /** Service line slug, when the package belongs to one. */
  serviceLine?: string;
  /** Duration bucket, once confirmed. */
  duration?: string;
  icon: "calendar" | "pencil" | "home" | "store";
  /** What the package covers; scope, timeline and price are confirmed per request. */
  details: string;
  /** Partner-coordinated parts of the package, when there are any. */
  partner?: string;
};

/** Every package: no published prices or delivery ranges yet (none approved). */
const PACKAGE_TERMS_COMMITTED = {
  price: "Price: request a quote",
  delivery: `Scope, timeline and price in naira are confirmed with you before work begins. Delivery range, revision limits and what you need to provide are set out in your quote.`,
};

/** Said once under the package list (not on every card, so the sentence isn't repeated). */
export const CONFIRM = "Scope, timeline and price in naira are confirmed with you before work begins.";

const PACKAGES_COMMITTED: Package[] = [
  { slug: "fast-service", name: "Fast service", category: "fast-service", icon: "calendar", details: `Quick, well-defined tasks such as a website update, a design or a document, turned around fast.` },
  { slug: "brand-and-content", name: "Brand and content", category: "brand-and-content", serviceLine: "digital-marketing-and-content", icon: "pencil", details: `Brand identity basics, graphic design and content for your launch, social media or campaign.` },
  { slug: "web-and-software", name: "Web and software", category: "web-and-software", serviceLine: "software-and-web", icon: "home", details: `A website or web application built to an agreed scope, from planning and design to launch.` },
  {
    slug: "business-set-up",
    name: "Business Setup",
    category: "business-set-up",
    serviceLine: "business-setup-and-development",
    icon: "store",
    details:
      "A guided starting point for new founders. Discuss your business idea, identify the setup steps you need and receive a coordinated plan covering relevant services such as business planning, CAC registration assistance, domain and hosting, branding and website development. Final scope, partner fees and delivery steps are confirmed with you before work begins.",
    partner: "CAC registration assistance and domain/hosting are partner-coordinated.",
  },
];

export const PACKAGE_REQUEST = (slug: string) => `/contact?type=quote&package=${slug}`;

const packagesCommitted = {
  hero: {
    eyebrow: "Packages",
    title: "Packages built around your next step",
    lead: "Explore service packages in one catalogue. Filter by duration or category and request the package that fits your needs.",
    actions: [
      { label: "Talk to us", href: "/contact" },
      { label: "See how it works", href: "#how-it-works", variant: "secondary" },
    ],
  } satisfies Hero,
  find: {
    heading: "Find a package",
    lead: "Filter by duration, category or service line. Package details are confirmed with you before any work begins.",
  },
  how: {
    id: "how-it-works",
    heading: "How it works",
    lead: "A simple request flow with no online checkout.",
    cards: [
      { title: "Choose", body: "Select a package and review its deliverables.", icon: "filter" },
      { title: "Request", body: "Send the package request through the enquiry form.", icon: "message" },
      { title: "Confirm", body: "BiTechTeam confirms scope, availability and pricing.", icon: "shield" },
    ],
  },
  /** Each package's words, by package (the package itself, its filters and quote link stay in code). */
  packages: Object.fromEntries(PACKAGES_COMMITTED.map((p) => [p.slug, { name: p.name, details: p.details, ...(p.partner ? { partner: p.partner } : {}) }])) as Record<string, { name: string; details: string; partner?: string }>,
  terms: PACKAGE_TERMS_COMMITTED,
  filters: {
    groupLabel: "Filter packages",
    duration: { label: "Duration", all: "Any duration" },
    category: { label: "Category", all: "All categories" },
    service: { label: "Service line", all: "All service lines" },
    none: "To be confirmed",
  },
  requestQuote: "Request a quote",
  empty: { before: "No package matches these filters. Clear a filter or", link: "talk to us", after: "about what you need." },
};

/** /packages (admin "Pages" → Packages). */
export const packagesPage = definePage("packages", { label: "Packages", path: "/packages" }, packagesCommitted);

export const PACKAGES: Package[] = PACKAGES_COMMITTED.map((p) => {
  const w = packagesPage.packages[p.slug];
  if (!w) return p;
  const { partner: _partner, ...rest } = p;
  return { ...rest, name: w.name, details: w.details, ...(w.partner ? { partner: w.partner } : {}) };
});
export const PACKAGE_TERMS = packagesPage.terms;

export const PACKAGE_FILTERS = {
  /** Duration buckets are not confirmed yet; the filter lists them once packages have durations. */
  duration: [] as { value: string; label: string }[],
  category: PACKAGES.map((p) => ({ value: p.category, label: p.name })),
  serviceLine: SERVICE_LINES.map((s) => ({ value: s.slug, label: s.name })),
};

