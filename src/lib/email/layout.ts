// Shared building blocks for BiTechTeam's HTML emails: the brand header
// (#083A57 band, white logo PNG, slogan), the footer, cards, detail rows,
// bulletproof buttons and the light/dark CSS. Same look as the enquiry emails.
// Table layout, inline CSS, 600px max, system fonts. Every value that came
// from a visitor goes through esc() before it reaches the HTML.
// Colours are BiTechTeam's blue family and greys only: no yellow/amber.

export const CONTACT_EMAIL = "bitechteamlimited@gmail.com";
/** Used until PUBLIC_SITE_URL is set. Switch to https://www.bitechteam.org once the domain moves. */
export const DEFAULT_SITE_URL = "https://bitechteam-website.vercel.app";
export const SLOGAN = "Driven by Innovation. Built for Growth.";
export const COMPANY_LINE = "BiTechTeam Limited · RC 9131260 · Lagos State, Nigeria";

export const EMAIL_SOCIALS = [
  { label: "LinkedIn", icon: "linkedin", href: "https://www.linkedin.com/company/bitechteam-limited/" },
  { label: "X", icon: "x", href: "https://x.com/bitechteam_" },
  { label: "Instagram", icon: "instagram", href: "https://www.instagram.com/bitechteam" },
  { label: "Facebook", icon: "facebook", href: "https://www.facebook.com/bitechteam" },
  { label: "TikTok", icon: "tiktok", href: "https://www.tiktok.com/@bitechteam" },
] as const;

/** Email palette (blue family + greys). */
export const C = {
  band: "#083A57",
  brand: "#0C4A6E",
  brandHover: "#075985",
  tint: "#E3EAEE",
  accent: "#9CC7DE",
  ink: "#111827",
  label: "#4B5563",
  line: "#D5DEE4",
  page: "#EEF2F5",
  white: "#FFFFFF",
  greyBg: "#F3F4F6",
  dPage: "#0B1620",
  dCard: "#122230",
  dInk: "#E5E7EB",
  dLabel: "#9CA3AF",
  dLine: "#24384A",
  dBlock: "#0F2D40",
} as const;

export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type Email = { from: string; to: string; replyTo?: string; subject: string; html: string; text: string };

export const escapeHtml = (s: string) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const esc = escapeHtml;
/** Escaped, with line breaks kept. */
export const escBr = (s: string) => esc(s).replace(/\r\n|\r|\n/g, "<br>");
/** Header-safe single line (subjects): no line breaks, trimmed length. */
export const oneLine = (s: string, max = 90) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);

/** Absolute site base (no trailing slash) from PUBLIC_SITE_URL, or the default. */
export function siteUrl(env: { PUBLIC_SITE_URL?: string }): string {
  const v = (env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v : DEFAULT_SITE_URL;
}

/** "Fri 25 Dec 2026, 6:41 pm WAT" (Africa/Lagos is UTC+1 all year). */
export function lagosTime(ms: number): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${String(parts.dayPeriod).toLowerCase()} WAT`;
}

/** Bulletproof button: VML roundrect for Outlook, padded <a> everywhere else. */
export function button(href: string, text: string, kind: "primary" | "secondary", width = 200): string {
  const primary = kind === "primary";
  const bg = primary ? C.brand : C.white;
  const fg = primary ? C.white : C.brand;
  const h = esc(href);
  return `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${h}" style="height:44px;v-text-anchor:middle;width:${width}px;" arcsize="14%" strokecolor="${C.brand}" strokeweight="1px" fillcolor="${bg}"><w:anchorlock/><center style="color:${fg};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${esc(text)}</center></v:roundrect><![endif]--><!--[if !mso]><!-- --><a href="${h}" class="${primary ? "btn-p" : "btn-s"}" style="display:inline-block;background-color:${bg};color:${fg};border:1px solid ${C.brand};border-radius:6px;font-family:${FONT};font-size:15px;font-weight:700;line-height:20px;padding:11px 20px;text-decoration:none;mso-hide:all;" target="_blank" rel="noopener">${esc(text)}</a><!--<![endif]-->`;
}

/** A row of buttons that stack full-width on phones. */
export const buttonRow = (buttons: string[]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;"><tr>${buttons.map((b, i) => `<td class="btn-cell" style="padding:0 ${i < buttons.length - 1 ? 10 : 0}px 0 0;">${b}</td>`).join("")}</tr></table>`;

export const card = (inner: string, extraStyle = "") =>
  `<tr><td style="padding:0 16px 16px 16px;" class="px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" style="background-color:${C.white};border:1px solid ${C.line};border-radius:10px;${extraStyle}"><tr><td style="padding:24px;" class="card-pad">${inner}</td></tr></table></td></tr>`;

export const eyebrow = (text: string) =>
  `<p class="t-label" style="margin:0 0 6px 0;font-family:${FONT};font-size:12px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;font-weight:700;color:${C.label};">${esc(text)}</p>`;

export const title = (html: string) =>
  `<h1 class="t-ink title" style="margin:0 0 8px 0;font-family:${FONT};font-size:22px;line-height:30px;font-weight:800;color:${C.ink};">${html}</h1>`;

export const h2 = (text: string) =>
  `<h2 class="t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:17px;line-height:24px;font-weight:700;color:${C.ink};">${esc(text)}</h2>`;

export const p = (html: string, style = "") =>
  `<p class="t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:15px;line-height:23px;color:${C.ink};${style}">${html}</p>`;

export const muted = (html: string) =>
  `<p class="t-label" style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">${html}</p>`;

/** Two-column label/value rows; stack on phones. Values are already-escaped HTML. */
export function detailRows(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows
    .map(
      ([k, v], i) =>
        `<tr><td class="stack t-label row-l" valign="top" width="38%" style="width:38%;padding:10px 12px 10px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:13px;line-height:20px;color:${C.label};">${esc(k)}</td><td class="stack t-ink row-v" valign="top" style="padding:10px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${C.ink};word-break:break-word;">${v}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Highlighted quote block (line breaks kept). */
export const quoteBlock = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="quote t-ink" style="background-color:${C.tint};border-left:4px solid ${C.brand};border-radius:0 6px 6px 0;padding:16px 18px;font-family:${FONT};font-size:15px;line-height:23px;color:${C.ink};word-break:break-word;">${html}</td></tr></table>`;

export const link = (href: string, text: string) =>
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

const CSS = `
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
img{-ms-interpolation-mode:bicubic;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
@media only screen and (max-width:620px){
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
  .stars{color:${C.accent}!important;}
  .btn-s{background-color:transparent!important;color:${C.accent}!important;border-color:${C.accent}!important;}
  .btn-p{background-color:${C.accent}!important;color:${C.band}!important;border-color:${C.accent}!important;}
}
[data-ogsc] .card{background-color:${C.dCard}!important;}
[data-ogsc] .t-ink{color:${C.dInk}!important;}
[data-ogsc] .t-label{color:${C.dLabel}!important;}
[data-ogsc] .t-link{color:${C.accent}!important;}
[data-ogsc] .quote{background-color:${C.dBlock}!important;color:${C.dInk}!important;}
`;

/** The full email document. `body` is card() rows; `footerNote` is HTML. */
export function layout(opts: { title: string; preheader: string; base: string; body: string; footerNote: string }): string {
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
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td,a,p,h1,h2{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>${CSS}</style>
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
