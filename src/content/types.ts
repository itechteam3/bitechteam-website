// Shared content types. The admin (a later PR) will produce data in these shapes.

/** Copy that differs between the phone and desktop designs. */
export type Text = string | { phone: string; desktop: string };

export type Card = {
  title: Text;
  body?: Text;
  /** Small label above the title (e.g. "FEATURE AREA 01"). */
  tag?: Text;
  href?: string;
};

/** A slot whose real content has not been supplied yet. */
export type Needed = { placeholder: string };

export type Section = {
  eyebrow: Text;
  heading: Text;
  lead?: Text;
};

export type Illustration = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

export const isNeeded = (v: unknown): v is Needed => typeof v === "object" && v !== null && "placeholder" in v;
export const phoneText = (t: Text) => (typeof t === "string" ? t : t.phone);
export const desktopText = (t: Text) => (typeof t === "string" ? t : t.desktop);
