// POST /api/enquiry: the "Talk to us" form. A Vercel Node.js function (files in
// /api deploy as functions next to the static Astro site). The logic lives in
// src/lib/enquiry/server.ts; this file wires in MongoDB, Resend and Turnstile.
// Environment variables: see .env.example and the README.
import { createHash } from "node:crypto";
import { MongoClient } from "mongodb";
import { RateLimiter, handleEnquiry, toResponse, type Deps, type Email, type EnquiryRecord } from "../src/lib/enquiry/server.js";

const env = process.env;

// Reused across invocations on a warm instance.
let client: MongoClient | null = null;
async function collection() {
  if (!client) client = new MongoClient(env.MONGODB_URI!, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, maxPoolSize: 3 });
  await client.connect();
  return client.db("bitechteam_site").collection<EnquiryRecord>("enquiries");
}

async function sendEmail(email: Email) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: email.from, to: [email.to], reply_to: email.replyTo, subject: email.subject, html: email.html, text: email.text }),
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

const limiter = new RateLimiter();

const deps: Deps = {
  env,
  now: () => Date.now(),
  save: async (record) => {
    await (await collection()).insertOne(record);
  },
  sendEmail,
  verifyTurnstile,
  hash: async (v) => createHash("sha256").update(`${env.ENQUIRY_IP_SALT ?? ""}:${v}`).digest("hex"),
  rateLimiter: limiter,
  log: (msg) => console.error(msg),
};

export async function POST(request: Request) {
  return toResponse(request, await handleEnquiry(request, deps));
}

export function GET() {
  return Response.json({ message: "Use the form at /contact.", errors: [] }, { status: 405, headers: { allow: "POST" } });
}
