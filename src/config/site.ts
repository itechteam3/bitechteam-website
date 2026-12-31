// Site-wide settings. Content for each page lives in src/content/*.ts.
import { blogVisible } from "../content/blog";
import { workVisible } from "../content/work";
import { REVIEWS_ENABLED as REVIEWS_ON } from "../lib/reviews/published";
import { SETTINGS } from "../content/settings";
import { CMS } from "../content/cms";

export const SITE_URL = "https://www.bitechteam.org";
export const SITE_NAME = "BiTechTeam";
export const SITE_LANG = "en-NG";

/** The brand slogan (part of the logo artwork; also the slogan line in the footer). */
export const BRAND_SLOGAN = SETTINGS.slogan;

/**
 * The hero description line (home hero). Not repeated as the footer slogan.
 * Alternatives offered in PR #7:
 * "Software, brands and business setup, built for growth." and
 * "From first idea to a growing, digital business."
 */
export const SITE_TAGLINE = "Digital solutions and business support that help you grow.";

/** The company descriptor (Dec 2026 handoff): used in SEO, About and structured data. */
export const COMPANY_DESCRIPTOR = "BiTechTeam is a technology-powered business development company.";


/** Live BiManage product. "Visit BiManage" goes here. */
export const BIMANAGE_URL = "https://bimanage-frontend.vercel.app";

/** Company phone: tap-to-call and WhatsApp (shown on /contact and in the footer). */
export const CONTACT_PHONE = SETTINGS.phone.display;
export const CONTACT_PHONE_TEL = SETTINGS.phone.tel;
export const WHATSAPP_URL = SETTINGS.phone.whatsapp;

/** Where the company is based (no street address published). */
export const LOCATION = SETTINGS.location;

/** Registered company facts (CAC). Never publish the certificate or names/IDs from it. */
export const LEGAL_NAME = SETTINGS.legalName;
export const CAC_RC = "9131260";
/** Founded June 2023; registered with the CAC on 29 December 2025. */
export const FOUNDED_YEAR = 2023;
export const FOUNDING_DATE = "2023-06";
export const CAC_REGISTERED = "29 December 2025";
/** Footer and Contact wording. */
export const CAC_LINE = SETTINGS.cacLine;
/** About wording. */
export const ABOUT_FACT_LINE = `Founded in ${FOUNDED_YEAR} · Registered with the Corporate Affairs Commission (CAC) on ${CAC_REGISTERED}, RC ${CAC_RC}`;
/** Whole years operating, counted from the founding year at build time (never hard-coded). */
export const yearsOperating = (now = new Date()) => now.getFullYear() - FOUNDED_YEAR;

/** The contact email shown on the site (the same inbox enquiries go to). */
export const CONTACT_EMAIL = SETTINGS.email;

/** Social accounts, in display order: one list in src/content/social.ts. */
export { SOCIAL_LINKS } from "../content/social";

/** Every enquiry button uses this label and goes to the contact page. */
export const ENQUIRY_LABEL = SETTINGS.enquiryLabel;
export const ENQUIRY_HREF = "/contact";

/**
 * The blog is built but hidden until it is switched on and has at least 3
 * published posts (src/content/blog.ts). While hidden, /blog is not built
 * (it returns the 404 page) and no link points to it.
 */
export const BLOG_ENABLED = blogVisible();

/** Selected Work shows (page, Home block, links) only with at least one permitted project. */
export const WORK_ENABLED = workVisible();

/** Reviews (page, nav/footer link, Home strip) show only with at least one approved, consented review (read at build). */
export const REVIEWS_ENABLED = REVIEWS_ON;

export type NavLink = { label: string; href: string };

/** Links to pages that aren't built right now (hidden Work, Reviews, Blog) are left out of the nav and footer. */
const HIDDEN = new Set([...(WORK_ENABLED ? [] : ["/work"]), ...(REVIEWS_ENABLED ? [] : ["/reviews"]), ...(BLOG_ENABLED ? [] : ["/blog"])]);
/**
 * Once the blog is live it is linked automatically, even when the published
 * site settings have no /blog link: in the nav before Contact, in the footer's
 * first column. While hidden, nothing is added (and shown() drops /blog).
 */
