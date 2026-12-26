// Client logos. EMPTY until real ones (with the client's permission) are
// supplied: never invent names or logos. Client REVIEWS are not kept here:
// they come only from approved, consented reviews in the database, read at
// build time (src/lib/reviews/published.ts). Never seed sample reviews.
// The Marquee component renders nothing while these lists are empty.
export type MarqueeItem =
  | { kind: "text"; text: string }
  | { kind: "logo"; src: string; alt: string; width: number; height: number; href?: string };

export const CLIENT_LOGOS: MarqueeItem[] = [];
