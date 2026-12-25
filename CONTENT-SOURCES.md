# Content sources

Where the real content on this site came from (collected 8 December 2026).
Anything not listed here is either Figma copy or a marked "Content needed"
placeholder (see `src/content/PLACEHOLDERS.md`).

| Content | Where it is used | Source |
|---|---|---|
| Team: six names and roles | `/about` (`TEAM` in `src/content/company.ts`) | Current site, https://www.bitechteam.org/team.html ("Meet the BiTechTeam"). Roles are verbatim except consistent spacing around "/". |
| Team photos | `public/images/team/` | Current site, https://www.bitechteam.org/image/Team/ (cropped square, WebP 300px and 600px, no metadata). Elijah Ayanlere's photo was supplied by him. Two photos are circle cut-outs on the current site; every photo is shown in the same circle. |
| Contact email bitechteamlimited@gmail.com | Footer, `/about` company facts (`CONTACT_EMAIL` in `src/config/site.ts`) | Company decision: the inbox enquiries go to. |
| Social accounts (LinkedIn, X, Instagram, Facebook, TikTok) | Footer, `/contact`, Organization JSON-LD `sameAs` (`src/content/social.ts`) | Company decision, Dec 2026 (all URLs checked). Icons: official Simple Icons paths (CC0, https://simpleicons.org), monochrome `currentColor`: X, Instagram, Facebook and TikTok from the `simple-icons` package v16.41.0; LinkedIn from simple-icons v13.21.0 (later versions dropped it at LinkedIn's request). A test checks each path matches. |
| Logo lockup `public/images/logo/` | Header, phone menu, footer | Current site repo Elijah-Ayanlere/itechteam, `image/itechteam logo.png` (transparent, white text), trimmed and resized to WebP + PNG. White text only: there is no dark-text or SVG version yet, so it must never sit on a white/light background. |
| Favicon and app icons (`favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) | Browser tab, home screen, web manifest, Organization logo | Current site, `image/submarklogo.jpg` (the mark on navy), cropped square. |
| Social share image `public/og-image.jpg` | `og:image` on every page | Current site (https://www.bitechteam.org/image/BiTechTeam.jpg). |
| BiManage screenshots `public/images/bimanage/` | Home hero and spotlight, `/products`, `/products/bimanage` | BiManage landing page assets, repo itechteam3/bimanage-frontend, `src/assets/landing/screens/{dashboard,inventory,reports}-desktop.webp` and `{dashboard,inventory}-phone.webp` (demo workspace data, resized). |
| BiManage help articles | `/products/bimanage` FAQ, `/faq` BiManage questions | Fetched at build time from BiManage's public API, `GET https://bimanage-backend.onrender.com/api/support/faqs`; links go to https://bimanage-frontend.vercel.app/help/&lt;slug&gt;. Nothing is copied into this repo. |
| Motion settings | `src/styles/motion.css`, `src/lib/motion.ts` | BiManage motion tokens, itechteam3/bimanage-frontend `src/styles/theme.css` and `src/lib/motion.ts`. |

Not available anywhere on the current site, so still placeholders: phone or
WhatsApp number, address, office hours, CAC number, founding year, story,
mission, case studies, other social accounts.

Stock photos from the current site are not used.