export function withBlogLink(links: NavLink[], where: "nav" | "footer", enabled = BLOG_ENABLED): NavLink[] {
  if (!enabled || links.some((l) => l.href === "/blog")) return links;
  const blog = { label: "Blog", href: "/blog" };
  const at = where === "nav" ? links.findIndex((l) => l.href === "/contact") : -1;
  return at < 0 ? [...links, blog] : [...links.slice(0, at), blog, ...links.slice(at)];
}
const shown = (links: NavLink[]): NavLink[] => links.filter((l) => !HIDDEN.has(l.href)).map(({ label, href }) => ({ label, href }));

/** Main navigation (site settings). "Start a Business" leads it and stands out (handoff section 7). */
export const MAIN_NAV: NavLink[] = shown(withBlogLink(SETTINGS.nav, "nav"));
export const START_NAV: NavLink = MAIN_NAV.find((l) => l.href === "/start-a-business") ?? MAIN_NAV[0];

/** Phone menu: the two buttons under the links, in order (Site settings → Phone menu buttons). */
export const PHONE_MENU_BUTTONS: ("talk" | "start")[] = SETTINGS.phoneMenuButtons === "start-first" ? ["start", "talk"] : ["talk", "start"];

/**
 * Footer link columns (site settings). Each href appears in ONE column only (a
 * test checks; the admin refuses duplicates): Contact is the footer's contact
 * column ("Talk to us" button, email, phone), so it isn't repeated.
 */
const footerHasBlog = SETTINGS.footer.columns.some((c) => c.links.some((l) => l.href === "/blog"));
const columns = SETTINGS.footer.columns.map((c, i) => ({ heading: c.heading, links: shown(i === 0 && !footerHasBlog ? withBlogLink(c.links, "footer") : c.links) }));
export const FOOTER = {
  columns,
  explore: columns[0]?.links ?? [],
  services: columns[1]?.links ?? [],
  resources: columns[2]?.links ?? [],
  contactHeading: SETTINGS.footer.contactHeading,
  contactCopy: SETTINGS.footer.contactCopy,
  whatsappLabel: SETTINGS.footer.whatsappLabel,
};

/**
 * Per-page SEO titles and descriptions (final).
 */
export type ShareImage = { src: string; width: number; height: number; alt: string };
export type PageSeo = { title: string; description: string; draft?: boolean; image?: ShareImage };

/** The share card used by every page unless SEO[page].image says otherwise. */
export const DEFAULT_SHARE_IMAGE: ShareImage = { src: "/og-image.jpg", width: 1200, height: 1200, alt: "BiTechTeam logo: Driven by Innovation, Built for Growth." };

