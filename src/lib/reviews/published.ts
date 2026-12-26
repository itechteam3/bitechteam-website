// Approved reviews, read ONCE at build time (the site is static). Only
// reviews with status "approved" AND consent true are ever returned. Sources:
//   - CONTENT_PREVIEW=<path to a JSON fixture>: layout checks / local previews only
//   - MONGODB_URI: bitechteam_site.reviews, 20 s timeout
//   - neither, or any error: none (the Reviews page, links and Home strip are then left out)
// Never seed sample reviews in src/content: fixtures live with the tests.
import { serviceLabel } from "./schema.js";

export type PublishedReview = {
  id: string;
  name: string;
  company: string;
  service: string;
  serviceLabel: string;
  rating: number;
  text: string;
  photo: { url: string; width: number; height: number } | null;
  date: string;
};

type Raw = Record<string, unknown>;

/** Visibility rule, kept in one place: approved + consent + sane rating/text. */
export function toPublished(rows: Raw[]): PublishedReview[] {
  return rows
    .filter((r) => r && r.status === "approved" && r.consent === true && Number.isInteger(r.rating) && (r.rating as number) >= 1 && (r.rating as number) <= 5 && typeof r.text === "string" && typeof r.name === "string")
    .map((r) => {
      const photo = r.photo as { url?: string; width?: number; height?: number } | null;
      const created = r.createdAt instanceof Date ? r.createdAt : new Date(String(r.createdAt ?? 0));
      return {
        id: String(r._id ?? r.id ?? ""),
        name: String(r.name),
        company: typeof r.company === "string" ? r.company : "",
        service: String(r.service ?? ""),
        serviceLabel: serviceLabel(String(r.service ?? "")),
        rating: r.rating as number,
        text: String(r.text),
        photo: photo && typeof photo.url === "string" && /^https:\/\/res\.cloudinary\.com\//.test(photo.url) ? { url: photo.url, width: photo.width ?? 0, height: photo.height ?? 0 } : null,
        date: Number.isNaN(created.getTime()) ? "" : created.toISOString().slice(0, 10),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** The Reviews page and links exist with at least this many reviews. */
export const MIN_TO_SHOW = 1;
/** The average rating summary shows with at least this many. */
export const MIN_FOR_SUMMARY = 3;

export const reviewsVisible = (list: PublishedReview[]) => list.length >= MIN_TO_SHOW;
export function ratingSummary(list: PublishedReview[]): { average: number; count: number } | null {
  if (list.length < MIN_FOR_SUMMARY) return null;
  const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
  return { average: Math.round(avg * 10) / 10, count: list.length };
}

/** Cloudinary thumbnail: f_auto,q_auto, square crop, w_160 (shown at 80 CSS px). */
export function photoUrl(url: string, w = 160): string {
  return url.replace(/\/image\/upload\/(f_auto,q_auto\/)?/, `/image/upload/f_auto,q_auto,c_fill,g_auto,w_${w},h_${w}/`);
}

type Env = Record<string, string | undefined>;

export async function loadPublishedReviews(env: Env = process.env): Promise<PublishedReview[]> {
  try {
    if (env.CONTENT_PREVIEW) {
      const { readFile } = await import("node:fs/promises");
      const data = JSON.parse(await readFile(env.CONTENT_PREVIEW, "utf8"));
      return toPublished(Array.isArray(data) ? data : (data.reviews ?? []));
    }
    if (!env.MONGODB_URI) return [];
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 20000, connectTimeoutMS: 20000, socketTimeoutMS: 20000 });
    try {
      await client.connect();
      const rows = await client
        .db("bitechteam_site")
        .collection("reviews")
        .find({ status: "approved", consent: true }, { projection: { name: 1, company: 1, service: 1, rating: 1, text: 1, photo: 1, createdAt: 1, status: 1, consent: 1 }, maxTimeMS: 20000 })
        .sort({ createdAt: -1 })
        .limit(200)
        .toArray();
      return toPublished(rows as Raw[]);
    } finally {
      await client.close().catch(() => {});
    }
  } catch (err) {
    console.warn(`reviews: none loaded at build (${(err as Error).name})`);
    return [];
  }
}

/** Loaded once per build; every page shares this list. */
export const PUBLISHED_REVIEWS: PublishedReview[] = await loadPublishedReviews();
export const REVIEWS_ENABLED = reviewsVisible(PUBLISHED_REVIEWS);
