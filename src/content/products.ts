import type { Card, Section, Text } from "./types";

export const intro = {
  eyebrow: "Products",
  heading: { phone: "Business software and digital products designed around practical needs.", desktop: "Software we build and run for businesses." } as Text,
  body: { phone: "Explore BiManage, a BiTechTeam product for connected business operations.", desktop: "Our products turn practical business needs into simple, connected digital tools." } as Text,
};

export const featured = {
  tag: "Featured product · BiManage" as Text,
  name: "BiManage",
  body: {
    phone: "Explore business tools for inventory, sales, orders, invoices, customers, online store, subscriptions, projects, analytics and support.",
    desktop: "One dashboard for sales, inventory, invoices, online store, customers, wallet and payouts, projects and wholesale buying.",
  } as Text,
  readMore: { label: "Read more", href: "/products/bimanage" },
  visitLabel: "Visit BiManage",
  illustration: {
    src: "/images/bimanage-dashboard-products.png",
    width: 360,
    height: 402,
    alt: "Illustration of the BiManage business dashboard with sample data.",
    caption: "Illustration · sample data",
  },
  side: {
    tag: "Featured product",
    heading: "BiManage is the featured product",
    body: "Explore the platform's confirmed workflows or talk to BiTechTeam about product information.",
  },
  preview: {
    tag: "Illustration",
    body: "The product preview uses sample workspace data, not a live account.",
  },
};

export const modules: Section & { cards: Card[] } = {
  eyebrow: "Inside BiManage",
  heading: { phone: "Connected business workflows.", desktop: "Connected tools for day to day business." },
  lead: { phone: "Explore the main platform areas.", desktop: "Explore the platform areas, with details kept to the confirmed product scope." },
  cards: [
    { title: "Business dashboard", body: { phone: "A central view of business activity.", desktop: "A central view of business activity and key information." } },
    { title: "Inventory & products", body: "Manage product and inventory information." },
    { title: "Sales, orders & customers", body: { phone: "Support sales, order and customer workflows.", desktop: "Support sales, orders and customer records." } },
    { title: "Invoices & reporting", body: "Create invoices and review business reports." },
    { title: "Online store & BiSupplyNet", body: "Online selling and wholesale marketplace workflows." },
    { title: "Wallets & transactions", body: "Wallet activity and transaction workflows." },
    { title: "Team, projects & analytics", body: "Team coordination, projects and business insights." },
    { title: "Subscriptions & support", body: "Subscription management and customer support." },
  ],
};

export const next: Section & { cards: Card[] } = {
  eyebrow: "Explore the product",
  heading: { phone: "Take a closer look at BiManage.", desktop: "See the platform in context." },
  lead: {
    phone: "BiManage is a BiTechTeam product. Choose the next step that suits your needs.",
    desktop: "BiManage is a BiTechTeam product. Explore its dedicated page for a closer look at the confirmed workflows, or contact the team with a product question.",
  },
  cards: [
    { title: "Explore BiManage", body: { phone: "View the dedicated product page and confirmed workflows.", desktop: "View product details, key workflows and available information." }, href: "/products/bimanage" },
    { title: "Talk to us", body: { phone: "Contact the team with product questions.", desktop: "Discuss fit, onboarding questions or product information with the team." }, href: "/contact" },
  ],
};
