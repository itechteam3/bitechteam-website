// GET /api/blog-wake: daily Vercel cron. Wakes the admin (Render free plan) and
// releases scheduled blog posts that are due. See src/lib/blog-wake.ts.
import { handleWake } from "../src/lib/blog-wake.js";

export function GET(request: Request) {
  return handleWake(request, process.env);
}
