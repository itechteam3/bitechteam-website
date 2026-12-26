// The few colours that must be literal values outside CSS: HTML emails (no
// CSS variables in mail clients) and <meta name="theme-color">. They mirror
// the @theme tokens in src/styles/global.css; a test keeps them equal.
export const COLOR = {
  brand: "#0c4a6e",
  brandDeep: "#083a57",
  ink: "#111827",
  muted: "#4b5563",
} as const;

// Enquiry email palette (src/lib/enquiry/email.ts): blue family + greys only.
// brand/band/tint/accent mirror the theme (a test keeps them equal); the d*
// values are the dark-mode surfaces for mail clients that honour prefers-color-scheme.
export const EMAIL_COLOR = {
  band: "#083A57",
  brand: "#0C4A6E",
  tint: "#E3EAEE",
  accent: "#9CC7DE",
  ink: "#111827",
  label: "#4B5563",
  line: "#D5DEE4",
  page: "#EEF2F5",
  white: "#FFFFFF",
  greyBg: "#F3F4F6",
  // dark mode
  dPage: "#0B1620",
  dCard: "#122230",
  dInk: "#E5E7EB",
  dLabel: "#9CA3AF",
  dLine: "#24384A",
  dBlock: "#0F2D40",
} as const;

/** Button hover on the moderation pages (theme brand-hover). */
export const EMAIL_COLOR_HOVER = "#075985";
