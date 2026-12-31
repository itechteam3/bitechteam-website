// Structured data (schema.org JSON-LD) for search engines. Only facts we have:
// no street address, prices or ratings until they are supplied and approved.
import { BIMANAGE_URL, CAC_RC, CONTACT_EMAIL, CONTACT_PHONE_TEL, FOUNDING_DATE, LEGAL_NAME, SITE_NAME, SITE_URL, SOCIAL_LINKS, canonical } from "../../config/site";

export type JsonLd = Record<string, unknown>;

export const organization = (): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/icon-512.png`,
  email: CONTACT_EMAIL,
  telephone: CONTACT_PHONE_TEL.replace("tel:", ""),
  legalName: LEGAL_NAME,
  address: { "@type": "PostalAddress", addressRegion: "Lagos", addressCountry: "NG" },
  foundingDate: FOUNDING_DATE,
  identifier: { "@type": "PropertyValue", propertyID: "CAC RC number", value: CAC_RC },
  sameAs: SOCIAL_LINKS.map((s) => s.href),
});

export const bimanageApp = (description: string): JsonLd => productApp("BiManage", BIMANAGE_URL, description);

/** A product (admin "Products") as a web BusinessApplication: no price or rating claims. */
export const productApp = (name: string, url: string, description: string): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name,
  url,
  description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, url: `${SITE_URL}/` },
});

export const breadcrumbs = (items: { label: string; href: string }[]): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.label, item: canonical(it.href) })),
});

/** A blog post (BlogPosting): author by name only, never an email. */
export const article = (p: { path: string; headline: string; description: string; image: string; datePublished: string; dateModified: string; author: string; section: string; keywords: string[] }): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  headline: p.headline,
  description: p.description,
  image: [new URL(p.image, SITE_URL).href],
  datePublished: p.datePublished,
  dateModified: p.dateModified,
  author: { "@type": "Person", name: p.author },
  publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png` } },
  mainEntityOfPage: { "@type": "WebPage", "@id": canonical(p.path) },
  articleSection: p.section,
  ...(p.keywords.length ? { keywords: p.keywords.join(", ") } : {}),
});

/** Safe to drop inside <script type="application/ld+json">: "<" can't close the tag. */
const BACKSLASH = String.fromCharCode(92);
export const serialize = (data: JsonLd) => JSON.stringify(data).replace(/</g, `${BACKSLASH}u003c`);
