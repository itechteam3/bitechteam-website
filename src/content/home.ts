import type { Card, Illustration, Needed, Section, Text } from "./types";

export const hero = {
  eyebrow: "Business thinking. Digital craft.",
  headline: { phone: "Technology and business support to help you move forward.", desktop: "Technology and\nbusiness support\nto help you move forward." } as Text,
  body: "BiTechTeam helps businesses start, operate and grow through technology solutions, digital services and practical business support.",
  secondary: { label: "Explore BiManage", href: "/products/bimanage" },
  serviceNote: "Technology solutions / Digital services / Business support",
  scrollCue: "Discover what’s possible",
  art: {
    desktop: { src: "/images/hero-art-desktop.webp", width: 804, height: 720 },
    phone: { src: "/images/hero-art-phone.webp", width: 374, height: 520 },
    alt: "Illustration of the BiManage app on a phone, with a sample sales total card. Sample data only.",
    caption: "Illustration · sample data",
  },
};

export const services: Section & { cards: Card[] } = {
  eyebrow: "What we do",
  heading: { phone: "Support for every stage of business.", desktop: "Technology and business support, connected." },
  lead: "Software & Web · Digital Marketing & Content · Business Setup & Development · Data & AI Automation · Training & Consultancy",
  cards: [
    { title: { phone: "Software & Web", desktop: "Software & Web" }, body: "Websites, mobile apps and custom software." },
    { title: { phone: "Digital Marketing & Content", desktop: "Digital Marketing" }, body: { phone: "Brand identity and creative content.", desktop: "Brand, campaigns and creative content." } },
    { title: { phone: "Business Setup & Development", desktop: "Business Setup" }, body: "Planning and partner coordinated support." },
    { title: { phone: "Data & AI Automation", desktop: "Data & AI" }, body: "Data tools and workflow automation." },
    { title: { phone: "Training & Consultancy", desktop: "Training" }, body: { phone: "Practical training and guidance.", desktop: "Practical training and consultancy." } },
  ],
};

export const spotlight = {
  eyebrow: { phone: "A BiTechTeam product", desktop: "A product by BiTechTeam" } as Text,
  heading: "Meet BiManage.",
  body: {
    phone: "A business management platform connecting key workflows. Explore verified product information or talk to BiTechTeam.",
    desktop: "A business management platform designed to connect key business workflows. Explore the dedicated product page or talk to BiTechTeam about the confirmed platform capabilities.",
  } as Text,
  primary: { label: "Explore BiManage", href: "/products/bimanage" },
  illustration: {
    desktop: { src: "/images/bimanage-dashboard-home.png", width: 390, height: 435 },
    phone: { src: "/images/bimanage-dashboard-home-phone.png", width: 342, height: 382 },
    alt: "Illustration of the BiManage business dashboard with sample orders, sales trend and priorities. Sample data only.",
    caption: "Illustration · product preview with sample data",
  },
};

export const delivery: Section & { cards: Card[] } = {
  eyebrow: "How support works",
  heading: "Clear ownership and handover.",
  lead: {
    phone: "Our team delivers agreed digital work. Domain, hosting and CAC are partner coordinated pathways.",
    desktop: "Our team delivers agreed digital work. Domain, hosting and CAC requests are coordinated through partners. All requests start through one central enquiry route.",
  },
  cards: [
    { title: "Our team delivers", body: "Agreed digital work with clear ownership." },
    { title: "Partner support", body: "Domain, hosting and CAC are coordinated through partners." },
    { title: "One enquiry route", body: { phone: "The team confirms the next step.", desktop: "The team reviews requests and confirms next steps." } },
  ],
};

export const work: Section & { items: Needed[] } = {
  eyebrow: "Selected work",
  heading: { phone: "Approved work, clearly presented.", desktop: "Good work should speak for itself." },
  lead: {
    phone: "Projects, templates and case studies will appear once evidence and client permission are confirmed.",
    desktop: "Approved projects, website templates and case studies will appear here once client permission and evidence are confirmed.",
  },
  items: [
    { placeholder: "Case study 01: approved project name, short summary and verified outcome (with client permission)" },
    { placeholder: "Case study 02: approved project name, short summary and verified outcome (with client permission)" },
    { placeholder: "Website templates: approved template previews and live links" },
  ],
};

export const team = {
  eyebrow: "The people behind the work",
  heading: { phone: "Meet the BiTechTeam.", desktop: "Meet the people behind BiTechTeam." } as Text,
  body: {
    phone: "Learn about our team and how we work. Approved profiles will be added here.",
    desktop: "Learn about the team, our approach and how we work together. Team profiles are published when approved.",
  } as Text,
  link: { label: "Meet the team", href: "/about" },
};

export const process: Section & { cards: Card[] } = {
  eyebrow: { phone: "How it works", desktop: "A clear process" },
  heading: { phone: "A simple five step journey.", desktop: "From first conversation to delivery." },
  lead: {
    phone: "Discover → Scope → Plan → Deliver → Handover",
    desktop: "01 Discover the need → 02 Agree the scope → 03 Define the approach → 04 Do the work → 05 Handover and next steps",
  },
  cards: [
    { title: "01 · Discover", body: "Understand the need." },
    { title: "02 · Scope", body: "Agree requirements." },
    { title: "03 · Plan", body: "Set the approach." },
    { title: "04 · Deliver", body: { phone: "Build and refine.", desktop: "Build, review and refine." } },
    { title: "05 · Handover", body: "Confirm next steps." },
  ],
};

export const finalCta = {
  eyebrow: "Start a conversation",
  heading: { phone: "Have a project in mind?", desktop: "Have a project or business need?" } as Text,
  body: {
    phone: "Tell us what you need. We’ll help you find the right starting point.",
    desktop: "Tell us what you are working towards. We will help you find the right starting point.",
  } as Text,
};

export type { Illustration };
