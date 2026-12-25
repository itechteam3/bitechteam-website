// Site-wide settings. Content for each page lives in src/content/*.ts.
import { blogVisible } from "../content/blog";
import { workVisible } from "../content/work";
import { REVIEWS_ENABLED as REVIEWS_ON } from "../lib/reviews/published";

export const SITE_URL = "https://www.bitechteam.org";
export const SITE_NAME = "BiTechTeam";
export const SITE_LANG = "en-NG";

/** The brand slogan (part of the logo artwork; also the slogan line in the footer). */
export const BRAND_SLOGAN = "Driven by Innovation. Built for Growth.";

/**
 * The hero description line (home hero). Not repeated as the footer slogan.
 * Alternatives offered in PR #7:
 * "Software, brands and business setup, built for growth." and
 * "From first idea to a growing, digital business."
 */
export const SITE_TAGLINE = "Digital solutions and business support that help you grow.";


/** Live BiManage product. "Visit BiManage" goes here. */
export const BIMANAGE_URL = "https://bimanage-frontend.vercel.app";

/** Company phone: tap-to-call and WhatsApp (shown on /contact and in the footer). */
export const CONTACT_PHONE = "+234 916 447 1594";
export const CONTACT_PHONE_TEL = "tel:+2349164471594";
export const WHATSAPP_URL = "https://wa.me/2349164471594";

/** Where the company is based (no street address published). */
export const LOCATION = "Lagos State, Nigeria";

/** Registered company facts (CAC). Never publish the certificate or names/IDs from it. */
export const LEGAL_NAME = "BiTechTeam Limited";
export const CAC_RC = "9131260";
/** Founded June 2023; registered with the CAC on 29 December 2025. */
export const FOUNDED_YEAR = 2023;
export const FOUNDING_DATE = "2023-06";
export const CAC_REGISTERED = "29 December 2025";
/** Footer and Contact wording. */
export const CAC_LINE = `${LEGAL_NAME} · Registered with the Corporate Affairs Commission (CAC), RC ${CAC_RC}`;
/** About wording. */
export const ABOUT_FACT_LINE = `Founded in ${FOUNDED_YEAR} · Registered with the Corporate Affairs Commission (CAC) on ${CAC_REGISTERED}, RC ${CAC_RC}`;
/** Whole years operating, counted from the founding year at build time (never hard-coded). */
export const yearsOperating = (now = new Date()) => now.getFullYear() - FOUNDED_YEAR;

/** The contact email shown on the site (the same inbox enquiries go to). */
export const CONTACT_EMAIL = "bitechteamlimited@gmail.com";

/** Social accounts, in display order: one list in src/content/social.ts. */
export { SOCIAL_LINKS } from "../content/social";

/** Every enquiry button uses this label and goes to the contact page. */
export const ENQUIRY_LABEL = "Talk to us";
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

export const MAIN_NAV: NavLink[] = [
  { label: "Products", href: "/products" },
  { label: "Services", href: "/services" },
  ...(WORK_ENABLED ? [{ label: "Work", href: "/work" }] : []),
  { label: "About", href: "/about" },
  ...(REVIEWS_ENABLED ? [{ label: "Reviews", href: "/reviews" }] : []),
  { label: "Contact", href: "/contact" },
];

const blog = (links: (NavLink & { blog?: boolean; work?: boolean; reviews?: boolean })[]): NavLink[] =>
  links.filter((l) => (!l.blog || BLOG_ENABLED) && (!l.work || WORK_ENABLED) && (!l.reviews || REVIEWS_ENABLED)).map(({ label, href }) => ({ label, href }));

/**
 * Footer link columns. Each href appears in ONE column only (a test checks):
 * Careers and Blog live in Explore; Contact is the footer's contact column
 * ("Talk to us" button, email, phone), so it isn't repeated in Explore.
 */
export const FOOTER = {
  explore: blog([
    { label: "Products", href: "/products" },
    { label: "Services", href: "/services" },
    { label: "Packages", href: "/packages" },
    { label: "Work", href: "/work", work: true },
    { label: "About", href: "/about" },
    { label: "Reviews", href: "/reviews", reviews: true },
    { label: "Blog", href: "/blog", blog: true },
    { label: "Careers", href: "/careers" },
  ]),
  services: [
    { label: "Software & Web", href: "/services/software-and-web" },
    { label: "Digital Marketing & Content", href: "/services/digital-marketing-and-content" },
    { label: "Business Setup & Development", href: "/services/business-setup-and-development" },
    { label: "Data & AI Automation", href: "/services/data-and-ai-automation" },
    { label: "Training & Consultancy", href: "/services/training-and-consultancy" },
  ] as NavLink[],
  resources: blog([
    { label: "FAQ", href: "/faq" },
    { label: "Leave a review", href: "/review" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Use", href: "/terms" },
  ]),
  contactHeading: "Have a question or a project in mind?",
  contactCopy: "Tell us what you are building and we will help you take the next step.",
};

/**
 * Per-page SEO titles and descriptions (final).
 */
export type ShareImage = { src: string; width: number; height: number; alt: string };
export type PageSeo = { title: string; description: string; draft?: boolean; image?: ShareImage };

/** The share card used by every page unless SEO[page].image says otherwise. */
export const DEFAULT_SHARE_IMAGE: ShareImage = { src: "/og-image.jpg", width: 1200, height: 1200, alt: "BiTechTeam logo: Driven by Innovation, Built for Growth." };

export const SEO: Record<string, PageSeo> = {
  "/": {
    title: "BiTechTeam | Technology and business support",
    description:
      "BiTechTeam helps businesses start, operate and grow through technology solutions, digital services and practical business support.",
  },
  "/products": {
    title: "Products | BiTechTeam",
    description:
      "Software we build and run for businesses. Explore BiManage, a BiTechTeam product for connected business operations.",
  },
  "/products/bimanage": {
    title: "BiManage | A BiTechTeam product",
    description:
      "BiManage, a BiTechTeam product: a connected workspace for inventory, sales, orders, invoices, online store, wallets, projects and support.",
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
    description: "Business planning, consulting, project management and partner coordinated setup support from BiTechTeam.",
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
    title: "Start a business | BiTechTeam",
    description:
      "A guided start: business planning, company registration help and getting your business ready. Registration is coordinated with external partners.",
  },
  "/packages": {
    title: "Packages | BiTechTeam",
    description: "Explore BiTechTeam service packages, filter by duration, category or service line, and request the package that fits your needs.",
  },
  "/work": {
    title: "Work | BiTechTeam",
    description: "Selected projects and digital solutions delivered by BiTechTeam: the work completed, the solutions provided and the value delivered.",
  },
  "/about": {
    title: "About | BiTechTeam",
    description: "BiTechTeam brings strategy, design and technology together to help businesses start, run and grow. Meet the team.",
  },
  "/blog": {
    title: "Blog | BiTechTeam",
    description: "Practical guides, startup roadmaps and news for business owners and growing teams from BiTechTeam.",
  },
  "/careers": {
    title: "Careers | BiTechTeam",
    description: "Work with BiTechTeam across strategy, design, technology and business development. See open roles and how to apply.",
  },
  "/faq": {
    title: "FAQ | BiTechTeam",
    description: "Answers about BiTechTeam services, business set up, quotes and BiManage.",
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
    description: "Talk to BiTechTeam: one enquiry form for general questions, project quotes and starting a business.",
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

export const canonical = (path: string) => SITE_URL + (path === "/" ? "/" : path.replace(/\/$/, ""));
