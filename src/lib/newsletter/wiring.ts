// Real dependencies for the newsletter functions (MongoDB, Resend, Turnstile).
// Used by api/newsletter*.ts. Tests use fakes (newsletter.test.ts).
import { createHash, randomBytes } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import type { NewsletterEmail } from "./email.js";
import { RATE_LIMIT, RateLimiter, type Deps, type Subscriber } from "./server.js";

const env = process.env;
let client: MongoClient | null = null;
let indexed = false;
async function subscribers() {
  if (!client) client = new MongoClient(env.MONGODB_URI!, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, maxPoolSize: 3 });
  await client.connect();
  const c = client.db("bitechteam_site").collection("newsletter_subscribers");
  if (!indexed) {
    indexed = true;
    await c.createIndex({ email: 1 }, { unique: true }).catch(() => {});
  }
  return c;
}

async function sendEmail(email: NewsletterEmail) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: email.from, to: [email.to], subject: email.subject, html: email.html, text: email.text, headers: email.headers }),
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

const asSub = (d: Record<string, unknown> | null) => (d ? ({ ...d, _id: String(d._id), confirmSends: (d.confirmSends as Date[] | undefined) ?? [], history: (d.history as unknown[] | undefined) ?? [] } as unknown as Subscriber) : null);
const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

export const deps: Deps = {
  env,
  now: () => Date.now(),
  hash: async (v) => createHash("sha256").update(`${env.ENQUIRY_IP_SALT ?? ""}:${v}`).digest("hex"),
  rateLimiter: new RateLimiter(RATE_LIMIT.max, RATE_LIMIT.windowMs),
  verifyTurnstile,
  sendEmail,
  newNonce: () => randomBytes(12).toString("base64url"),
  findByEmail: async (email) => asSub(await (await subscribers()).findOne({ email })),
  findById: async (id) => {
    const _id = oid(id);
    return _id ? asSub(await (await subscribers()).findOne({ _id })) : null;
  },
  insert: async (s) => String((await (await subscribers()).insertOne({ ...s })).insertedId),
  update: async (id, expect, set, history) => {
    const _id = oid(id);
    if (!_id) return null;
    const r = await (await subscribers()).findOneAndUpdate({ _id, ...expect }, { $set: set, ...(history ? { $push: { history: { $each: [history], $slice: -50 } } } : {}) } as never, { returnDocument: "after" });
    return asSub(r as Record<string, unknown> | null);
  },
  log: (m) => console.error(m),
};
