// GET  /api/newsletter-unsubscribe?token=…  page that unsubscribes with one click
// POST /api/newsletter-unsubscribe          unsubscribes (also RFC 8058 List-Unsubscribe=One-Click)
import { unsubscribeGet, unsubscribePost } from "../src/lib/newsletter/server.js";
import { deps } from "../src/lib/newsletter/wiring.js";

export function GET(request: Request) {
  return unsubscribeGet(request, deps);
}
export function POST(request: Request) {
  return unsubscribePost(request, deps);
}
