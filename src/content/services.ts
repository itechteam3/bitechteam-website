// Services, service detail, Start a business and Packages copy (Figma "Sitemap /
// Services", "Service detail", "Start a business", "Packages"). Only Software &
// Web has a detail frame in Figma; the other four detail pages use the same
// template, with copy taken from the Services page; outcomes and scope lines are final copy for the
// rest.
import type { Card, Needed, Section, Text } from "./types";
import { CMS, mergeServices } from "./cms";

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
  body: { phone: "The team reviews your request and confirms next steps.", desktop: "The team reviews your request and confirms the next step." },
};

const costQuestion: Card = {
  title: { phone: "How much does it cost?", desktop: "How much does it cost?" },
  body: { phone: "Pricing depends on project scope and requirements.", desktop: "Pricing depends on requirements and scope. A quote follows review." },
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
      lead: { phone: "Final deliverables are agreed after discovery.", desktop: "Final deliverables are agreed after discovery and documented before work begins." },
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
      lead: { phone: "Share your goals and the team will follow up.", desktop: "Share your goals and requirements. The team will review the request and follow up." },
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
        lead: { phone: "Final deliverables are agreed after discovery.", desktop: "Final deliverables are agreed after discovery and documented before work begins." },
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
        lead: { phone: "Share your goals and the team will follow up.", desktop: "Share your goals and requirements. The team will review the request and follow up." },
      },
    }),
  ),
];

/** Service lines with the words published in the admin when available. */
export const SERVICE_LINES: ServiceLine[] = mergeServices(COMMITTED_SERVICE_LINES, CMS.services);

export const serviceBySlug = (slug: string) => SERVICE_LINES.find((s) => s.slug === slug);

// ---------------------------------------------------------------------------
// /services

export const servicesPage = {
  hero: {
    eyebrow: "Services",
    title: "Services that move businesses forward",
    lead: "From software and web to marketing, business set up, data and training, BiTechTeam brings the right expertise together.",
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
      { title: "Domain & Hosting", body: "Get help choosing and setting up a domain or hosting through a coordinated partner pathway." },
      { title: "CAC Registration Assistance", body: "Request guidance for company registration. Identity documents are not collected through the public enquiry form." },
    ],
  } satisfies CardSection,
  faq: {
    eyebrow: "Before you get started",
    heading: "A few useful things to know.",
    lead: "If your question is not covered here, send the team an enquiry.",
    cards: [
      { title: "Can I request more than one service?", body: "Yes. Tell us the areas you need help with and the team can review them together." },
      { title: "Are domain, hosting and CAC automated?", body: "No. These are partner coordinated support pathways with a separate fulfilment process." },
      { title: "How do I get a quote?", body: "Submit an enquiry with your goals and requirements. Scope and pricing are confirmed after review." },
    ],
  } satisfies CardSection,
  cta: {
    eyebrow: "Ready to move forward?",
    heading: "Tell us what you are trying to achieve.",
    lead: "Start with one enquiry. The team will help identify the right service and next step.",
  } satisfies Section,
};

// ---------------------------------------------------------------------------
// /start-a-business

export const START_ENQUIRY = "/contact?type=start-a-business";

export const STAGES = [
  { value: "exploring", title: "I’m exploring an idea", body: "Help me understand what is needed before I start." },
  { value: "ready", title: "I’m ready to set up", body: { phone: "Guide me to the relevant approved setup services.", desktop: "Guide me to the relevant approved business setup services." } as Text },
  { value: "ongoing", title: "I need ongoing support", body: "Help me identify the right service or package." },
] as const;

