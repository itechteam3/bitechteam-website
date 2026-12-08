// Shared motion settings, mirroring BiManage (src/lib/motion.ts and the
// --motion-* tokens in src/styles/theme.css on itechteam3/bimanage-frontend).
// The CSS side is src/styles/motion.css; a test keeps the two equal.
export const MOTION = {
  /** ms: press, hover. */
  fast: 150,
  /** ms: most entrances, page transition. */
  base: 220,
  /** ms: larger movements. */
  slow: 300,
  /** ms: count-up. */
  count: 600,
  /** ms between items that appear one after another. */
  stagger: 40,
  /** Never stagger more than this many items. */
  maxStagger: 8,
  /** px: how far things rise as they fade in. */
  distance: 8,
  easeOut: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  easeIn: "cubic-bezier(0.4, 0, 1, 1)",
} as const;

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export type CountFormat = { decimals?: number; prefix?: string; suffix?: string };

/** The text a count-up shows for `value` (the server renders the final value with this too). */
export function formatCount(value: number, { decimals = 0, prefix = "", suffix = "" }: CountFormat = {}): string {
  const n = value.toLocaleString("en-NG", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${prefix}${n}${suffix}`;
}
