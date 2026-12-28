// The two enquiry emails: the team notification and the visitor's auto-reply.
// Table layout, inline CSS, 600px max, light + dark mode, bulletproof buttons
// (VML for Outlook), system fonts, plain-text twins. Every value that came from
// the form goes through esc() (HTML) or encodeURIComponent (URLs).
// Colours are BiTechTeam's blue family and greys only: no yellow/amber.
import {
  BUDGETS,
  BUSINESS_CATEGORIES,
  DURATIONS,
  ENQUIRY_TYPES,
  PACKAGES,
  SERVICES,
  STAGES,
  CONTACT_METHODS,
  START_SERVICES,
  START_STAGES,
  START_TAG,
  labelOf,
  type Enquiry,
  type StartEnquiry,
} from "./schema.js";
import { EMAIL_COLOR } from "../../styles/tokens.js";

export const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
/** Used until PUBLIC_SITE_URL is set. Switch to https://www.bitechteam.org once the domain moves. */
export const DEFAULT_SITE_URL = "https://bitechteam-website.vercel.app";
export const SLOGAN = "Driven by Innovation. Built for Growth.";
export const COMPANY_LINE = "BiTechTeam Limited · RC 9131260 · Lagos State, Nigeria";
export const OUR_PHONE = { display: "+234 916 447 1594", tel: "+2349164471594", wa: "https://wa.me/2349164471594" };
export const REPLY_SUBJECT = "Re: your enquiry to BiTechTeam";

export const EMAIL_SOCIALS = [
  { label: "LinkedIn", icon: "linkedin", href: "https://www.linkedin.com/company/bitechteam-limited/" },
  { label: "X", icon: "x", href: "https://x.com/bitechteam_" },
  { label: "Instagram", icon: "instagram", href: "https://www.instagram.com/bitechteam" },
  { label: "Facebook", icon: "facebook", href: "https://www.facebook.com/bitechteam" },
  { label: "TikTok", icon: "tiktok", href: "https://www.tiktok.com/@bitechteam" },
] as const;

/** Email palette (blue family + greys), from the literal colour mirror. */
const C = EMAIL_COLOR;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type EmailEnv = { ENQUIRY_FROM?: string; ENQUIRY_TO?: string; PUBLIC_SITE_URL?: string };
export type Email = { from: string; to: string; replyTo: string; subject: string; html: string; text: string };

// ---------------------------------------------------------------------------
// Helpers

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const esc = escapeHtml;
/** Escaped, with line breaks kept. */
const escBr = (s: string) => esc(s).replace(/\r\n|\r|\n/g, "<br>");

/** Header-safe single line (subjects): no line breaks, trimmed length. */
export const oneLine = (s: string, max = 90) => s.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);

/** Absolute site base (no trailing slash) from PUBLIC_SITE_URL, or the default. */
export function siteUrl(env: EmailEnv): string {
  const v = (env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v : DEFAULT_SITE_URL;
}

/** "Fri 25 Dec 2026, 6:41 pm WAT" (Africa/Lagos is UTC+1 all year). */
export function lagosTime(ms: number): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Lagos",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${String(parts.dayPeriod).toLowerCase()} WAT`;
}

export type Priority = { label: string; bg: string; fg: string; border: string };
/** Chip from the budget band: blue family for real budgets, grey when not set. */
export function priorityOf(budget: string): Priority {
  switch (budget) {
    case "3m-plus":
      return { label: "High budget", bg: C.brand, fg: C.white, border: C.brand };
    case "1m-3m":
      return { label: "Medium budget", bg: C.accent, fg: C.band, border: C.accent };
    case "300k-1m":
    case "under-300k":
      return { label: "Standard budget", bg: C.tint, fg: C.brand, border: C.accent };
    default:
      return { label: "Budget not set", bg: C.greyBg, fg: C.label, border: C.line };
  }
}

/**
 * Digits for wa.me / tel: (international, no "+"), or null when the number
 * can't be a real one. Nigerian local numbers (0803…) become 234803….
 */
