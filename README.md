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
public/                 favicon (from the current site), logo marks, illustrations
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

Vercel, static. Framework preset: Astro. Build command `npm run build`, output
directory `dist`. No adapter or server functions yet. Canonical URLs point to
`https://www.bitechteam.org`.
