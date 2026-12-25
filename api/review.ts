// POST /api/review: the "Leave a review" form. Logic in src/lib/reviews/server.ts;
// real dependencies in src/lib/reviews/wiring.ts. Env vars: see the README.
import { handleReview, submitResponse } from "../src/lib/reviews/server.js";
import { deps } from "../src/lib/reviews/wiring.js";

export async function POST(request: Request) {
  return submitResponse(request, await handleReview(request, deps));
}

export function GET() {
  return Response.json({ message: "Use the form at /review.", errors: [] }, { status: 405, headers: { allow: "POST" } });
}