/** The committed titles and descriptions (fallback until the admin publishes SEO). */
export const COMMITTED_SEO: Record<string, PageSeo> = {
  "/": {
    title: "BiTechTeam | Technology-powered business development",
    description:
      "BiTechTeam is a technology-powered business development company that makes it easier to start, build, manage and grow a business.",
  },
  "/products": {
    title: "Products | BiTechTeam",
    description:
      "Software we build and run for businesses. Explore BiManage, a BiTechTeam product for connected business operations.",
  },
  "/products/bimanage": {
    title: "BiManage | A BiTechTeam product",
    description:
      "BiManage, a BiTechTeam product: a business management platform for inventory, sales, orders, customers, reports and more. Screens show demo data.",
    image: { src: "/images/bimanage/og-bimanage.jpg", width: 1200, height: 630, alt: "The BiManage business dashboard showing revenue, orders, channels and low-stock alerts." },
  },
  "/services": {
    title: "Services | BiTechTeam",
    description:
      "Software & Web, Digital Marketing & Content, Business Setup & Development, Data & AI Automation, and Training & Consultancy from BiTechTeam.",
  },
  "/services/software-and-web": {
    title: "Software & web development | BiTechTeam",
    description: "Websites, mobile apps, custom software and quality assurance from BiTechTeam, shaped around real business needs.",
  },
  "/services/digital-marketing-and-content": {
    title: "Digital marketing & content | BiTechTeam",
    description: "Brand identity, graphic design, social media, email campaigns and creative content from BiTechTeam.",
  },
  "/services/business-setup-and-development": {
    title: "Business setup & development | BiTechTeam",
    description: "Business planning, consulting, project management and partner-coordinated setup support (CAC registration, domain and hosting) from BiTechTeam.",
  },
  "/services/data-and-ai-automation": {
    title: "Data & AI automation | BiTechTeam",
    description: "Data science, AI tools, workflow automation and cybersecurity support from BiTechTeam.",
  },
  "/services/training-and-consultancy": {
    title: "Training & consultancy | BiTechTeam",
    description: "Practical training and guidance from BiTechTeam to help individuals and teams build confidence with digital tools.",
  },
  "/start-a-business": {
    title: "Start Your Business with BiTechTeam",
    description:
      "One starting point for planning, CAC registration assistance, domain and hosting, branding, websites and business tools. Partner services are coordinated.",
  },
  "/packages": {
    title: "Packages | BiTechTeam",
    description: "Explore BiTechTeam service packages, including Business Setup, and request a quote. Scope, partner fees and delivery are confirmed with you first.",
  },
  "/work": {
    title: "Work | BiTechTeam",
    description: "Selected projects and digital solutions delivered by BiTechTeam: the work completed, the solutions provided and the value delivered.",
  },
  "/about": {
    title: "About | BiTechTeam",
    description: "BiTechTeam is a technology-powered business development company helping ideas become structured, growing ventures. Meet the team.",
  },
  "/blog": {
    title: "Blog | BiTechTeam",
    description: "Practical guides, startup roadmaps and news for business owners and growing teams from BiTechTeam.",
  },
  "/newsletter/thanks": {
    title: "Check your inbox | BiTechTeam",
    description: "Confirm your BiTechTeam newsletter sign-up with the link we just emailed you. Nothing is sent until you confirm.",
  },
  "/newsletter/confirmed": {
    title: "Subscription confirmed | BiTechTeam",
    description: "Your BiTechTeam newsletter subscription is confirmed. Every email includes a link to unsubscribe.",
  },
  "/newsletter/unsubscribed": {
    title: "You have unsubscribed | BiTechTeam",
    description: "You will not receive BiTechTeam newsletter emails any more. You can sign up again at any time from the website footer.",
  },
  "/careers": {
    title: "Careers | BiTechTeam",
    description: "Work with BiTechTeam across strategy, design, technology and business development. See open roles and how to apply.",
  },
  "/faq": {
    title: "FAQ | BiTechTeam",
    description: "Answers about starting a business with BiTechTeam, partner-coordinated services, quotes and BiManage.",
  },
  "/privacy": {
    title: "Privacy Policy | BiTechTeam",
    description: "How BiTechTeam handles personal information submitted through this website.",
  },
  "/terms": {
    title: "Terms of Use | BiTechTeam",
    description: "The terms for using the BiTechTeam website and the services described on it.",
  },
  "/contact": {
    title: "Contact | BiTechTeam",
    description: "Talk to BiTechTeam: one enquiry form for general questions and project quotes. Starting a business? Use the Start a Business form.",
  },
  "/start-a-business/thanks": {
    title: "Business setup enquiry received | BiTechTeam",
    description: "Your Start a Business enquiry has been received. The BiTechTeam team will review it and contact you.",
  },
  "/contact/thanks": {
    title: "Thanks for your enquiry | BiTechTeam",
    description: "Your enquiry has been sent to the BiTechTeam team.",
  },
  "/review": {
    title: "Leave a review | BiTechTeam",
    description: "Worked with BiTechTeam? Tell others how it went. Reviews appear on the website once the team has approved them.",
  },
  "/review/thanks": {
    title: "Thanks for your review | BiTechTeam",
    description: "Your review has been sent to the BiTechTeam team and will appear once approved.",
  },
  "/reviews": {
    title: "Client reviews | BiTechTeam",
    description: "What clients say about working with BiTechTeam on software, marketing, business setup, data and training.",
  },
  "/404": {
    title: "Page not found | BiTechTeam",
    description: "The page you were looking for could not be found.",
  },
};

export type ResolvedSeo = PageSeo & { noindex?: boolean };
/** Per-page SEO: the admin's published entry for a page when there is one, else the committed one. */
export const SEO: Record<string, ResolvedSeo> = Object.fromEntries(
  [...new Set([...Object.keys(COMMITTED_SEO), ...Object.keys(CMS.seo ?? {})])].map((page) => {
    const fed = CMS.seo?.[page];
    if (!fed) return [page, COMMITTED_SEO[page]];
    const image = fed.image ? { src: fed.image.url, width: fed.image.width, height: fed.image.height, alt: fed.image.alt } : undefined;
    return [page, { title: fed.title, description: fed.description, ...(image ? { image } : {}), ...(fed.noindex ? { noindex: true } : {}) }];
  }),
);

export const canonical = (path: string) => SITE_URL + (path === "/" ? "/" : path.replace(/\/$/, ""));
