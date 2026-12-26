// GET  /api/review-moderate?token=…  confirmation page (email scanners only GET)
// POST /api/review-moderate          approves or declines (single use), audits, rebuilds the site
import { htmlResponse, moderateGet, moderatePost, moderationTokenFrom } from "../src/lib/reviews/server.js";
import { deps } from "../src/lib/reviews/wiring.js";

export async function GET(request: Request) {
  const r = await moderateGet(moderationTokenFrom(request.url), deps);
  return htmlResponse(r.html, r.status);
}

export async function POST(request: Request) {
  const r = await moderatePost(request, deps);
  return htmlResponse(r.html, r.status);
}
