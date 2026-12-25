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
  body: "Dashboard, inventory and reports in one place. Screens use the BiManage demo workspace.",
};

export const audience: Section & { items: Card[] } = {
  eyebrow: "Audience",
  heading: "Who BiManage is for",
  items: [
    { title: "Shops and retailers", body: "Keep stock, sales and customers in one place, and sell online through your BiManage store." },
    { title: "Wholesalers and distributors", body: "Handle bulk orders, invoices and payments across your selling channels." },
    { title: "Growing teams", body: "Give staff their own access and keep projects, support and records organised." },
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
