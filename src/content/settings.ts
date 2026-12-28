// Site settings (admin "Site settings", Admin only): company details, phone,
// email, location, socials, CAC line, navigation, footer and slogan. The
// committed values below are the fallback until the admin publishes settings.
import { CMS, type CmsSettings } from "./cms";

export const COMMITTED_SETTINGS: CmsSettings = {
  legalName: "BiTechTeam Limited",
  slogan: "Driven by Innovation. Built for Growth.",
  email: "bitechteamlimited@gmail.com",
  phone: { display: "+234 916 447 1594", tel: "tel:+2349164471594", whatsapp: "https://wa.me/2349164471594" },
  location: "Lagos State, Nigeria",
  cacLine: "BiTechTeam Limited · Registered with the Corporate Affairs Commission (CAC), RC 9131260",
  enquiryLabel: "Talk to us",
  socials: [
    { label: "LinkedIn", handle: "BiTechTeam Limited", href: "https://www.linkedin.com/company/bitechteam-limited/", icon: "linkedin" },
    { label: "X", handle: "@bitechteam_", href: "https://x.com/bitechteam_", icon: "x" },
    { label: "Instagram", handle: "@bitechteam", href: "https://www.instagram.com/bitechteam", icon: "instagram" },
    { label: "Facebook", handle: "bitechteam", href: "https://www.facebook.com/bitechteam", icon: "facebook" },
    { label: "TikTok", handle: "@bitechteam", href: "https://www.tiktok.com/@bitechteam", icon: "tiktok" },
  ],
  // Order from the handoff: Start a Business | Services | Products | Packages | About | Contact.
  // Work and Reviews show only while those pages are built.
  nav: [
    { label: "Start a Business", href: "/start-a-business" },
    { label: "Services", href: "/services" },
    { label: "Products", href: "/products" },
    { label: "Packages", href: "/packages" },
    { label: "Work", href: "/work" },
    { label: "About", href: "/about" },
    { label: "Reviews", href: "/reviews" },
    { label: "Contact", href: "/contact" },
  ],
  footer: {
    columns: [
      {
        heading: "Explore",
        links: [
          { label: "Start a Business", href: "/start-a-business" },
          { label: "Products", href: "/products" },
          { label: "Services", href: "/services" },
          { label: "Packages", href: "/packages" },
          { label: "Work", href: "/work" },
          { label: "About", href: "/about" },
          { label: "Reviews", href: "/reviews" },
          { label: "Blog", href: "/blog" },
          { label: "Careers", href: "/careers" },
        ],
      },
      {
        heading: "What we do",
        links: [
          { label: "Software & Web", href: "/services/software-and-web" },
          { label: "Digital Marketing & Content", href: "/services/digital-marketing-and-content" },
          { label: "Business Setup & Development", href: "/services/business-setup-and-development" },
          { label: "Data & AI Automation", href: "/services/data-and-ai-automation" },
          { label: "Training & Consultancy", href: "/services/training-and-consultancy" },
        ],
      },
      {
        heading: "Resources",
        links: [
          { label: "FAQ", href: "/faq" },
          { label: "Leave a review", href: "/review" },
          { label: "Privacy Policy", href: "/privacy" },
          { label: "Terms of Use", href: "/terms" },
        ],
      },
    ],
    contactHeading: "Have a question or a project in mind?",
    contactCopy: "Tell us what you are building and we will help you take the next step.",
    whatsappLabel: "Chat on WhatsApp",
  },
};

/** Settings published in the admin when the feed had a valid copy, else the committed ones. */
export const SETTINGS: CmsSettings = CMS.settings ?? COMMITTED_SETTINGS;