export function whatsappNumber(phone: string): string | null {
  const raw = (phone ?? "").trim();
  if (!raw || /[^\d\s()+.\-]/.test(raw)) return null;
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) {
    /* already international */
  } else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("234")) {
    /* Nigerian, no plus */
  } else if (d.length === 11 && d.startsWith("0")) d = `234${d.slice(1)}`;
  else if (d.length === 10 && /^[789]/.test(d)) d = `234${d}`;
  else return null;
  if (d.startsWith("2340")) d = `234${d.slice(4)}`; // +234 0803… typed with the trunk 0
  if (d.startsWith("234") && d.length !== 13) return null;
  return d.length >= 8 && d.length <= 15 && !d.startsWith("0") ? d : null;
}

const mailtoReply = (email: string) => `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(REPLY_SUBJECT)}`;

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

// ---------------------------------------------------------------------------
// Building blocks

/** Bulletproof button: VML roundrect for Outlook, padded <a> everywhere else. */
function button(href: string, text: string, kind: "primary" | "secondary", width = 200): string {
  const primary = kind === "primary";
  const bg = primary ? C.brand : C.white;
  const fg = primary ? C.white : C.brand;
  const h = esc(href);
  return `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${h}" style="height:44px;v-text-anchor:middle;width:${width}px;" arcsize="14%" strokecolor="${C.brand}" strokeweight="1px" fillcolor="${bg}"><w:anchorlock/><center style="color:${fg};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${esc(text)}</center></v:roundrect><![endif]--><!--[if !mso]><!-- --><a href="${h}" class="${primary ? "btn-p" : "btn-s"}" style="display:inline-block;background-color:${bg};color:${fg};border:1px solid ${C.brand};border-radius:6px;font-family:${FONT};font-size:15px;font-weight:700;line-height:20px;padding:11px 20px;text-decoration:none;mso-hide:all;" target="_blank" rel="noopener">${esc(text)}</a><!--<![endif]-->`;
}

const card = (inner: string, extraStyle = "") =>
  `<tr><td style="padding:0 16px 16px 16px;" class="px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" style="background-color:${C.white};border:1px solid ${C.line};border-radius:10px;${extraStyle}"><tr><td style="padding:24px;" class="card-pad">${inner}</td></tr></table></td></tr>`;

const h2 = (text: string) =>
  `<h2 class="t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:17px;line-height:24px;font-weight:700;color:${C.ink};">${esc(text)}</h2>`;

const p = (html: string, style = "") =>
  `<p class="t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:15px;line-height:23px;color:${C.ink};${style}">${html}</p>`;

