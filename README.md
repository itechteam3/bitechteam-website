# BiTechTeam website

The company website for BiTechTeam (www.bitechteam.org), rebuilt from the Figma
file "BiTechTeam Website Redesign" (Dec 2026).

Static site: [Astro 5](https://astro.build) + Tailwind CSS 4, TypeScript. Client
JavaScript is limited to the phone menu and a ~2 KB motion script (no libraries).

Where the real content (team, contact email, Instagram, logo, BiManage
screenshots and help articles) came from: [CONTENT-SOURCES.md](CONTENT-SOURCES.md).

## Security

No secrets in this repo; configure via Vercel environment variables.

This repository is public. Never commit API keys, tokens, `.env` files, enquiry
data, personal data or design source files (the Figma cache). `.env*` is
gitignored; if a setting is ever needed, add a `.env.example` with empty values.
The admin service will live in a separate private repository.

## Run it

Node 20 or newer.

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static output in dist/, then refreshes src/content/PLACEHOLDERS.md
npm run preview   # serves dist/ on http://localhost:4679
npm run check     # astro check (types + templates)
npm test          # vitest content rules (max 2 workers)
npm run layout    # responsive layout check (needs a build first; see below)
```

## Structure

```
src/
  config/site.ts        site URL, nav, footer links, SEO per page, SITE_TAGLINE, BiManage URL
  content/              page copy as typed data (home.ts, products.ts, bimanage.ts, services.ts)
    types.ts            shared shapes; Text = one string or { phone, desktop }
    PLACEHOLDERS.md     generated list of every "Content needed" slot
  components/           Header (with phone menu), Footer, Logo, Placeholder, Tagline,
                        PageHero, PageSection, CardGrid, Breadcrumbs, EndCta, Icon, ...
  layouts/BaseLayout    <head> (title, description, canonical, favicon), skip link, landmarks
  pages/                index, products/, services/ (index + [slug] for the 5 service
                        lines), start-a-business, packages, work, about, careers/
                        (index + [slug] per open role), faq, privacy, terms, blog/, 404
  styles/global.css     Tailwind import, fonts, design tokens (@theme)
public/                 favicon + app icons and the logo lockup (from the current site), illustrations
scripts/
  check-layout.mjs      headless Chrome/Edge layout check
  placeholders-report.mjs
```

Content lives in `src/content/*.ts` so the admin (a later PR) can supply the same
shapes. Copy that differs between the phone and desktop designs is stored as
`{ phone, desktop }`; phone wording shows below 1024px.

## Placeholders

Anything not yet supplied (story, mission, company facts such as phone, address
and CAC number, case studies, BiManage audience groups and product proof, team
LinkedIn links, the company one-liner) renders
as a dashed amber box starting "Content needed:" via
`<Placeholder label="…" />`. Never replace one with invented clients, quotes,
numbers, names or facts.

Every build scans `dist/` and rewrites `src/content/PLACEHOLDERS.md` with each
placeholder, its page, and the draft SEO entries still to approve.
`node scripts/placeholders-report.mjs --check` fails if the committed list is out
of date.

The company one-liner is one constant, `SITE_TAGLINE` in `src/config/site.ts`.
While it starts with `[` it shows as a placeholder.

## BiManage help

`/products/bimanage` shows a few BiManage help articles and `/faq` links its
BiManage questions to BiManage's help centre. The articles are fetched at
**build time** from `GET https://bimanage-backend.onrender.com/api/support/faqs`
(`src/lib/bimanage-help.ts`; 60s timeout for the free Render cold start, one
retry). If the fetch fails the build still succeeds and the pages show only a
"Visit the BiManage help centre" link. Rebuild (redeploy) to pick up new articles.

## Motion

`src/styles/motion.css` + `src/scripts/motion.ts`, in the BiManage motion style
(same tokens: 150/220/300ms, 600ms count-up, ease-out `cubic-bezier(0.2, 0.8, 0.2, 1)`).
Only transform and opacity animate; every animation sits inside
`@media (prefers-reduced-motion: no-preference)`, so with reduced motion the page
shows its final state (no loops, count-ups show the real number, no page fade).
Scroll reveals only hide content once the script runs. Ambient loops pause
off-screen and while the tab is hidden. Page transitions use native
cross-document view transitions (`@view-transition`), so no client router is
needed and every page's scripts (phone menu included) run on each load.

The BiManage devices (`src/components/devices/`) are drawn in CSS around the
real screenshots; the floating cards are HTML.

## Blog and careers

Blog posts are written in the admin ("Blog", CMS Phase 3) and arrive in the
content feed as `posts` (validated by `POST_SCHEMA` in `scripts/fetch-content.mjs`;
a missing or null field means no posts). Nothing is committed. The blog (`/blog`,
`/blog/page/N` beyond 12 posts, `/blog/[slug]`, `/blog/category/[slug]`,
`/blog/tag/[slug]`, `/blog/rss.xml`, sitemap entries, BlogPosting JSON-LD, and
the Blog link in the nav before Contact and in the footer) is built only once
`BLOG_MIN_POSTS` (3) posts are live (`src/content/blog.ts`). Below that, `/blog`
returns the 404 page and nothing links to it. Post bodies use the safe markdown
subset in `src/lib/blog-markdown.ts` (no raw HTML). Authors show name and photo
only (initials without a photo), never an email.

**Scheduled posts.** The admin sends only posts whose publish time has passed,
and the build filters again (`visiblePosts()`), so a post never shows early.
Going live needs a website build after that time. The admin starts one when it
notices a due post: on every feed request, when it wakes up, while it is awake,
and when the daily Vercel cron calls `api/blog-wake` (07:xx UTC; the Hobby plan
allows one cron run a day). Limitation: the admin runs on Render's free plan,
which sleeps; if it is asleep at the scheduled time, the post goes live at the
next build or wake (at the latest after the next daily cron run).

Job listings come from `JOBS` in `src/content/company.ts`. Empty (the default)
shows the "no open roles" state; each role gets its own `/careers/[slug]` page.

To check the blog and job templates, build with sample content:
`CONTENT_PREVIEW=1 npx astro build && npm run layout`. Never set
`CONTENT_PREVIEW` in production.

## Newsletter (footer form)

The footer of every page has a newsletter sign-up (`src/components/NewsletterSignup.astro`):
email, a required consent box, a hidden honeypot, and Cloudflare Turnstile (loaded
when someone starts using the form). Double opt-in: `POST /api/newsletter` stores a
**pending** subscriber in `bitechteam_site.newsletter_subscribers` and emails a
confirmation link (signed, 48 hours). The link opens `/api/newsletter-confirm`,
which confirms in one click and sends a welcome email. Every email has an
unsubscribe link (`/api/newsletter-unsubscribe`, signed, never expires) plus
`List-Unsubscribe` / `List-Unsubscribe-Post` headers for one-click unsubscribe
in mail apps. Result pages: `/newsletter/thanks`, `/newsletter/confirmed`,
`/newsletter/unsubscribed` (noindex, not in the sitemap). Limits: 5 sign-ups per
IP an hour (per serverless instance), 3 confirmation emails per address a day.
Stored per address: email, status, consent time and wording, source page, a
salted IP hash, status times and history. The admin lists, exports and
unsubscribes or deletes subscribers. There is no sending feature yet.

Vercel environment variables: `NEWSLETTER_TOKEN_SECRET` (new, 32+ characters,
keep it stable) and `CRON_SECRET` (new, for `api/blog-wake`), plus the existing
`MONGODB_URI`, `RESEND_API_KEY`, `ENQUIRY_FROM`, `ENQUIRY_IP_SALT`,
`PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `PUBLIC_SITE_URL`,
`CONTENT_API_URL` and `CONTENT_READ_TOKEN` (the last two are now also read at
runtime by `api/blog-wake`).

## Layout check

```sh
npm run build && npm run layout
```

Checks every page found in `dist/` (plus the 404 page once it exists). Starts
`astro preview` on port 4679 and headless Chrome/Edge (DevTools ports
9900+, at most 2 at once). Each page is checked at 360, 390, 768, 1024, 1280 and
1440px for sideways scroll, elements wider than the screen or their card, cut-off
or squeezed text, overlapping controls, tap targets under 44px on phones, and
images without alt text. Below 1024px it also opens the phone menu and checks
keyboard handling. Pages are measured with reduced motion emulated so
animations are in their final state (`--motion` to measure with motion on).
Failures are saved to `layout-check/` (gitignored). Set
`CHROME_PATH` if Chrome/Edge is not found.

## Deploy

Vercel. Framework preset: Astro. Build command `npm run build`, output
directory `dist`. The pages are static; the one server function is
`api/enquiry.ts` (Vercel deploys every file in the root `api/` folder as a
Node.js function next to the static output, no adapter needed). Canonical URLs
point to `https://www.bitechteam.org`.

## Enquiry form ("Talk to us")

`/contact` has one form for Contact, Quote and Start a business enquiries. It
posts to `POST /api/enquiry`, which validates (same rules as the page, in
`src/lib/enquiry/schema.ts`), filters spam, stores the enquiry in MongoDB
(`bitechteam_site.enquiries`, `status: "new"`, read later by the private admin
service), emails the team (reply-to = the visitor) and sends the visitor an
auto-reply (reply-to = bitechteamlimited@gmail.com) through Resend. It answers
`{ ok: true }` or `{ message, field, errors: [{ field, message }] }`.

- Without JavaScript the form is one long page; the browser posts it and is
  redirected to `/contact/thanks` (or shown a short page listing what to fix).
- Links from other pages prefill it: `?type=quote&package=…`,
  `?type=start-a-business&stage=…`, `?type=service&service=…`, `?service=…`.
- Success means the team has the enquiry: the team email was sent or it was
  saved in MongoDB. If both fail the visitor sees a friendly error with the
  email address, and their answers stay in the form. Logs never contain
  personal data (error names and codes only).
- Spam: a hidden honeypot field and a minimum fill time (3 seconds, measured by
  the page script) are silently dropped with a normal-looking success. A
  per-IP limit allows 5 enquiries per hour (kept in memory per function
  instance, so it is a soft limit that resets on cold starts). Cloudflare
  Turnstile is checked only when its keys are set. IPs are never stored; only a
  salted SHA-256 hash.

### Vercel environment variables

Add these in Vercel: Project > Settings > Environment Variables (Production and
Preview). Names are also in `.env.example`.

| Name | What it is | Where to get it |
|------|------------|-----------------|
| `MONGODB_URI` | MongoDB connection string | MongoDB Atlas > your cluster > Connect > Drivers. Allow Vercel's IPs (Network Access: `0.0.0.0/0` on the free plan). |
| `RESEND_API_KEY` | Resend API key | resend.com > API Keys > Create (sending access, domain bitechteam.org) |
| `ENQUIRY_TO` | Team inbox for new enquiries | `bitechteamlimited@gmail.com` |
| `ENQUIRY_FROM` | Sender on the verified domain | e.g. `BiTechTeam <no-reply@bitechteam.org>` |
| `ENQUIRY_IP_SALT` | Random secret for hashing IPs | Generate one, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PUBLIC_TURNSTILE_SITE_KEY` | Turnstile widget key (optional, build time: redeploy after setting) | Cloudflare dashboard > Turnstile > Add widget (hostnames: www.bitechteam.org, bitechteam.org, bitechteam-website.vercel.app) |
| `TURNSTILE_SECRET_KEY` | Turnstile server key (optional) | Same widget's secret key. Set both Turnstile keys or neither. |

### Test it locally

```sh
cp .env.example .env     # fill in test values; .env is gitignored, never commit it
npx vercel dev --listen 4679   # serves the site and /api/enquiry together
```

`npm run dev` serves the pages only (the form then shows its "could not be
sent" message). Without `RESEND_API_KEY` and `MONGODB_URI` the function cannot
deliver anything and answers with the friendly error. `npm test` covers
validation, spam checks, Turnstile on and off, the rate limit, email escaping,
the MongoDB failure path and the error shape with mocks.

## Reviews ("Leave a review")

- `/review` (linked from the footer and from `/reviews`, not in the main nav): name, company/role, service, 1–5 stars (a radio group: arrow keys and screen readers work), 20–1000 characters, optional JPG/PNG/WebP photo or logo up to 3 MB, and the required consent "I agree BiTechTeam may publish my name, company and review on its website". Honeypot, minimum fill time, 3 per IP per hour, Turnstile when the keys are set.
- `api/review.ts` validates, uploads the photo to Cloudinary (`bitechteam/reviews`, re-encoded so EXIF/GPS metadata is stripped), saves to `bitechteam_site.reviews` with `status: "pending"` (plus consent text + time and a salted IP hash) and emails `ENQUIRY_TO` with **Approve** / **Reject** buttons. **Nothing is published automatically.** Without Cloudinary the review is kept and the photo is politely refused.
- The buttons open `api/review-moderate?token=…`: an HMAC-signed link (review id, action, 7-day expiry, random id). The GET only shows a confirmation page (mail scanners follow links but don't submit forms); the POST approves/declines, records `moderatedBy: "email link"`, writes an `admin_audit` entry (same shape as the admin's audit log) and, on approve, calls the Vercel deploy hook (15 s debounce in `site_meta`). Each link works once, and only while the review is pending.
- Approved reviews are read **at build time** (`src/lib/reviews/published.ts`, `MONGODB_URI`, 20 s timeout, none on error). Only `status: "approved"` **and** `consent: true` are shown. With none: no `/reviews` page (404), no Reviews links, no Home strip. The average rating shows from 3 reviews. Never add sample reviews to `src/content`.
- Structured data: none for reviews. Google's review-snippet rules treat reviews a business shows about itself on its own site as self-serving, so `Review`/`AggregateRating` markup on the Organization is not eligible and is deliberately left out.
- Local preview with fixtures (never in Vercel): `CONTENT_PREVIEW=/path/to/reviews.json npm run build` (a JSON array of review documents).
- The admin (private repo `itechteam3/bitechteam-admin`) moderates the same documents. It is served at `/admin` through the rewrite in `vercel.json` to `https://bitechteam-admin.onrender.com/admin/…`: **confirm that URL after creating the Render service.**

### Reviews: Vercel environment variables

| Variable | Needed | What |
| --- | --- | --- |
| `REVIEW_TOKEN_SECRET` | yes | 32+ random characters; signs the Approve/Reject links |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for photos | Cloudinary account (Settings > API Keys) |
| `VERCEL_DEPLOY_HOOK_URL` | yes | Project > Settings > Git > Deploy Hooks (branch `main`) |
| `MONGODB_URI`, `RESEND_API_KEY`, `ENQUIRY_FROM`, `ENQUIRY_TO`, `ENQUIRY_IP_SALT`, `PUBLIC_SITE_URL`, Turnstile keys | already set for enquiries | `MONGODB_URI` must also be available to **builds** (it is by default for Production) |

## Search setup

- Titles and descriptions per page live in `SEO` in `src/config/site.ts`
  (titles ≤ 60 characters, descriptions ≤ 155; a test enforces it). Drafts stay
  on the placeholder list until approved. A page can set its own share image
  (`image`); otherwise `/og-image.jpg` is used.
- Every page has a canonical `https://www.bitechteam.org/<path>`, Open Graph and
  Twitter card tags, and `lang="en-NG"`.
- `sitemap-index.xml` / `sitemap-0.xml` come from `@astrojs/sitemap` (the 404
  page, `/contact/thanks` and the hidden blog are left out). `public/robots.txt`
  allows everything except `/contact/thanks` and points to the sitemap.
- Structured data (`src/lib/seo/jsonld.ts`): Organization on Home,
  SoftwareApplication on `/products/bimanage`, BreadcrumbList on service pages.
  Only supplied facts: no address, phone, prices or ratings.

### Redirects from the old site

`vercel.json` sends every old URL (from the site audit, listed in
`src/config/old-urls.json`) to its new page with a 301, both `/page.html` and
`/page`, plus `/index.html` → `/`. Redirects match on the path, so they work on
both `bitechteam.org` and `www.bitechteam.org` once both domains are attached
to this Vercel project. A test checks every old URL is covered, no redirect
hides a new page, and every target exists.

### Google Search Console

1. In [Search Console](https://search.google.com/search-console) add a
   **Domain** property for `bitechteam.org`.
2. Copy the `google-site-verification=…` TXT value it shows.
3. At HarmonWeb (the DNS host), add a TXT record on `@` with that value. Do not
   change any other record.
4. Wait for DNS, then press Verify. Submit
   `https://www.bitechteam.org/sitemap-index.xml` under Sitemaps after go-live.

Alternative (URL-prefix property): set `PUBLIC_GOOGLE_SITE_VERIFICATION` in
Vercel to the meta tag's `content` value and redeploy; the tag is only output
when the variable is set.

## Content from the admin (how publishing works)

Team (About), the five service lines (Services and each service page), FAQs and Careers can be edited in the private BiTechTeam admin (`https://www.bitechteam.org/admin`). The site is static, so published content is read **at build time**:

1. `npm run build` first runs `scripts/fetch-content.mjs`. It calls `CONTENT_API_URL` with the header `X-Content-Token: CONTENT_READ_TOKEN`, validates every section with zod, and writes the valid ones to `.cms/content.json` (gitignored).
2. `src/content/cms.ts` merges each section over the committed values in `src/content/*.ts`. A section that is missing or invalid uses the committed value (per section). Site rules always apply: Precious Adeniyi and Temilade Adeniran Oluwatoyin never appear in the team, careers hide the day after their closing date (Lagos time), "No open roles right now" shows when there are none, the five service pages keep their templates (only their words change).
3. The admin runs on Render's free plan, which sleeps. The first request wakes it; failed requests are retried after 5, 10, 15, 20, 30 and 40 s (60 s timeout each) for up to ~2 minutes.

When someone presses Publish, the admin calls the site's Vercel Deploy Hook (no Vercel API token). While that build runs, the feed says which publish is pending (`pendingPublish`). Every build follows the same rules. A failed build changes nothing: Vercel keeps the current deployment.

- **Feed answers with valid content**: build from it, unless a newer publish is pending (`publishId < pendingPublish.id`): then the build fails as stale.
- **Feed answers but something is invalid**: fail if a publish is pending or the live site is already built from the CMS. Otherwise use the committed content for the bad sections, with a `WARNING`.
- **Feed can't be reached (after ~2 min) or isn't configured**: the build can't see a pending publish, so it reads the live site's `content-version.json` (`PUBLIC_SITE_URL`, default `https://www.bitechteam.org`; 15 s, one retry). If the live site is built from the CMS (`source: "feed"`), or the check itself fails, the build fails. If the file is missing (404) or says `source: "code"` (the CMS isn't live yet), the build uses the committed content and prints `WARNING: CMS feed unavailable — built from committed content`.

Failure messages say why and end with "The live site was not changed." When a pending publish fails, the build also reports the reason to the admin (`POST …/build-report`, best effort), so the admin shows "Publish failed, site unchanged" with that reason straight away.

Every build writes `public/content-version.json` (gitignored): `{ publishId, publishedAt, source: "feed" | "code", builtAt }`, served with `Cache-Control: no-store, max-age=0` (`vercel.json`). The admin reads it after a publish to confirm the new version is live.

Vercel environment variables (Production): `CONTENT_API_URL=https://bitechteam-admin.onrender.com/admin/api/public/content` (straight to Render, not through the `/admin` rewrite) and `CONTENT_READ_TOKEN` (the same value as on the admin).

The first publish after importing (admin: `npm run import-content`, then "Publish all changes") produces exactly today's pages: the feed built from the committed content gives a byte-identical `dist/`.

## Content from the admin, Phase 2 (pages, SEO, redirects, case studies, products, settings)

- **Pages:** every page's words live in `src/content/*` and are registered with `definePage(key, meta, committed)` (`src/content/pages.ts`). `src/content/page-specs.json` is derived from that committed content (`scripts/page-spec.mjs`) and is the contract with the admin: its form, its validation and this build's zod check per page. After changing a page's committed content, regenerate it with `UPDATE_SPECS=1 npx vitest run src/content/page-specs.test.ts` and copy it to the admin (its `export-website-content-phase2.ts` does this).
- **SEO, products, case studies, settings:** `src/config/site.ts` (SEO, settings-derived constants), `src/content/product-pages.ts` (`/products/[slug]`), `src/content/work.ts` (`/work`, `/work/[slug]`, hidden until a case study with client permission is published), `src/content/settings.ts`.
- Phase 2 feed sections are `null` until imported in the admin; then the committed content is used. Once present, they follow the same strict rules as the Phase 1 sections.
- **Redirects:** Vercel reads `vercel.json` before the build starts, so a build can't change its redirects. The list is in the admin ("Redirects"; committed fallback `src/content/redirects.json`, the 71 that were in `vercel.json`). The build writes it to `/redirects.json`, and `vercel.json`'s last rewrite sends every path that isn't a file of the site to `api/go.ts`, which answers with a real 301/302 or the 404 page (status 404). `scripts/check-redirects.mjs` fails the build if a redirect points at a page that wasn't built, takes over a page, loops or chains.
  - **Edge caching:** `api/go.ts` sends `Cache-Control` with `s-maxage`, so Vercel's CDN caches its answers: 301s for 1 hour (`public, max-age=3600, s-maxage=3600, stale-while-revalidate=600`) and unknown-path 404s for 10 minutes (`public, max-age=60, s-maxage=600, stale-while-revalidate=60`). 302s are `no-store`; a 404 served while `/redirects.json` couldn't be read is cached for 30 s only. Vercel's CDN cache key includes the deployment (https://vercel.com/docs/caching/cdn-cache/purge: "each deployment has a different cache key"), so a new deployment (every publish from the admin) starts with an empty edge cache and changed redirects apply right after the next build. Browsers keep a 301 for up to 1 hour (`max-age`; Vercel strips `s-maxage` before the browser), so a visitor who already followed an old 301 may need up to an hour to see a changed one.
- **Parity check:** `node scripts/use-feed-file.mjs feed.json && npx astro build`, then `node scripts/compare-builds.mjs <committed-build> dist` compares every page's text, title, description, robots, canonical and share image.

## Site extras from the admin (added pages, announcement bar, business hours)

- **Added pages** (admin: Pages → Add page; Admin and Editor): a slug, a title, an optional introduction, SEO (title, description, hide from search engines) and sections from four types: text block, image + text, call to action, FAQ list. The feed's `customPages` list (null until the first page is created) is validated strictly in `scripts/fetch-content.mjs`; `src/pages/[slug].astro` renders each at `/slug`, and the sitemap lists them unless hidden from search engines (`astro.config.mjs`). A slug never replaces one of the site's own pages or a reserved path (`src/content/site-extras.ts` skips it; the admin refuses it). Nav and footer links are optional: add one in Site settings. Deleting a page in the admin can add a 301 redirect from its address (Admins).
- **Announcement bar** (Site settings, Admin): on/off, text up to 140 characters, an optional link and optional start/end dates (Lagos dates). It sits above the header on every page (`src/components/AnnouncementBar.astro`). An ended announcement isn't built; one that hasn't started is built hidden and shown from its start date. Visitors can dismiss it; that is remembered per announcement text in localStorage (ignored if storage is blocked).
- **Business hours** (Site settings, Admin): hours per weekday, or "By appointment", with an optional note. Shown on Contact and in the footer only when set (`src/components/BusinessHours.astro`; the note on Contact only, so no page repeats it). None are committed or imported: no hours are known today.
- Both settings keys reach the feed only when switched on or set, so a website build from before this change never sees them.
