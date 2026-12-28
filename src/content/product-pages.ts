// Products (admin "Products"): BiManage and any future product. Each product
// has a status (live, beta, coming soon), an order (list order), "featured on
// home", a description, feature claims, links, screenshots (with a "Demo
// data" label flag) and its page sections (`page`, spec: productPage in
// src/content/page-specs.json). The committed BiManage entry below is exactly
// today's live content (claims verified against the BiManage code, Dec 2026).
import { CMS, type CmsProduct } from "./cms";
import { audience, decision, faq, features, intro, related, showcase } from "./bimanage";
import { featured, modules } from "./products";
import { DESKTOP_SCREENS, type Screen } from "../components/devices/screens";
import { BIMANAGE_FAQ_URL, BIMANAGE_HELP_URL } from "../lib/bimanage-help";
import { desktopText } from "./types";

/** The BiManage product page sections (also the shape every product page uses). */
export const BIMANAGE_PAGE = {
  index: { tag: featured.tag, readMoreLabel: featured.readMore.label, side: featured.side, preview: featured.preview, modules },
  intro: { heading: intro.heading, body: intro.body },
  showcase,
  audience,
  features: { eyebrow: features.eyebrow, heading: features.heading, lead: features.lead as string },
  faq: { eyebrow: faq.eyebrow, heading: faq.heading, lead: faq.lead, fallback: faq.fallback },
  decision,
  related,
};
export type ProductPage = typeof BIMANAGE_PAGE;

export const COMMITTED_PRODUCTS: CmsProduct[] = [
  {
    slug: "bimanage",
    name: featured.name,
    status: "live",
    featuredOnHome: true,
    description: featured.body,
    url: "https://bimanage-frontend.vercel.app",
    visitLabel: featured.visitLabel,
    links: [
      { label: faq.faqLabel, href: BIMANAGE_FAQ_URL },
      { label: faq.helpLabel, href: BIMANAGE_HELP_URL },
    ],
    claims: features.cards.map((c) => ({ tag: c.tag ? desktopText(c.tag) : "", title: desktopText(c.title), body: c.body ? desktopText(c.body) : "" })),
    screenshots: DESKTOP_SCREENS.map((s) => ({ url: s.src, alt: s.alt, width: s.width, height: s.height, demoData: true })),
    page: BIMANAGE_PAGE,
  },
];

export type Product = Omit<CmsProduct, "page"> & { page: ProductPage };

/** Products published in the admin (in order) when the feed had them, else the committed list. */
export const PRODUCTS: Product[] = (CMS.products ?? COMMITTED_PRODUCTS) as Product[];

/** The product shown in the home spotlight: the first one featured on home that isn't "coming soon". */
export const FEATURED_PRODUCT: Product | undefined = PRODUCTS.find((p) => p.featuredOnHome && p.status !== "coming-soon");

export const STATUS_LABEL: Record<Product["status"], string> = { live: "", beta: "Beta", "coming-soon": "Coming soon" };

/** Screenshots for the device frames: committed site images keep their responsive sizes. */
export function screensOf(p: Product | undefined): (Screen & { demoData: boolean })[] {
  if (!p || !p.screenshots.length) return [];
  return p.screenshots.map((s) => {
    const m = /^\/images\/(.+)-desktop-1200\.webp$/.exec(s.url);
    const srcset = m ? `/images/${m[1]}-desktop-640.webp 640w, ${s.url} 1200w` : `${s.url} ${s.width}w`;
    return { src: s.url, srcset, alt: s.alt, width: s.width, height: s.height, demoData: s.demoData };
  });
}
