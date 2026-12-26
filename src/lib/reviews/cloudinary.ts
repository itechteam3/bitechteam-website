// Server-side photo upload to Cloudinary (signed; the API secret never leaves
// the function). Folder bitechteam/reviews. The incoming transformation
// re-encodes the image (max 800x800), which also strips EXIF/GPS metadata.
// Stored URLs carry f_auto,q_auto; pages add the size (w_160).
import { createHash } from "node:crypto";
import type { Photo } from "./server.js";

export const FOLDER = "bitechteam/reviews";
export const INCOMING = "c_limit,h_800,w_800";

type Cfg = { CLOUDINARY_CLOUD_NAME?: string; CLOUDINARY_API_KEY?: string; CLOUDINARY_API_SECRET?: string };

/** Cloudinary's signature: sorted "k=v" pairs joined by "&", plus the secret, SHA-1. */
export function signParams(params: Record<string, string | number>, secret: string): string {
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  return createHash("sha1").update(base + secret).digest("hex");
}

export const deliveryUrl = (secureUrl: string) => secureUrl.replace("/image/upload/", "/image/upload/f_auto,q_auto/");

export async function uploadToCloudinary(bytes: Uint8Array, type: string, env: Cfg, fetchFn: typeof fetch = fetch, now = Date.now()): Promise<Photo> {
  const params = { folder: FOLDER, timestamp: Math.floor(now / 1000), transformation: INCOMING };
  const form = new FormData();
  form.append("file", new Blob([bytes as Uint8Array<ArrayBuffer>], { type }), `review.${type.split("/")[1]}`);
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append("api_key", env.CLOUDINARY_API_KEY!);
  form.append("signature", signParams(params, env.CLOUDINARY_API_SECRET!));
  const res = await fetchFn(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME!)}/image/upload`, { method: "POST", body: form, signal: AbortSignal.timeout(15000) });
  const data = (await res.json().catch(() => ({}))) as { public_id?: string; secure_url?: string; width?: number; height?: number };
  if (!res.ok || !data.public_id || !data.secure_url) throw Object.assign(new Error("cloudinary upload failed"), { name: "CloudinaryError", status: res.status });
  return { publicId: data.public_id, url: deliveryUrl(data.secure_url), width: data.width ?? 0, height: data.height ?? 0 };
}