/** Two-column label/value rows; stack on phones via .stack. Values are already-escaped HTML. */
function detailRows(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows
    .map(
      ([k, v], i) =>
        `<tr><td class="stack t-label row-l" valign="top" width="38%" style="width:38%;padding:10px 12px 10px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">${esc(k)}</td><td class="stack t-ink row-v" valign="top" style="padding:10px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${C.ink};word-break:break-word;">${v}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Highlighted quote block for the project description (line breaks kept). */
const quoteBlock = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="quote t-ink" style="background-color:${C.tint};border-left:4px solid ${C.brand};border-radius:0 6px 6px 0;padding:16px 18px;font-family:${FONT};font-size:15px;line-height:23px;color:${C.ink};word-break:break-word;">${html}</td></tr></table>`;

const link = (href: string, text: string) =>
  `<a href="${esc(href)}" class="t-link" style="color:${C.brand};text-decoration:underline;" target="_blank" rel="noopener">${text}</a>`;

function header(base: string): string {
  return `<tr><td class="band" bgcolor="${C.band}" style="background-color:${C.band};padding:28px 24px 24px 24px;border-radius:10px 10px 0 0;text-align:center;">
<a href="${esc(base)}" target="_blank" rel="noopener" style="text-decoration:none;color:${C.white};"><img src="${esc(base)}/email/bitechteam-logo-white.png" width="120" height="82" alt="BiTechTeam" style="display:block;margin:0 auto;width:120px;height:82px;border:0;outline:none;color:${C.white};font-family:${FONT};font-size:22px;font-weight:700;"></a>
<p style="margin:14px 0 0 0;font-family:${FONT};font-size:13px;line-height:18px;letter-spacing:0.3px;color:${C.accent};">${esc(SLOGAN)}</p>
</td></tr>
<tr><td height="16" style="height:16px;line-height:16px;font-size:0;">&nbsp;</td></tr>`;
}

function footer(base: string, note: string): string {
  const host = base.replace(/^https?:\/\//, "");
  const icons = EMAIL_SOCIALS.map(
    (s) =>
      `<td style="padding:0 6px;"><a href="${s.href}" target="_blank" rel="noopener" style="text-decoration:none;color:${C.accent};"><img src="${esc(base)}/email/icons/${s.icon}.png" width="24" height="24" alt="${s.label}" style="display:block;width:24px;height:24px;border:0;color:${C.accent};font-family:${FONT};font-size:12px;"></a></td>`,
  ).join("");
  return `<tr><td class="band" bgcolor="${C.band}" style="background-color:${C.band};padding:24px;border-radius:0 0 10px 10px;text-align:center;">
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${icons}</tr></table>
<p style="margin:16px 0 4px 0;font-family:${FONT};font-size:14px;line-height:20px;"><a href="${esc(base)}" target="_blank" rel="noopener" style="color:${C.white};font-weight:700;text-decoration:underline;">${esc(host)}</a></p>
<p style="margin:0 0 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.accent};">${esc(COMPANY_LINE)}</p>
<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.accent};">${note}</p>
</td></tr>`;
}

const DARK_CSS = `
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
img{-ms-interpolation-mode:bicubic;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
@media only screen and (max-width:480px){
  .wrap{width:100%!important;}
  .px{padding-left:8px!important;padding-right:8px!important;}
  .card-pad{padding:18px!important;}
  .stack{display:block!important;width:100%!important;box-sizing:border-box;}
  .row-l{padding:10px 0 0 0!important;}
  .row-v{padding:2px 0 10px 0!important;border-top:0!important;}
  .btn-cell{display:block!important;width:100%!important;padding:0 0 10px 0!important;}
  .btn-cell a{display:block!important;text-align:center!important;}
  .title{font-size:20px!important;line-height:27px!important;}
}
@media (prefers-color-scheme:dark){
  .page{background-color:${C.dPage}!important;}
  .card{background-color:${C.dCard}!important;border-color:${C.dLine}!important;}
  .t-ink{color:${C.dInk}!important;}
  .t-label{color:${C.dLabel}!important;}
  .t-link{color:${C.accent}!important;}
  .row-l,.row-v{border-color:${C.dLine}!important;}
  .quote{background-color:${C.dBlock}!important;border-left-color:${C.accent}!important;color:${C.dInk}!important;}
  .btn-s{background-color:transparent!important;color:${C.accent}!important;border-color:${C.accent}!important;}
  .btn-p{background-color:${C.accent}!important;color:${C.band}!important;border-color:${C.accent}!important;}
}
[data-ogsc] .card{background-color:${C.dCard}!important;}
[data-ogsc] .t-ink{color:${C.dInk}!important;}
[data-ogsc] .t-label{color:${C.dLabel}!important;}
[data-ogsc] .t-link{color:${C.accent}!important;}
[data-ogsc] .quote{background-color:${C.dBlock}!important;color:${C.dInk}!important;}
`;

function layout(opts: { title: string; preheader: string; base: string; body: string; footerNote: string }): string {
  const pad = "&#847;&zwnj;&nbsp;".repeat(40);
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(opts.title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td,a,p,h2{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>${DARK_CSS}</style>
</head>
<body class="page" style="margin:0;padding:0;width:100%;background-color:${C.page};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${esc(opts.preheader)}${pad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="page" style="background-color:${C.page};">
<tr><td align="center" style="padding:24px 8px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="wrap" style="width:100%;max-width:600px;margin:0 auto;">
${header(opts.base)}
${opts.body}
${footer(opts.base, opts.footerNote)}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Content

/** Label/value pairs (plain strings) for the details card and plain text. */
function detailPairs(e: Enquiry): [string, string][] {
  const rows: [string, string][] = [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone / WhatsApp", e.phone],
    ["Business category", e.category && labelOf(BUSINESS_CATEGORIES, e.category)],
    ["Service", e.service && labelOf(SERVICES, e.service)],
    ["Package", e.package && labelOf(PACKAGES, e.package)],
    ["Business stage", e.stage && labelOf(STAGES, e.stage)],
    ["Business idea", e.idea],
    ["Budget", e.budget ? labelOf(BUDGETS, e.budget) : "Not given"],
    ["Project duration", e.duration && labelOf(DURATIONS, e.duration)],
  ];
  return rows.filter(([, v]) => v);
}

const textBlock = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join("\n");

export function teamEmail(e: Enquiry, env: EmailEnv, sourcePage: string, now: number = Date.now()): Email {
  const base = siteUrl(env);
  const type = labelOf(ENQUIRY_TYPES, e.type);
  const when = lagosTime(now);
  const chip = priorityOf(e.budget);
  const wa = whatsappNumber(e.phone);
  const sourceUrl = sourcePage ? `${base}${sourcePage.split("/").map(encodeURIComponent).join("/")}` : "";
  const consent = e.consent ? "Yes, agreed to be contacted about this enquiry" : "No";

  const htmlValue = (k: string, v: string): string => {
    if (k === "Email") return link(mailtoReply(e.email), esc(v));
    if (k === "Phone / WhatsApp") return wa ? link(`tel:+${wa}`, esc(v)) : esc(v);
    if (k === "Business idea") return escBr(v);
    return esc(v);
  };
  const rows: [string, string][] = detailPairs(e).map(([k, v]) => [k, htmlValue(k, v)]);
  if (sourcePage) rows.push(["Source page", link(sourceUrl, esc(sourcePage))]);
  rows.push(["Consent", esc(consent)]);

  const buttons = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;"><tr>
<td class="btn-cell" style="padding:0 10px 0 0;">${button(mailtoReply(e.email), "Reply by email", "primary", 180)}</td>
${wa ? `<td class="btn-cell" style="padding:0;">${button(`https://wa.me/${wa}`, "WhatsApp them", "secondary", 180)}</td>` : ""}
</tr></table>`;

  const titleCard = card(
    `<p class="t-label" style="margin:0 0 6px 0;font-family:${FONT};font-size:12px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;font-weight:700;color:${C.label};">Website enquiry</p>
<h1 class="t-ink title" style="margin:0 0 8px 0;font-family:${FONT};font-size:22px;line-height:30px;font-weight:800;color:${C.ink};">New enquiry: ${esc(type)}</h1>
<p class="t-label" style="margin:0 0 14px 0;font-family:${FONT};font-size:14px;line-height:20px;color:${C.label};">Received ${esc(when)}</p>
<span style="display:inline-block;background-color:${chip.bg};color:${chip.fg};border:1px solid ${chip.border};border-radius:999px;padding:4px 12px;font-family:${FONT};font-size:13px;line-height:18px;font-weight:700;">${esc(chip.label)}</span>
${buttons}`,
  );

  const body = [
    titleCard,
    card(`${h2("Contact details")}${detailRows(rows)}`),
    card(`${h2("Project description")}${quoteBlock(escBr(e.message))}
<p class="t-label" style="margin:14px 0 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${C.label};">Replying to this email goes straight to ${esc(e.email)}.</p>`),
  ].join("\n");

  const textRows = detailPairs(e);
  if (sourcePage) textRows.push(["Source page", sourceUrl]);
  textRows.push(["Consent", consent]);

  const text = [
    `New enquiry: ${type}`,
    `Received ${when}`,
    `Priority: ${chip.label}`,
    "",
    textBlock(textRows),
    "",
    "Project description:",
    e.message,
    "",
    `Reply by email: just reply to this message (it goes to ${e.email}).`,
    ...(wa ? [`WhatsApp them: https://wa.me/${wa}`, `Call: +${wa}`] : []),
    "",
    "--",
    COMPANY_LINE,
    base,
  ].join("\n");

  return {
    from: env.ENQUIRY_FROM!,
    to: env.ENQUIRY_TO || CONTACT_EMAIL,
    replyTo: e.email,
    subject: oneLine(`New enquiry: ${type} from ${oneLine(e.name, 60)}`, 120),
    html: layout({
      title: `New enquiry: ${type}`,
      preheader: oneLine(`${e.name} · ${chip.label} · ${truncate(e.message, 90)}`, 140),
      base,
      body,
      footerNote: "Sent by the enquiry form on the BiTechTeam website.",
    }),
    text,
  };
}

export function autoReply(e: Enquiry, env: EmailEnv): Email {
  const base = siteUrl(env);
  const first = firstName(e.name);
  const type = labelOf(ENQUIRY_TYPES, e.type);
  const summary: [string, string][] = [
    ["Enquiry type", type],
    ["Service", e.service && labelOf(SERVICES, e.service)],
    ["Budget", e.budget && labelOf(BUDGETS, e.budget)],
  ].filter(([, v]) => v) as [string, string][];
  const desc = truncate(e.message.trim(), 300);

  const contactRows: [string, string][] = [
    ["Phone", link(`tel:${OUR_PHONE.tel}`, esc(OUR_PHONE.display))],
    ["WhatsApp", link(OUR_PHONE.wa, esc(OUR_PHONE.display))],
    ["Email", link(`mailto:${CONTACT_EMAIL}`, esc(CONTACT_EMAIL))],
  ];

  const body = [
    card(
      `<h1 class="t-ink title" style="margin:0 0 12px 0;font-family:${FONT};font-size:22px;line-height:30px;font-weight:800;color:${C.ink};">Thanks ${esc(first)}, we've received your enquiry</h1>
${p("Thank you for contacting BiTechTeam. Here is a short summary of what you sent us.")}
${detailRows(summary.map(([k, v]) => [k, esc(v)]))}
<p class="t-label" style="margin:12px 0 8px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">Your message</p>
${quoteBlock(escBr(desc))}`,
    ),
    card(
      `${h2("What happens next")}
${p("A member of the BiTechTeam team will review your enquiry and get back to you by email or phone.")}
${p("Need to add something? Just reply to this email, or reach us directly:", "margin-bottom:8px;")}
${detailRows(contactRows)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>
<td class="btn-cell" style="padding:0 10px 0 0;">${button(OUR_PHONE.wa, "Chat on WhatsApp", "primary", 190)}</td>
<td class="btn-cell" style="padding:0;">${button(base, "Visit our website", "secondary", 190)}</td>
</tr></table>`,
    ),
  ].join("\n");

  const text = [
    `Thanks ${first}, we've received your enquiry`,
    "",
    "Thank you for contacting BiTechTeam. Here is a short summary of what you sent us:",
    "",
    textBlock(summary),
    "Your message:",
    desc,
    "",
    "What happens next",
    "A member of the BiTechTeam team will review your enquiry and get back to you by email or phone.",
    "",
    "Need to add something? Just reply to this email, or reach us directly:",
    `Phone: ${OUR_PHONE.display}`,
    `WhatsApp: ${OUR_PHONE.wa}`,
    `Email: ${CONTACT_EMAIL}`,
    `Website: ${base}`,
    "",
    "Follow us:",
    ...EMAIL_SOCIALS.map((s) => `${s.label}: ${s.href}`),
    "",
    "--",
    COMPANY_LINE,
    "You received this email because you submitted the enquiry form on the BiTechTeam website.",
  ].join("\n");

  return {
    from: env.ENQUIRY_FROM!,
    to: e.email,
    replyTo: CONTACT_EMAIL,
    subject: "We've received your enquiry — BiTechTeam",
    html: layout({
      title: "We've received your enquiry",
      preheader: `Thanks ${first}. A member of the BiTechTeam team will review your enquiry and get back to you.`,
      base,
      body,
      footerNote: "You received this email because you submitted the enquiry form on the BiTechTeam website.",
    }),
    text,
  };
}

// ---------------------------------------------------------------------------
// Start a Business enquiry (/start-a-business): the same branded layout.
// Team email: Reply-To is the visitor. Auto-reply: Reply-To is the company
// inbox. Neither says registration has started or a service was bought.

const servicesText = (e: StartEnquiry) => e.services.map((v) => labelOf(START_SERVICES, v)).join(", ");

/** "12 March 2027" from YYYY-MM-DD (no time zone shift). */
export function friendlyDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return d;
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

function startPairs(e: StartEnquiry): [string, string][] {
  const rows: [string, string][] = [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone / WhatsApp", e.phone],
    ["Preferred contact", labelOf(CONTACT_METHODS, e.contactMethod)],
    ["Business stage", labelOf(START_STAGES, e.stage)],
    ["Business name", e.businessName || "Not chosen yet"],
    ["Business type / industry", e.industry],
    ["Help needed", servicesText(e)],
    ["Budget range", e.budget || "Not given"],
    ["Target launch date", e.launchDate ? friendlyDate(e.launchDate) : "Not given"],
  ];
  return rows.filter(([, v]) => v);
}

const TEAM_NEXT =
  "Assign an owner in the admin leads inbox and set the status. Any partner handoff (CAC registration, domain or hosting) is manual: record it in the enquiry notes.";

export function startTeamEmail(e: StartEnquiry, env: EmailEnv, sourcePage: string, now: number = Date.now()): Email {
  const base = siteUrl(env);
  const when = lagosTime(now);
  const wa = whatsappNumber(e.phone);
  const sourceUrl = sourcePage ? `${base}${sourcePage.split("/").map(encodeURIComponent).join("/")}` : "";
  const consent = e.consent ? "Yes, agreed to be contacted about this enquiry" : "No";
  const stage = labelOf(START_STAGES, e.stage);

  const htmlValue = (k: string, v: string): string => {
    if (k === "Email") return link(mailtoReply(e.email), esc(v));
    if (k === "Phone / WhatsApp") return wa ? link(`tel:+${wa}`, esc(v)) : esc(v);
    return esc(v);
  };
  const rows: [string, string][] = startPairs(e).map(([k, v]) => [k, htmlValue(k, v)]);
  if (sourcePage) rows.push(["Source page", link(sourceUrl, esc(sourcePage))]);
  rows.push(["Received", esc(when)]);
  rows.push(["Consent", esc(consent)]);

  const buttons = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;"><tr>
<td class="btn-cell" style="padding:0 10px 0 0;">${button(mailtoReply(e.email), "Reply by email", "primary", 180)}</td>
${wa ? `<td class="btn-cell" style="padding:0;">${button(`https://wa.me/${wa}`, "WhatsApp them", "secondary", 180)}</td>` : ""}
</tr></table>`;

  const pill = (text: string, bg: string, fg: string, border: string) =>
    `<span style="display:inline-block;background-color:${bg};color:${fg};border:1px solid ${border};border-radius:999px;padding:4px 12px;margin:0 6px 6px 0;font-family:${FONT};font-size:13px;line-height:18px;font-weight:700;">${esc(text)}</span>`;

  const titleCard = card(
    `<p class="t-label" style="margin:0 0 6px 0;font-family:${FONT};font-size:12px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;font-weight:700;color:${C.label};">Website enquiry</p>
<h1 class="t-ink title" style="margin:0 0 8px 0;font-family:${FONT};font-size:22px;line-height:30px;font-weight:800;color:${C.ink};">New business setup enquiry</h1>
<p class="t-label" style="margin:0 0 14px 0;font-family:${FONT};font-size:14px;line-height:20px;color:${C.label};">Received ${esc(when)}</p>
${pill(START_TAG, C.brand, C.white, C.brand)}${pill(stage, C.tint, C.brand, C.accent)}
${buttons}`,
  );

  const extra = e.message
    ? `<p class="t-label" style="margin:14px 0 8px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">Additional details</p>${quoteBlock(escBr(e.message))}`
    : "";

  const body = [
    titleCard,
    card(`${h2("Details")}${detailRows(rows)}`),
    card(`${h2("Business idea")}${quoteBlock(escBr(e.idea))}${extra}
<p class="t-label" style="margin:14px 0 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${C.label};">Replying to this email goes straight to ${esc(e.email)}.</p>`),
    card(`${h2("Next step for the team")}${p(esc(TEAM_NEXT), "margin:0;font-size:14px;line-height:21px;")}`),
  ].join("\n");

  const textRows = startPairs(e);
  if (sourcePage) textRows.push(["Source page", sourceUrl]);
  textRows.push(["Received", when]);
  textRows.push(["Consent", consent]);

  const text = [
    "New business setup enquiry",
    `Tag: ${START_TAG}`,
    "",
    textBlock(textRows),
    "",
    "Business idea:",
    e.idea,
    ...(e.message ? ["", "Additional details:", e.message] : []),
    "",
    `Next step: ${TEAM_NEXT}`,
    "",
    `Reply by email: just reply to this message (it goes to ${e.email}).`,
    ...(wa ? [`WhatsApp them: https://wa.me/${wa}`, `Call: +${wa}`] : []),
    "",
    "--",
    COMPANY_LINE,
    base,
  ].join("\n");

  return {
    from: env.ENQUIRY_FROM!,
    to: env.ENQUIRY_TO || CONTACT_EMAIL,
    replyTo: e.email,
    subject: oneLine(`New enquiry: ${START_TAG} from ${oneLine(e.name, 60)} (${stage})`, 120),
    html: layout({
      title: "New business setup enquiry",
      preheader: oneLine(`${e.name} · ${stage} · ${servicesText(e)}`, 140),
      base,
      body,
      footerNote: "Sent by the Start a Business form on the BiTechTeam website.",
    }),
    text,
  };
}

const START_NEXT =
  "Our team will review your enquiry and contact you to discuss your business and the next steps. Nothing has been registered or purchased yet: before any work begins we explain the scope, costs and any partner-led steps, and you approve them.";

export function startAutoReply(e: StartEnquiry, env: EmailEnv): Email {
  const base = siteUrl(env);
  const first = firstName(e.name);
  const summary: [string, string][] = [
    ["Enquiry", "Business setup (Start a Business)"],
    ["Business stage", labelOf(START_STAGES, e.stage)],
    ["Help needed", servicesText(e)],
    ["Preferred contact", labelOf(CONTACT_METHODS, e.contactMethod)],
  ];
  const desc = truncate(e.idea.trim(), 300);
  const contactRows: [string, string][] = [
    ["Phone", link(`tel:${OUR_PHONE.tel}`, esc(OUR_PHONE.display))],
    ["WhatsApp", link(OUR_PHONE.wa, esc(OUR_PHONE.display))],
    ["Email", link(`mailto:${CONTACT_EMAIL}`, esc(CONTACT_EMAIL))],
  ];

  const body = [
    card(
      `<h1 class="t-ink title" style="margin:0 0 12px 0;font-family:${FONT};font-size:22px;line-height:30px;font-weight:800;color:${C.ink};">Thanks ${esc(first)}, we've received your business setup enquiry</h1>
${p("Thank you for starting with BiTechTeam. Here is a short summary of what you sent us.")}
${detailRows(summary.map(([k, v]) => [k, esc(v)]))}
<p class="t-label" style="margin:12px 0 8px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">Your business idea</p>
${quoteBlock(escBr(desc))}`,
    ),
    card(
      `${h2("What happens next")}
${p(esc(START_NEXT))}
${p("Need to add something? Just reply to this email, or reach us directly:", "margin-bottom:8px;")}
${detailRows(contactRows)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>
<td class="btn-cell" style="padding:0 10px 0 0;">${button(OUR_PHONE.wa, "Chat on WhatsApp", "primary", 190)}</td>
<td class="btn-cell" style="padding:0;">${button(base, "Visit our website", "secondary", 190)}</td>
</tr></table>`,
    ),
  ].join("\n");

  const text = [
    `Thanks ${first}, we've received your business setup enquiry`,
    "",
    "Thank you for starting with BiTechTeam. Here is a short summary of what you sent us:",
    "",
    textBlock(summary),
    "Your business idea:",
    desc,
    "",
    "What happens next",
    START_NEXT,
    "",
    "Need to add something? Just reply to this email, or reach us directly:",
    `Phone: ${OUR_PHONE.display}`,
    `WhatsApp: ${OUR_PHONE.wa}`,
    `Email: ${CONTACT_EMAIL}`,
    `Website: ${base}`,
    "",
    "Follow us:",
    ...EMAIL_SOCIALS.map((s) => `${s.label}: ${s.href}`),
    "",
    "--",
    COMPANY_LINE,
    "You received this email because you submitted the Start a Business form on the BiTechTeam website.",
  ].join("\n");

  return {
    from: env.ENQUIRY_FROM!,
    to: e.email,
    replyTo: CONTACT_EMAIL,
    subject: "We've received your business setup enquiry — BiTechTeam",
    html: layout({
      title: "We've received your business setup enquiry",
      preheader: `Thanks ${first}. Our team will review your enquiry and contact you about the next steps.`,
      base,
      body,
      footerNote: "You received this email because you submitted the Start a Business form on the BiTechTeam website.",
    }),
    text,
  };
}
