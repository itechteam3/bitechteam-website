// Real dependencies for the review functions (MongoDB, Resend, Turnstile,
// Cloudinary, the Vercel deploy hook). Used by api/review.ts and
// api/review-moderate.ts. Tests use fakes instead (see reviews.test.ts).
import { createHash } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import type { Email } from "../email/layout.js";
import { uploadToCloudinary } from "./cloudinary.js";
import { triggerDeploy } from "./deploy.js";
import { RateLimiter, type Deps, type ReviewRecord } from "./server.js";

const env = process.env;
let client: MongoClient | null = null;
async function db() {
  if (!client) client = new MongoClient(env.MONGODB_URI!, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, maxPoolSize: 3 });
  await client.connect();
  return client.db("bitechteam_site");
}
const reviews = async () => (await db()).collection("reviews");

async function sendEmail(email: Email) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: email.from, to: [email.to], ...(email.replyTo ? { reply_to: email.replyTo } : {}), subject: email.subject, html: email.html, text: email.text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Object.assign(new Error("resend"), { name: "ResendError", status: res.status });
}

async function verifyTurnstile(token: string, ip: string) {
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token });
  if (ip !== "unknown") body.set("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5000) });
  const data = (await res.json().catch(() => ({}))) as { success?: boolean };
  return data.success === true;
}

const limiter = new RateLimiter(3, 60 * 60 * 1000);
const log = (m: string) => console.error(m);
const asRecord = (d: Record<string, unknown> | null) => (d ? ({ ...d, _id: String(d._id) } as unknown as ReviewRecord) : null);

export const deps: Deps = {
  env,
  now: () => Date.now(),
  insertReview: async (r) => String((await (await reviews()).insertOne((({ _id, ...rest }) => rest)(r))).insertedId),
  findReview: async (id) => asRecord(await (await reviews()).findOne({ _id: new ObjectId(id) })),
  moderate: async (id, action, jti, at) => {
    const to = action === "approve" ? "approved" : "declined";
    const r = await (await reviews()).findOneAndUpdate(
      { _id: new ObjectId(id), status: "pending", usedTokens: { $ne: jti } },
      { $set: { status: to, moderatedAt: at, moderatedBy: "email link", updatedAt: at }, $push: { usedTokens: jti, history: { action, from: "pending", to, by: "email link", at } } as never },
      { returnDocument: "after" },
    );
    return asRecord(r as Record<string, unknown> | null);
  },
  insertAudit: async (a) => {
    await (await db()).collection("admin_audit").insertOne({ ...a });
  },
  uploadPhoto: (bytes, type) => uploadToCloudinary(bytes, type, env),
  sendEmail,
  verifyTurnstile,
  hash: async (v) => createHash("sha256").update(`${env.ENQUIRY_IP_SALT ?? ""}:${v}`).digest("hex"),
  rateLimiter: limiter,
  triggerDeploy: async (reason) => {
    await triggerDeploy(
      {
        hookUrl: env.VERCEL_DEPLOY_HOOK_URL,
        now: () => Date.now(),
        fetch,
        log,
        claim: async (now, windowMs) => {
          const meta = (await db()).collection<{ _id: string; lastHookAt?: Date }>("site_meta");
          try {
            const r = await meta.findOneAndUpdate(
              { _id: "deploy-hook", $or: [{ lastHookAt: { $exists: false } }, { lastHookAt: { $lt: new Date(now - windowMs) } }] },
              { $set: { lastHookAt: new Date(now) } },
              { upsert: true },
            );
            return r !== undefined;
          } catch (err) {
            // Duplicate key on upsert = the doc exists with a recent lastHookAt.
            if ((err as { code?: number }).code === 11000) return false;
            throw err;
          }
        },
      },
      reason,
    );
  },
  log,
};
