// The Vercel cron (vercel.json "crons", daily on the Hobby plan) calls
// GET /api/blog-wake, which wakes the admin on Render's free plan and asks it
// to release scheduled blog posts whose time has passed (the admin then starts
// a website rebuild). Protected by CRON_SECRET (Vercel sends it as a Bearer token).
// Never logs or returns secrets.
export type WakeEnv = { CRON_SECRET?: string; CONTENT_API_URL?: string; CONTENT_READ_TOKEN?: string };
export const WAKE_TIMEOUT_MS = 55_000;

/** CONTENT_API_URL ends in /content; the admin's check sits beside it. */
export const scheduledCheckUrl = (contentUrl: string) => (/\/content\/?(\?.*)?$/.test(contentUrl) ? contentUrl.replace(/\/content\/?(\?.*)?$/, "/scheduled-check") : null);

export async function handleWake(req: Request, env: WakeEnv, fetchImpl: typeof fetch = fetch, timeoutMs = WAKE_TIMEOUT_MS): Promise<Response> {
  const secret = env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (secret.length < 16 || auth !== `Bearer ${secret}`) return Response.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  const url = scheduledCheckUrl(env.CONTENT_API_URL ?? "");
  if (!url || !env.CONTENT_READ_TOKEN) return Response.json({ ok: false, message: "CONTENT_API_URL / CONTENT_READ_TOKEN not set" }, { status: 503 });
  try {
    const res = await fetchImpl(url, { method: "POST", headers: { "x-content-token": env.CONTENT_READ_TOKEN, accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    const data = (await res.json().catch(() => ({}))) as { released?: unknown };
    const released = typeof data.released === "number" ? data.released : 0;
    return Response.json({ ok: res.ok, released }, { status: res.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`blog-wake: admin unreachable (${(err as Error)?.name ?? "Error"})`);
    return Response.json({ ok: false, released: 0, message: "The admin didn't answer" }, { status: 502 });
  }
}