export const startPage = {
  hero: {
    eyebrow: "Business set up",
    title: "Start your business with a clearer next step.",
    lead: {
      phone: "A single starting point for business set up, company registration support and a practical startup roadmap.",
      desktop:
        "A guided starting point for business planning, company registration assistance and the practical steps involved in getting a business ready. Registration is coordinated with external partners.",
    },
    actions: [
      { label: "Talk to us", href: START_ENQUIRY },
      { label: "Explore the startup roadmap", href: "#steps", variant: "secondary" },
    ],
  } satisfies Hero,
  stage: {
    eyebrow: "Choose your path",
    heading: "What stage are you at?",
    lead: { phone: "Choose the closest match.", desktop: "Choose the closest match. If you are unsure, explain your goals in the enquiry." },
  } satisfies Section,
  steps: {
    id: "steps",
    eyebrow: "Guided enquiry",
    heading: { phone: "Four simple enquiry steps.", desktop: "One central enquiry. Four simple steps." },
    lead: { phone: "Business basics, service, contact details, review and submit.", desktop: "Share your business basics, service need and contact details, then review and submit." },
    cards: [
      { title: "01 · Business basics", body: "Name, location and current business stage." },
      { title: "02 · What do you need?", body: "Choose from the approved service categories." },
      { title: "03 · Your details", body: "Name, email and optional phone or project note." },
      { title: "04 · Review and submit", body: "Privacy consent, validation and confirmation." },
    ],
  } satisfies CardSection,
  next: {
    eyebrow: { phone: "A clear next step", desktop: "What happens next" },
    heading: "Your request is reviewed by the team.",
    lead: {
      phone: "Enquiry received → team review → requirements confirmed → next steps shared.",
      desktop: "Enquiry received and routed. The team reviews your needs, confirms requirements and shares the next steps, including partner led quotes where relevant.",
    },
    cards: [
      { title: "01 · Review", body: { phone: "Your request is checked and assigned.", desktop: "Your request is checked and assigned for follow up." } },
      { title: "02 · Clarify", body: { phone: "The team confirms details and requirements.", desktop: "The team confirms details and any required information." } },
      { title: "03 · Coordinate", body: { phone: "Partner handover is explained if needed.", desktop: "If a partner is needed, the handover process is explained." } },
    ],
  } satisfies CardSection,
  trust: {
    eyebrow: "Before you submit",
    heading: "Your information is handled with care.",
    lead: {
      phone: "Do not upload CAC identity documents or sensitive personal documents through this public form.",
      desktop: "Only share information relevant to your enquiry. Do not upload CAC identity documents or sensitive personal documents through the public form.",
    },
    cards: [
      { title: "Do I need to know exactly what I need?", body: "No. Choose the closest path and explain your goals." },
      {
        title: { phone: "Can I request CAC help?", desktop: "Can I request CAC registration help?" },
        body: { phone: "Yes. A secure partner led document process is arranged if needed.", desktop: "Yes. The team arranges a separate secure document process if needed." },
      },
      {
        title: { phone: "Does an enquiry confirm a service?", desktop: "Will submitting an enquiry confirm a service?" },
        body: { phone: "No. Scope and next steps are confirmed after review.", desktop: "No. Scope, availability and next steps are confirmed after review." },
      },
    ],
  } satisfies CardSection,
  confirm: {
    eyebrow: { phone: "One central enquiry", desktop: "After you send your enquiry" },
    heading: { phone: "Start one central enquiry.", desktop: "Start one central enquiry and the team will review your request." },
    lead: { phone: "The team will review the details and confirm the next step.", desktop: "Use the central enquiry form to submit your request. The team will review the details and confirm the next step." },
    box: {
      eyebrow: "Start your enquiry",
      heading: "Ready to take the next step?",
      body: {
        phone: "Choose a path above, then send one enquiry.",
        desktop: "Choose the closest path above, then send one enquiry. CAC identity documents are handled separately through a secure process.",
      } as Text,
    },
  },
};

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
};

const CONFIRM = "Scope, timeline and price in naira are confirmed with you before work begins.";

export const PACKAGES: Package[] = [
  { slug: "fast-service", name: "Fast service", category: "fast-service", icon: "calendar", details: `Quick, well-defined tasks such as a website update, a design or a document, turned around fast. ${CONFIRM}` },
  { slug: "brand-and-content", name: "Brand and content", category: "brand-and-content", serviceLine: "digital-marketing-and-content", icon: "pencil", details: `Brand identity basics, graphic design and content for your launch, social media or campaign. ${CONFIRM}` },
  { slug: "web-and-software", name: "Web and software", category: "web-and-software", serviceLine: "software-and-web", icon: "home", details: `A website or web application built to an agreed scope, from planning and design to launch. ${CONFIRM}` },
  { slug: "business-set-up", name: "Business set up", category: "business-set-up", serviceLine: "business-setup-and-development", icon: "store", details: `Planning and setup support for a new business, with CAC registration, domain and hosting coordinated through partners. ${CONFIRM}` },
];

export const PACKAGE_REQUEST = (slug: string) => `/contact?type=quote&package=${slug}`;

export const PACKAGE_FILTERS = {
  /** Duration buckets are not confirmed yet; the filter lists them once packages have durations. */
  duration: [] as { value: string; label: string }[],
  category: PACKAGES.map((p) => ({ value: p.category, label: p.name })),
  serviceLine: SERVICE_LINES.map((s) => ({ value: s.slug, label: s.name })),
};

export const packagesPage = {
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
};
