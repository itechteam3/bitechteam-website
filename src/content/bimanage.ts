import type { Card, Needed, Section, Text } from "./types";

export const intro = {
  breadcrumb: [
    { label: "Products", href: "/products" },
    { label: "BiManage", href: "/products/bimanage" },
  ],
  heading: { phone: "BiManage, a BiTechTeam product. A connected workspace for business operations.", desktop: "A clearer way to manage important parts of your business." } as Text,
  body: {
    phone: "Explore the areas of BiManage, including inventory, customers, sales, orders, invoices, online store, BiSupplyNet, wallets, subscriptions, projects, analytics, social and support. Confirm current features and availability on the live platform.",
    desktop: "BiManage is a product of BiTechTeam. Explore its verified tools for business operations, then visit the live platform or talk to BiTechTeam.",
  } as Text,
  visitLabel: "Visit BiManage",
};

export const showcase = {
  eyebrow: "Business overview",
  heading: "A connected business workspace.",
  body: "Illustrative interface preview only. Sample content is not live account data.",
  desktopImage: { src: "/images/bimanage-dashboard-sidebar.png", width: 110, height: 258 },
  phoneImage: { src: "/images/bimanage-dashboard-strip-phone.png", width: 342, height: 104 },
  alt: "Illustration of the BiManage dashboard navigation. Sample data only.",
  caption: "Illustration · interface preview with sample data",
};

export const proof: Section & Needed = {
  eyebrow: "Product proof",
  heading: "Evidence led product details",
  placeholder: "BiManage product proof: approved evidence of current capabilities (screenshots, figures or customer quotes the product owner has approved)",
};

export const audience: Section & { items: Needed[] } = {
  eyebrow: "Audience",
  heading: "Who BiManage is for",
  items: [
    { placeholder: "Audience group 1: approved user profile, their key need and the BiManage workflow that supports it" },
    { placeholder: "Audience group 2: approved role, need and task from the product brief" },
    { placeholder: "Audience group 3: approved audience and the job they need done" },
  ],
};

export const features: Section & { cards: Card[] } = {
  eyebrow: "Feature overview",
  heading: "Explore the product",
  lead: "The main areas of the BiManage platform.",
  cards: [
    { tag: { phone: "01 · Overview", desktop: "Feature area 01" }, title: "Business dashboard", body: { phone: "Key business activity and verified dashboard metrics.", desktop: "Review key business activity and verified dashboard metrics." } },
    { tag: { phone: "02 · Operations", desktop: "Feature area 02" }, title: "Inventory & products", body: { phone: "Product records, stock visibility and inventory activity.", desktop: "Manage product records, stock visibility and inventory activity." } },
    { tag: { phone: "03 · Sales", desktop: "Feature area 03" }, title: "Sales, orders & customers", body: { phone: "Sales records, order workflows and customer information.", desktop: "Support sales records, order workflows and customer information." } },
    { tag: { phone: "04 · Finance", desktop: "Feature area 04" }, title: "Invoices & reporting", body: { phone: "Invoice creation, payment tracking and available reports.", desktop: "Create invoices and review available business reports." } },
    { tag: { phone: "05 · Commerce", desktop: "Feature area 05" }, title: "Commerce & marketplace", body: { phone: "Online store and BiSupplyNet workflows.", desktop: "Review online store and BiSupplyNet workflows." } },
    { tag: { phone: "06 · Workspace", desktop: "Feature area 06" }, title: "Team, projects & insights", body: { phone: "Team, project, analytics and support workflows.", desktop: "Coordinate team, projects, analytics, subscriptions and support." } },
  ],
};

export const faq = {
  eyebrow: "Before you get started",
  heading: "A few things to know",
  items: [
    {
      q: "Are all features available to every account?",
      a: { phone: "Feature access can depend on the current account. Confirm availability on the live platform.", desktop: "Feature access can depend on the current platform setup and account. Confirm availability in the live BiManage experience." } as Text,
    },
    {
      q: "Where can I see plans and pricing?",
      a: { phone: "Plans and pricing: check the live BiManage platform or talk to the team for current details.", desktop: "Check the live BiManage platform or talk to the team for current details." } as Text,
    },
    {
      q: "How do I get help?",
      a: { phone: "For product help, visit BiManage or talk to us.", desktop: "Visit BiManage for the product experience, or talk to us about product questions and related service enquiries." } as Text,
    },
  ],
};

export const decision = {
  eyebrow: "Ready to explore BiManage?",
  heading: "See whether BiManage fits your workflow.",
  body: "Visit the product for a closer look, or talk to BiTechTeam about your business needs.",
};

export const related: Section & { cards: Card[]; more: Card } = {
  eyebrow: "Related BiTechTeam services",
  heading: "Need help beyond the product?",
  lead: {
    phone: "Separate partner routes, not BiManage features.",
    desktop: "BiManage is a BiTechTeam product. The services below are separate, manually coordinated service pathways, not automated BiManage features.",
  },
  cards: [
    { tag: "Business Setup & Development", title: "Domain & Hosting", body: { phone: "Partner coordinated domain and hosting support.", desktop: "Request domain or hosting support; fulfilment is coordinated with an approved partner." }, href: "/services/business-setup-and-development" },
    { tag: "Business Setup & Development", title: "CAC Registration", body: { phone: "Secure partner led handling for identity documents.", desktop: "Request company registration assistance; identity documents use a separate secure partner process." }, href: "/services/business-setup-and-development" },
  ],
  more: {
    tag: "BiTechTeam services",
    title: "Explore other services",
    body: { phone: "More services: Software & Web, Digital Marketing, Data & AI and Training.", desktop: "Explore Software & Web, Digital Marketing & Content, Data & AI Automation and Training & Consultancy." },
    href: "/services",
  },
};
