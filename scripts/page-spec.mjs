// Page content specs: the contract between the website and the admin for
// "Pages" (and a product's page). A spec is DERIVED from the committed page
// content (src/content/pages.ts), so the admin's form, the admin's validation
// (bitechteam-admin server/src/cms/page-specs.json, copied from
// src/content/page-specs.json) and this build's zod check all describe exactly
// the shape the templates render.
//
// Node types:
//   { t: "s", max, ml?, empty? } plain string (ml: may contain line breaks; empty: may be "")
//   { t: "text", max }        string or { phone, desktop } (only the desktop wording is rendered)
//   { t: "href" }             link: /path, #anchor, https://, mailto: or tel:
//   { t: "enum", values }     one of the committed values (icons, ids, variants)
//   { t: "md", max }          limited markdown (legal pages), sanitised when rendered
//   { t: "b" } | { t: "n" }   boolean | number
//   { t: "list", of, min, max }
//   { t: "obj", f: { key: node }, opt: [optional keys] }
import { z } from "astro/zod";

/** Keys whose values are code identifiers, not copy: editors pick from the committed values. */
const FIXED = new Set(["id", "icon", "variant", "kind"]);
/** Keys holding legal-page markdown. */
const MARKDOWN = new Set(["markdown"]);

const maxFor = (len) => (len <= 40 ? 80 : len <= 120 ? 200 : len <= 300 ? 500 : len <= 1000 ? 1500 : 20000);
const isPair = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).sort().join() === "desktop,phone" && typeof v.phone === "string" && typeof v.desktop === "string";

/** The spec of one committed value. */
export function specOf(value, key = "") {
  if (key === "href") return { t: "href" };
  if (FIXED.has(key) && typeof value === "string") return { t: "enum", values: [value] };
  if (MARKDOWN.has(key) && typeof value === "string") return { t: "md", max: 20000 };
  if (typeof value === "string") return value.includes("\n") ? { t: "s", max: maxFor(value.length), ml: true } : { t: "s", max: maxFor(value.length) };
  if (isPair(value)) return { t: "text", max: maxFor(Math.max(value.phone.length, value.desktop.length)) };
  if (typeof value === "boolean") return { t: "b" };
  if (typeof value === "number") return { t: "n" };
  if (Array.isArray(value)) {
    if (!value.length) throw new Error(`Empty list at "${key}": committed page content can't derive an item shape from it.`);
    const of = value.map((v) => specOf(v, key)).reduce(merge);
    return { t: "list", of, min: 1, max: Math.min(30, Math.max(value.length * 2, value.length + 4)) };
  }
  if (value && typeof value === "object") {
    const f = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) f[k] = specOf(v, k);
    return { t: "obj", f, opt: [] };
  }
  throw new Error(`Unsupported value at "${key}": ${String(value)}`);
}

/** Two specs for the same position (list items): the widest spec that accepts both. */
export function merge(a, b) {
  if (a.t === b.t) {
    if (a.t === "s") return { t: "s", max: Math.max(a.max, b.max), ...(a.ml || b.ml ? { ml: true } : {}), ...(a.empty || b.empty ? { empty: true } : {}) };
    if (a.t === "text" || a.t === "md") return { ...a, max: Math.max(a.max, b.max) };
    if (a.t === "enum") return { t: "enum", values: [...new Set([...a.values, ...b.values])] };
    if (a.t === "list") return { ...a, of: merge(a.of, b.of), max: Math.max(a.max, b.max) };
    if (a.t === "obj") {
      const keys = [...new Set([...Object.keys(a.f), ...Object.keys(b.f)])];
      const f = {};
      const opt = new Set([...a.opt, ...b.opt]);
      for (const k of keys) {
        if (a.f[k] && b.f[k]) f[k] = merge(a.f[k], b.f[k]);
        else {
          f[k] = a.f[k] || b.f[k];
          opt.add(k);
        }
      }
      return { t: "obj", f, opt: [...opt].sort() };
    }
    return a;
  }
  const pair = new Set([a.t, b.t]);
  if (pair.has("s") && pair.has("text")) return { t: "text", max: Math.max(a.max, b.max) };
  throw new Error(`Can't merge ${a.t} and ${b.t}`);
}

const HREF = /^(\/|#|https:\/\/|mailto:|tel:)/;

/** zod schema for a spec (strict objects: unknown keys are rejected). */
export function zodOf(spec) {
  switch (spec.t) {
    case "s":
      return spec.empty ? z.string().max(spec.max) : z.string().min(1).max(spec.max);
    case "md":
      return z.string().min(1).max(spec.max);
    case "text":
      return z.union([z.string().min(1).max(spec.max), z.object({ phone: z.string().max(spec.max), desktop: z.string().min(1).max(spec.max) }).strict()]);
    case "href":
      return z.string().max(300).regex(HREF, "must start with /, #, https://, mailto: or tel:");
    case "enum":
      return z.enum(/** @type {[string, ...string[]]} */ (spec.values));
    case "b":
      return z.boolean();
    case "n":
      return z.number();
    case "list":
      return z.array(zodOf(spec.of)).min(spec.min).max(spec.max);
    case "obj": {
      const shape = {};
      for (const [k, v] of Object.entries(spec.f)) shape[k] = spec.opt.includes(k) ? zodOf(v).optional() : zodOf(v);
      return z.object(shape).strict();
    }
    default:
      throw new Error(`Unknown spec type ${spec.t}`);
  }
}
