// The few colours that must be literal values outside CSS: HTML emails (no
// CSS variables in mail clients) and <meta name="theme-color">. They mirror
// the @theme tokens in src/styles/global.css; a test keeps them equal.
export const COLOR = {
  brand: "#0c4a6e",
  brandDeep: "#083a57",
  ink: "#111827",
  muted: "#4b5563",
} as const;
