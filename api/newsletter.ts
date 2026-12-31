// POST /api/newsletter: the footer newsletter form (double opt-in). Logic in
// src/lib/newsletter/server.ts; real dependencies in src/lib/newsletter/wiring.ts.
import { handleSubscribe, subscribeResponse } from "../src/lib/newsletter/server.js";
import { deps } from "../src/lib/newsletter/wiring.js";

export async function POST(request: Request) {
  return subscribeResponse(request, await handleSubscribe(request, deps));
}

export function GET() {
  return Response.json({ message: "Use the newsletter form at the bottom of any page.", errors: [] }, { status: 405, headers: { allow: "POST" } });
}
