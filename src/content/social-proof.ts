// Testimonials and client logos. EMPTY until real, approved ones (with the
// client's permission) are supplied: never invent quotes, names or logos.
// The Marquee component renders nothing while these lists are empty.
export type MarqueeItem =
  | { kind: "text"; text: string }
  | { kind: "quote"; quote: string; name: string; role?: string }
  | { kind: "logo"; src: string; alt: string; width: number; height: number; href?: string };

export const TESTIMONIALS: MarqueeItem[] = [];
export const CLIENT_LOGOS: MarqueeItem[] = [];
