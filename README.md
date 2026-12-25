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

The blog is built but hidden: `/blog` and `/blog/[slug]` are only generated, and
the footer only links to them, when `BLOG.enabled` is true **and** at least 3
posts in `src/content/blog.ts` are published (`blogVisible()`, covered by
tests). While hidden, `/blog` returns the 404 page.

Job listings come from `JOBS` in `src/content/company.ts`. Empty (the default)
shows the "no open roles" state; each role gets its own `/careers/[slug]` page.

To check the blog and job templates, build with sample content:
`CONTENT_PREVIEW=1 npx astro build && npm run layout`. Never set
`CONTENT_PREVIEW` in production.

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
