import type { Card, Section } from "./types";
import { definePage } from "./pages";

const intro = {
  eyebrow: "Products",
  heading: "Software we build and run for businesses.",
  body: "Our products turn practical business needs into simple, connected digital tools. BiManage is a business management platform developed by BiTechTeam.",
};

// The featured block and "Inside BiManage" cards are part of the BiManage
// product (src/content/product-pages.ts, admin "Products").
// Every BiManage statement here was checked against the BiManage code (Dec
// 2026): see the claims table in the content-update PR. Plan-dependent
// features say so; nothing that is "coming soon" in BiManage is listed.
export const featured = {
  tag: "Featured product · BiManage",
  name: "BiManage",
  body: "One dashboard for inventory, sales, orders, customers and reports, with invoices, an online store and team access. Some features depend on the plan.",
  readMore: { label: "Read more", href: "/products/bimanage" },
  visitLabel: "Visit BiManage",
  side: {
    tag: "Featured product",
    heading: "BiManage is the featured product",
    body: "Explore the platform's confirmed workflows or talk to BiTechTeam about product information.",
  },
  preview: {
    tag: "Product preview",
    body: "Screens from the BiManage demo workspace, not a live customer account.",
  },
};

export const modules: Section & { cards: Card[] } = {
  eyebrow: "Inside BiManage",
  heading: "Connected tools for day to day business.",
  lead: "The main platform areas, kept to the confirmed product scope. Some features depend on the plan you choose.",
  cards: [
    { title: "Business dashboard", body: "A central view of business activity and key information." },
    { title: "Inventory & products", body: "Product records, stock levels and low-stock alerts." },
    { title: "Sales, orders & customers", body: "Record sales and keep orders and customer records together." },
    { title: "Invoices & reporting", body: "Create invoices (on paid plans) and review sales and inventory reports." },
    { title: "Online store & BiSupplyNet", body: "Build an online store and buy from suppliers on BiSupplyNet. Publishing and BiSupplyNet depend on the plan." },
    { title: "Wallet & transactions", body: "See wallet activity and transactions from online sales." },
    { title: "Team & projects", body: "Invite staff with their own access, and plan projects on paid plans." },
    { title: "Plans & support", body: "A free plan with daily credits, paid plans, a help centre and support tickets." },
  ],
};

const next: Section & { cards: Card[] } = {
  eyebrow: "Explore the product",
  heading: "See the platform in context.",
  lead: "BiManage is a BiTechTeam product. Explore its dedicated page for a closer look at the confirmed workflows, or contact the team with a product question.",
  cards: [
    { title: "Explore BiManage", body: "View product details, key workflows and available information.", href: "/products/bimanage" },
    { title: "Talk to us", body: "Discuss fit, onboarding questions or product information with the team.", href: "/contact" },
  ],
};

/** /products intro and next-step block (admin "Pages" → Products). Products themselves: admin "Products". */
export const productsPage = definePage("products", { label: "Products", path: "/products" }, { intro, next });
