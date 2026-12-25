// Rebuilds the static site after a review is approved, through the Vercel
// Deploy Hook (VERCEL_DEPLOY_HOOK_URL). Debounced across serverless
// instances: `claim` atomically takes the slot in MongoDB (site_meta) only if
// no rebuild was requested in the last WINDOW_MS, so a burst of approvals
// starts one build (the build reads the database when it starts, so the
// approvals in that burst are all included).
export const WINDOW_MS = 15 * 1000;

export type DeployDeps = {
  hookUrl?: string;
  now: () => number;
  /** True when this call may fire (no rebuild requested within WINDOW_MS). */
  claim: (now: number, windowMs: number) => Promise<boolean>;
  fetch: typeof fetch;
  log: (m: string) => void;
};

export async function triggerDeploy(deps: DeployDeps, reason: string): Promise<"started" | "skipped" | "not-configured" | "failed"> {
  const url = (deps.hookUrl ?? "").trim();
  if (!/^https:\/\/api\.vercel\.com\//.test(url)) {
    deps.log("review: VERCEL_DEPLOY_HOOK_URL not set; the site will show the review after the next deploy");
    return "not-configured";
  }
  if (!(await deps.claim(deps.now(), WINDOW_MS))) return "skipped";
  const res = await deps.fetch(url, { method: "POST", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res || !res.ok) {
    deps.log(`review: deploy hook failed (${res ? res.status : "network"})`);
    return "failed";
  }
  deps.log(`review: site rebuild requested (${reason})`);
  return "started";
}
