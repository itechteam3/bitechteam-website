import type { Card, Section, Text } from "./types";
import { definePage } from "./pages";
import { TECH_STACK, TYPING_PREFIX, TYPING_SENTENCE, TYPING_WORDS } from "./tech-stack";

const hero = {
  eyebrow: "Technology-powered business development",
  headline: { phone: "Start your business. Build it with the right support. Grow with confidence.", desktop: "Start your business.\nBuild it with the right support.\nGrow with confidence." } as Text,
  subheading:
    "Starting a business can feel complicated. BiTechTeam brings the essential guidance, business setup assistance, digital services and technology together in one place, helping you move from an idea to a business that is ready to operate and grow.",
  primary: { label: "Start a Business", href: "/start-a-business" },
  secondary: { label: "Explore Our Services", href: "/services" },
  supporting: "From business planning and registration assistance to branding, websites, digital tools and ongoing business support.",
  scrollCue: "Discover what’s possible",
  /** The typing line: prefix, rotating words and the one sentence screen readers get. */
  typing: { prefix: TYPING_PREFIX, words: [...TYPING_WORDS], sentence: TYPING_SENTENCE },
};

const services: Section & { cards: Card[] } = {
  eyebrow: "What we do",
  heading: "Everything you need to take your business forward.",
  lead: "Whether you are starting from scratch or improving an existing business, BiTechTeam helps you access the right support across business setup, technology, digital presence and business development. Start with what you need today and build from there.",
  cards: [
    { title: "Business Setup & Development", body: "Turn your idea into a structured business with planning, guidance, registration assistance and practical setup support.", href: "/services/business-setup-and-development" },
    { title: "Software & Web", body: "Establish your digital foundation with websites, web applications, mobile apps and custom software.", href: "/services/software-and-web" },
    { title: "Digital Marketing & Content", body: "Build a recognisable brand and reach customers through branding, design, social media and creative content.", href: "/services/digital-marketing-and-content" },
    { title: "Data & AI Automation", body: "Use data, practical AI tools and workflow automation to improve the way your business operates.", href: "/services/data-and-ai-automation" },
    { title: "Training & Consultancy", body: "Build the knowledge and confidence to make better business and technology decisions.", href: "/services/training-and-consultancy" },
  ],
};

/** "Start a Business" band, right after the service overview (handoff section 2). */
const startBusiness = {
  eyebrow: "Your business starts here",
  heading: "Have a business idea? Let’s help you bring it to life.",
  body: "Starting a business involves many moving parts. You may need a clear plan, a registered business, a domain name, a website, a brand identity and the right tools to manage your operations. Instead of trying to figure everything out alone, start with BiTechTeam. We help you identify what you need and coordinate the right services to get your business moving.",
  cta: { label: "Start Your Business", href: "/start-a-business" },
  stepsLabel: "Your business journey",
  steps: ["Tell us your idea", "Identify what you need", "Agree your setup plan", "Coordinate the required services", "Get ongoing support as you grow"],
};

const spotlight = {
  eyebrow: { phone: "A BiTechTeam product", desktop: "A product by BiTechTeam" } as Text,
  heading: "Meet BiManage.",
  body: {
    phone: "A business management platform connecting key workflows. Explore verified product information or talk to BiTechTeam.",
    desktop: "A business management platform designed to connect key business workflows. Explore the dedicated product page or talk to BiTechTeam about the confirmed platform capabilities.",
  } as Text,
  primary: { label: "Explore BiManage", href: "/products/bimanage" },
};

const why: Section & { cards: Card[] } = {
  eyebrow: "Why BiTechTeam",
  heading: "One team for the technology and the business side.",
  lead: "Practical reasons businesses start with us.",
  cards: [
    { title: "Tech and business, together", body: "Software, web, marketing, data and business setup support from one team." },
    { title: "Clear scope first", body: "Deliverables and pricing are agreed with you before any work begins." },
    { title: "We build our own product", body: "BiManage, our business management platform, keeps us close to real business needs." },
    { title: "A registered company", body: "BiTechTeam Limited is registered with the Corporate Affairs Commission (CAC)." },
  ],
};

const delivery: Section & { cards: Card[] } = {
  eyebrow: "How support works",
  heading: "Clear ownership and handover.",
  lead: "Our team delivers agreed digital work. Domain, hosting and CAC requests are coordinated through our service partners. Every request begins with one enquiry, and our team confirms the next steps.",
  cards: [
    { title: "Our team delivers", body: "Agreed digital work with clear ownership." },
    { title: "Partner-coordinated", body: "Domain, hosting and CAC registration are handled with our service partners." },
    { title: "One enquiry route", body: { phone: "The team confirms the next step.", desktop: "The team reviews requests and confirms next steps." } },
  ],
};

const team = {
  eyebrow: "The people behind the work",
  heading: { phone: "Meet the BiTechTeam.", desktop: "Meet the people behind BiTechTeam." } as Text,
  body: {
    phone: "Learn about our team and how we work.",
    desktop: "Learn about the team, our approach and how we work together.",
  } as Text,
  link: { label: "Meet the team", href: "/about" },
};

const process: Section & { cards: Card[] } = {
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

const finalCta = {
  eyebrow: "Start a conversation",
  heading: { phone: "Have a project in mind?", desktop: "Have a project or business need?" } as Text,
  body: "Tell us what you are building and what support you need. Our team will review your enquiry and help you identify the next step.",
};


/** The home page (admin "Pages" → Home). Section order follows the page. */
export const home = definePage(
  "home",
  { label: "Home", path: "/" },
  {
    hero,
    services,
    startBusiness,
    techBand: { label: "Tools we build with", items: [...TECH_STACK] as string[] },
    spotlight,
    why,
    delivery,
    work: { seeAll: { label: "See all work", href: "/work" } },
    team,
    process,
    reviews: { eyebrow: "Reviews", heading: "What clients say", listLabel: "Client reviews", link: { label: "Read all reviews", href: "/reviews" } },
    clients: { label: "Clients we have worked with" },
    finalCta,
  },
);
