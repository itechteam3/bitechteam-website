// The "new review" notification (to ENQUIRY_TO) and the small pages the
// Approve / Decline links open. Same brand layout as the enquiry emails.
import { C, CONTACT_EMAIL, FONT, button, buttonRow, card, detailRows, esc, escBr, eyebrow, lagosTime, layout, link, muted, oneLine, p, quoteBlock, siteUrl, title, type Email } from "../email/layout.js";
import { serviceLabel } from "./schema.js";

type ReviewLike = { _id?: string; name: string; company: string; service: string; rating: number; text: string; photo: { url: string; width: number; height: number } | null; consentText: string; consentAt: Date; createdAt: Date };
type EmailEnv = { ENQUIRY_FROM?: string; ENQUIRY_TO?: string; PUBLIC_SITE_URL?: string };

export const starText = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Cloudinary delivery URL resized for a thumbnail (f_auto,q_auto are already on stored URLs). */
export function thumb(url: string, w = 160): string {
  return /res\.cloudinary\.com\//.test(url) ? url.replace(/\/image\/upload\/(f_auto,q_auto\/)?/, `/image/upload/f_auto,q_auto,c_fill,g_auto,w_${w},h_${w}/`) : url;
}

export function reviewEmail(r: ReviewLike, env: EmailEnv, links: { approve: string; decline: string }, now = Date.now()): Email {
  const base = siteUrl(env);
  const approve = `${base}/api/review-moderate?token=${encodeURIComponent(links.approve)}`;
  const decline = `${base}/api/review-moderate?token=${encodeURIComponent(links.decline)}`;
  const svc = serviceLabel(r.service) || r.service;
  const when = lagosTime(now);
  const rows: [string, string][] = [
    ["Name", esc(r.name)],
    ...(r.company ? ([["Company / role", esc(r.company)]] as [string, string][]) : []),
    ["Service used", esc(svc)],
    ["Rating", `<span class="stars" style="color:${C.brand};letter-spacing:2px;" aria-label="${r.rating} out of 5 stars">${starText(r.rating)}</span> ${r.rating}/5`],
    ["Photo / logo", r.photo ? "Attached (below)" : "None"],
    ["Consent", esc(`Yes: “${r.consentText}”`)],
    ["Received", esc(when)],
  ];
  const photo = r.photo
    ? `<p style="margin:16px 0 0 0;"><img src="${esc(thumb(r.photo.url))}" width="80" height="80" alt="Photo or logo sent with the review" style="display:block;width:80px;height:80px;border-radius:40px;border:0;object-fit:cover;"></p>`
    : "";

  const body =
    card(
      `${eyebrow("Website review")}${title(`New review: ${esc(starText(r.rating))}`)}${muted(`From ${esc(r.name)}${r.company ? `, ${esc(r.company)}` : ""} · ${esc(when)}`)}
${buttonRow([button(approve, "Approve", "primary", 160), button(decline, "Reject", "secondary", 160)])}
<p class="t-label" style="margin:14px 0 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">Nothing is published until you approve it. Each link asks you to confirm, works once and expires in 7 days.</p>`,
    ) +
    card(`<h2 class="t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:17px;line-height:24px;font-weight:700;color:${C.ink};">The review</h2>${quoteBlock(escBr(r.text))}${photo}`) +
    card(`<h2 class="t-ink" style="margin:0 0 4px 0;font-family:${FONT};font-size:17px;line-height:24px;font-weight:700;color:${C.ink};">Details</h2>${detailRows(rows)}`) +
    card(p(`You can also approve, decline or fix typos in the admin. Questions? ${link(`mailto:${CONTACT_EMAIL}`, esc(CONTACT_EMAIL))}`, "margin:0;"));

  const text = [
    `New review: ${r.rating}/5 from ${r.name}${r.company ? `, ${r.company}` : ""}`,
    "",
    `"${r.text}"`,
    "",
    `Service used: ${svc}`,
    `Rating: ${r.rating}/5`,
    `Photo / logo: ${r.photo ? r.photo.url : "None"}`,
    `Consent: Yes: "${r.consentText}"`,
    `Received: ${when}`,
    "",
    "Nothing is published until you approve it. Each link asks you to confirm, works once and expires in 7 days.",
    `Approve: ${approve}`,
    `Reject: ${decline}`,
    "",
    "BiTechTeam · Driven by Innovation. Built for Growth.",
  ].join("\n");

  return {
    from: env.ENQUIRY_FROM!,
    to: env.ENQUIRY_TO || CONTACT_EMAIL,
    subject: oneLine(`New review (${r.rating}★) from ${r.name}: approve or reject`),
    html: layout({ title: "New website review", preheader: oneLine(`${r.rating}/5 · ${r.text}`, 120), base, body, footerNote: "Sent to the BiTechTeam team because a review was left on the website." }),
    text,
  };
}

/** A small, self-contained branded page (no external CSS or scripts). `body` is trusted HTML built by the caller. */
export function moderationPage(o: { title: string; heading: string; body: string }): string {
  return `<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><title>${esc(o.title)} | BiTechTeam</title>
<style>
:root{color-scheme:light dark}
*{box-sizing:border-box}
body{margin:0;font:16px/1.55 ${FONT};color:${C.ink};background:${C.page}}
header{background:${C.band};color:${C.white};padding:18px 16px;text-align:center}
header p{margin:6px 0 0;color:${C.accent};font-size:13px}
header strong{font-size:20px;letter-spacing:.2px}
main{max-width:640px;margin:24px auto;padding:0 16px}
h1{font-size:24px;line-height:1.25;margin:0 0 16px}
.card{background:${C.white};border:1px solid ${C.line};border-radius:10px;padding:18px;margin:0 0 16px}
.stars{color:${C.brand};font-size:20px;letter-spacing:2px;margin:0 0 8px}
blockquote{margin:0 0 10px;padding:12px 14px;background:${C.tint};border-left:4px solid ${C.brand};border-radius:0 6px 6px 0}
.who{margin:0;color:${C.label}}
a{color:${C.brand};font-weight:600}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:8px;border:1px solid ${C.brand};background:${C.brand};color:${C.white};font:700 16px ${FONT};cursor:pointer}
.btn:hover{background:${C.brandHover}}
.btn-s{background:${C.white};color:${C.brand}}
.btn-s:hover{background:${C.tint}}
.btn:focus-visible{outline:3px solid ${C.accent};outline-offset:2px}
@media (prefers-color-scheme:dark){body{background:${C.dPage};color:${C.dInk}}.card{background:${C.dCard};border-color:${C.dLine}}blockquote{background:${C.dBlock};border-left-color:${C.accent}}.stars,a{color:${C.accent}}.who{color:${C.dLabel}}.btn-s{background:transparent;color:${C.accent};border-color:${C.accent}}}
</style></head><body><header><strong>BiTechTeam</strong><p>Driven by Innovation. Built for Growth.</p></header><main><h1>${esc(o.heading)}</h1>${o.body}</main></body></html>`;
}
