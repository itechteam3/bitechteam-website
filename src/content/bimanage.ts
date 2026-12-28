import type { Card, Needed, Section, Text } from "./types";

export const intro = {
  breadcrumb: [
    { label: "Products", href: "/products" },
    { label: "BiManage", href: "/products/bimanage" },
  ],
  heading: "A clearer way to manage important parts of your business.",
  body: "BiManage is a product of BiTechTeam. Explore its verified tools for business operations, then visit the live platform or talk to BiTechTeam.",
  visitLabel: "Visit BiManage",
};

export const showcase = {
  eyebrow: "Business overview",
  heading: "A connected business workspace.",
  body: "Dashboard, inventory and reports in one place. The screens show demo data, not a customer account.",
};

export const audience: Section & { items: Card[] } = {
  eyebrow: "Audience",
  heading: "Who BiManage is for",
  items: [
    { title: "Shops and retailers", body: "Keep stock, sales and customers in one place, and build an online store (publishing is on paid plans)." },
    { title: "Wholesalers and distributors", body: "Run a wholesale channel for approved trade buyers alongside retail, with invoices on paid plans." },
    { title: "Growing teams", body: "Give staff their own access and keep records, support and projects (on paid plans) organised." },
  ],
};

export const features: Section & { cards: Card[] } = {
  eyebrow: "Feature overview",
  heading: "Explore the product",
  lead: "The main areas of the BiManage platform. Some features depend on the plan you choose.",
  cards: [
    { tag: "Feature area 01", title: "Business dashboard", body: "Review key business activity and verified dashboard metrics." },
    { tag: "Feature area 02", title: "Inventory & products", body: "Manage product records, stock visibility and inventory activity." },
    { tag: "Feature area 03", title: "Sales, orders & customers", body: "Support sales records, order workflows and customer information." },
    { tag: "Feature area 04", title: "Invoices & reporting", body: "Create invoices and review available business reports." },
    { tag: "Feature area 05", title: "Commerce & marketplace", body: "Review online store and BiSupplyNet workflows." },
    { tag: "Feature area 06", title: "Team, projects & insights", body: "Coordinate your team, projects (paid plans), reports and support." },
  ],
};

export const faq = {
  eyebrow: "Before you get started",
  heading: "A few things to know",
  lead: "Answers from the BiManage help centre.",
  faqLabel: "BiManage FAQ",
  helpLabel: "Help centre",
  fallback: "Visit the BiManage help centre",
};

export const decision = {
  eyebrow: "Ready to explore BiManage?",
  heading: "See whether BiManage fits your workflow.",
  body: "Visit the product for a closer look, or talk to BiTechTeam about your business needs.",
};

export const related: Section & { cards: Card[]; more: Card } = {
  eyebrow: "Related BiTechTeam services",
  heading: "Need help beyond the product?",
  lead: "BiManage is a BiTechTeam product. The services below are separate, partner-coordinated service pathways, not automated BiManage features.",
  cards: [
    { tag: "Partner-coordinated", title: "Domain & Hosting", body: "Request domain or hosting support; fulfilment is coordinated with an approved partner.", href: "/start-a-business" },
    { tag: "Partner-coordinated", title: "CAC Registration Assistance", body: "Request company registration assistance; identity documents use a separate secure partner process.", href: "/start-a-business" },
  ],
  more: {
    tag: "BiTechTeam services",
    title: "Explore other services",
    body: "Explore Software & Web, Digital Marketing & Content, Data & AI Automation and Training & Consultancy.",
    href: "/services",
  },
};
