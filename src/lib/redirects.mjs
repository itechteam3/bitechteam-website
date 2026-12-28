// Redirects (admin "Redirects", Admin only). Plain JS so the build scripts,
// the api/go.ts function and the tests share one implementation.
//
// How they are served: Vercel reads vercel.json once, BEFORE the build runs,
// so a vercel.json changed by the build is ignored. Instead, the build writes
// the published list to /redirects.json (scripts/fetch-content.mjs), and
// vercel.json's last rewrite sends every path that is NOT a file of the built
// site to api/go.ts, which answers with a real 301/302 when the path is in the
// list, or the 404 page (status 404) when it isn't. Real pages are never
// affected: Vercel serves files before it applies rewrites.

/** Paths the redirect manager may never take over. */
export const RESERVED = /^\/(admin|api)(\/|$)/;

/** "/old-page/" → "/old-page"; "" → "/". Query and hash are dropped. */
export function normalizePath(p) {
  let s = String(p || "/").split(/[?#]/)[0];
  try {
    s = decodeURI(s);
  } catch {
    /* keep as is */
  }
  if (!s.startsWith("/")) s = `/${s}`;
  s = s.replace(/\/{2,}/g, "/");
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
}

/** Look up one path. Returns { to, status } or null. */
export function findRedirect(list, path) {
  const want = normalizePath(path);
  const r = (list || []).find((x) => normalizePath(x.from) === want);
  return r ? { to: r.to, status: r.status === 302 ? 302 : 301 } : null;
}

/**
 * Check a whole list. routes: the built pages ("/about", …). Returns problems
 * (strings); [] means fine. Rules: from is a site path (not a page, not
 * /admin or /api), to is a built page (optionally with #anchor) or an https://
 * URL, no duplicates, no loops, no chains (a target that is itself redirected).
 */
export function checkRedirects(list, routes) {
  const problems = [];
  const pages = new Set(routes.map(normalizePath));
  const froms = new Map();
  for (const r of list) {
    const from = normalizePath(r.from);
    if (!String(r.from).startsWith("/")) problems.push(`${r.from}: "from" must start with /`);
    if (RESERVED.test(from)) problems.push(`${r.from}: /admin and /api can't be redirected`);
    if (pages.has(from)) problems.push(`${r.from}: is a page of the site, so it can't redirect`);
    if (froms.has(from)) problems.push(`${r.from}: duplicate (listed twice)`);
    froms.set(from, r);
    if (r.status !== 301 && r.status !== 302) problems.push(`${r.from}: status must be 301 or 302`);
  }
  for (const r of list) {
    const from = normalizePath(r.from);
    if (/^https:\/\//.test(r.to)) continue;
    if (!String(r.to).startsWith("/")) {
      problems.push(`${r.from} → ${r.to}: the target must be a page of the site (/…) or an https:// address`);
      continue;
    }
    const to = normalizePath(r.to);
    if (to === from) problems.push(`${r.from} → ${r.to}: redirects to itself (loop)`);
    else if (froms.has(to)) problems.push(`${r.from} → ${r.to}: the target is itself redirected (chain)`);
    else if (!pages.has(to)) problems.push(`${r.from} → ${r.to}: the target isn't a page of the site`);
  }
  return problems;
}
