// Newsletter emails: the double opt-in confirmation and the welcome email.
// Same branded templates as the enquiry and review emails (src/lib/email/layout.ts).
// Every newsletter email carries an unsubscribe link (in the body and footer)
// plus List-Unsubscribe and List-Unsubscribe-Post (RFC 8058 one-click) headers.
import { CONTACT_EMAIL, buttonRow, button, card, eyebrow, layout, link, muted, p, siteUrl, title, type Email } from "../email/layout.js";

export type NewsletterEmail = Email & { headers: Record<string, string> };
export type MailEnv = { ENQUIRY_FROM?: string; PUBLIC_SITE_URL?: string };

export const confirmUrl = (env: MailEnv, token: string) => `${siteUrl(env)}/api/newsletter-confirm?token=${encodeURIComponent(token)}`;
export const unsubscribeUrl = (env: MailEnv, token: string) => `${siteUrl(env)}/api/newsletter-unsubscribe?token=${encodeURIComponent(token)}`;

const unsubHeaders = (url: string) => ({ "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
const footerNote = (unsub: string) => `You get this email because this address was entered in the newsletter form on the BiTechTeam website. ${link(unsub, "Unsubscribe")} at any time.`;

export function confirmationEmail(to: string, confirm: string, unsub: string, env: MailEnv): NewsletterEmail {
  const base = siteUrl(env);
  const body = card(
    `${eyebrow("Newsletter")}${title("Confirm your subscription")}${p("Please confirm that you want BiTechTeam's occasional emails: product updates, practical business guides and new resources.")}${p("Nothing is sent until you confirm. The link works for 48 hours.")}${buttonRow([button(confirm, "Confirm subscription", "primary", 220)])}<div style="height:16px;line-height:16px;font-size:0;">&nbsp;</div>${muted(`Didn't ask for this? Ignore this email and you won't hear from us, or ${link(unsub, "unsubscribe")} now.`)}`,
  );
  const text = [
    "Confirm your BiTechTeam newsletter subscription",
    "",
    "Please confirm that you want BiTechTeam's occasional emails: product updates, practical business guides and new resources.",
    "Nothing is sent until you confirm. The link works for 48 hours.",
    "",
    `Confirm: ${confirm}`,
    "",
    `Didn't ask for this? Ignore this email, or unsubscribe: ${unsub}`,
    `Questions: ${CONTACT_EMAIL}`,
  ].join("\n");
  return {
    from: env.ENQUIRY_FROM!,
    to,
    subject: "Confirm your BiTechTeam newsletter subscription",
    html: layout({ title: "Confirm your subscription", preheader: "One click to confirm. Nothing is sent until you do.", base, body, footerNote: footerNote(unsub) }),
    text,
    headers: unsubHeaders(unsub),
  };
}

export function welcomeEmail(to: string, unsub: string, env: MailEnv): NewsletterEmail {
  const base = siteUrl(env);
  const body = card(
    `${eyebrow("Newsletter")}${title("You're subscribed")}${p("Thanks for confirming. We'll email you now and then with product updates, practical business guides and new resources from BiTechTeam.")}${p(`Changed your mind? ${link(unsub, "Unsubscribe")} with one click. Every email we send includes this link.`)}${buttonRow([button(base, "Visit the website", "secondary", 200)])}`,
  );
  const text = [
    "You're subscribed to the BiTechTeam newsletter",
    "",
    "Thanks for confirming. We'll email you now and then with product updates, practical business guides and new resources from BiTechTeam.",
    "",
    `Unsubscribe with one click: ${unsub}`,
    base,
  ].join("\n");
  return {
    from: env.ENQUIRY_FROM!,
    to,
    subject: "You're subscribed to the BiTechTeam newsletter",
    html: layout({ title: "You're subscribed", preheader: "Thanks for confirming your subscription.", base, body, footerNote: footerNote(unsub) }),
    text,
    headers: unsubHeaders(unsub),
  };
}
