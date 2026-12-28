// GET  /api/newsletter-confirm?token=…  page that confirms with one click (email scanners don't submit it)
// POST /api/newsletter-confirm          confirms (pending + matching nonce only), sends the welcome email
import { confirmGet, confirmPost } from "../src/lib/newsletter/server.js";
import { deps } from "../src/lib/newsletter/wiring.js";

export function GET(request: Request) {
  return confirmGet(request, deps);
}
export function POST(request: Request) {
  return confirmPost(request, deps);
}
