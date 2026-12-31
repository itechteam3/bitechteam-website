// Newsletter sign-up words (footer module, Figma "Newsletter signup + confirmation").
import { CONSENT_TEXT } from "../lib/newsletter/consent";

export const NEWSLETTER = {
  heading: "Useful ideas, delivered occasionally.",
  lead: "Product updates, practical business guides and new resources from BiTechTeam.",
  emailLabel: "Email address",
  emailPlaceholder: "you@example.com",
  consent: CONSENT_TEXT,
  submit: "Subscribe",
  pill: "Double opt in",
  sent: {
    heading: "Check your inbox.",
    body: "We've sent a confirmation link to {email}. Confirm your subscription to complete sign up.",
    note: "No updates are sent until the address is confirmed. Every message includes an unsubscribe link.",
  },
};
