import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_URL, EMAIL_SOCIALS, autoReply, lagosTime, priorityOf, siteUrl, teamEmail, whatsappNumber } from "./email";
import type { Enquiry } from "./schema";

const env = { ENQUIRY_FROM: "BiTechTeam <no-reply@bitechteam.org>", ENQUIRY_TO: "team@example.com" };
// 2026-12-25 17:41 UTC = 6:41 pm in Lagos (UTC+1).
const NOW = Date.UTC(2026, 11, 25, 17, 41);

const sample = {
  type: "quote",
  name: "Ada Sample",
  email: "ada@example.com",
  phone: "0803 123 4567",
  category: "Retail",
  service: "software-and-web",
  package: "",
  stage: "",
  idea: "",
  budget: "1m-3m",
  duration: "1-3-months",
  message: "We need an online store for our bakery.\nDelivery in Lagos only.",
  consent: true,
} as Enquiry;

const X = `<script>alert("x")</script><img src=x onerror=alert(1)>"'&`;
const evil: Enquiry = {
  ...sample,
  name: `Eve ${X}`,
  email: `eve${X}@example.com`,
  phone: `+234 ${X}`,
  category: X,
  service: X,
  package: X,
  stage: X,
  idea: X,
  budget: X,
  duration: X,
  message: `Line one ${X}\nLine two`,
};

describe("enquiry emails", () => {
  it("escapes injected HTML in every field (HTML and URLs)", () => {
    for (const e of [teamEmail(evil, env, `/contact"><script>x</script>`, NOW), autoReply(evil, env)]) {
      expect(e.html).not.toMatch(/<script/i);
      expect(e.html).not.toContain("<img src=x");
      expect(e.html).not.toContain(`"'&<`);
      expect(e.html).toContain("&lt;script&gt;");
      // href values never contain raw angle brackets or quotes from user input
      for (const href of e.html.match(/href="[^"]*"/g) ?? []) expect(href).not.toMatch(/[<>']/);
    }
  });

  it("keeps Reply-To on both emails", () => {
    expect(teamEmail(sample, env, "/contact", NOW)).toMatchObject({ to: "team@example.com", replyTo: "ada@example.com", from: env.ENQUIRY_FROM });
    expect(autoReply(sample, env)).toMatchObject({ to: "ada@example.com", replyTo: "bitechteamlimited@gmail.com", from: env.ENQUIRY_FROM });
    expect(teamEmail(sample, { ENQUIRY_FROM: "x@y.z" }, "", NOW).to).toBe("bitechteamlimited@gmail.com");
  });

  it("uses the agreed subjects, one line", () => {
    expect(teamEmail(sample, env, "/contact", NOW).subject).toBe("New enquiry: Quote from Ada Sample");
    expect(teamEmail({ ...sample, name: "Ada\r\nBcc: x@y.z" }, env, "", NOW).subject).not.toMatch(/[\r\n]/);
    expect(autoReply(sample, env).subject).toBe("We've received your enquiry — BiTechTeam");
  });

  it("formats the received time in Lagos", () => {
    expect(lagosTime(NOW)).toBe("Fri 25 Dec 2026, 6:41 pm WAT");
    expect(lagosTime(Date.UTC(2027, 0, 1, 23, 5))).toBe("Sat 2 Jan 2027, 12:05 am WAT");
    expect(teamEmail(sample, env, "/contact", NOW).html).toContain("Received Fri 25 Dec 2026, 6:41 pm WAT");
  });

  it("maps budget to a priority chip", () => {
    expect(priorityOf("3m-plus").label).toBe("High budget");
    expect(priorityOf("1m-3m").label).toBe("Medium budget");
    expect(priorityOf("300k-1m").label).toBe("Standard budget");
    expect(priorityOf("under-300k").label).toBe("Standard budget");
    expect(priorityOf("not-sure").label).toBe("Budget not set");
    expect(priorityOf("").label).toBe("Budget not set");
    expect(teamEmail({ ...sample, budget: "3m-plus" }, env, "", NOW).html).toContain("High budget");
  });

  it("normalises WhatsApp numbers and hides the button when invalid", () => {
    expect(whatsappNumber("0803 123 4567")).toBe("2348031234567");
    expect(whatsappNumber("+234 803 123 4567")).toBe("2348031234567");
    expect(whatsappNumber("234 (0)803-123-4567")).toBe("2348031234567");
    expect(whatsappNumber("8031234567")).toBe("2348031234567");
    expect(whatsappNumber("+44 7700 900123")).toBe("447700900123");
    expect(whatsappNumber("0044 7700 900123")).toBe("447700900123");
    for (const bad of ["", "12345", "0803", "+234 803 12", "call me", "1234567890123456"]) expect(whatsappNumber(bad)).toBeNull();
    const ok = teamEmail(sample, env, "", NOW).html;
    expect(ok).toContain("https://wa.me/2348031234567");
    expect(ok).toContain('href="tel:+2348031234567"');
    expect(ok).toContain("WhatsApp them");
    const bad = teamEmail({ ...sample, phone: "12345" }, env, "", NOW).html;
    expect(bad).not.toContain("wa.me");
    expect(bad).not.toContain("WhatsApp them");
    expect(bad).not.toContain("tel:");
  });

  it("has a reply-by-email mailto with the agreed subject", () => {
    expect(teamEmail(sample, env, "", NOW).html).toContain("mailto:ada%40example.com?subject=Re%3A%20your%20enquiry%20to%20BiTechTeam");
  });

  it("plain-text versions carry the key fields", () => {
    const t = teamEmail(sample, env, "/contact", NOW).text;
    for (const s of ["New enquiry: Quote", "Fri 25 Dec 2026, 6:41 pm WAT", "Medium budget", "Ada Sample", "ada@example.com", "0803 123 4567", "Retail", "₦1m – ₦3m", "Delivery in Lagos only.", "https://wa.me/2348031234567", "RC 9131260"])
      expect(t).toContain(s);
    const v = autoReply(sample, env).text;
    for (const s of ["Thanks Ada", "Quote", "₦1m – ₦3m", "online store for our bakery", "+234 916 447 1594", "https://wa.me/2349164471594", "linkedin.com/company/bitechteam-limited", "submitted the enquiry form"])
      expect(v).toContain(s);
    expect(v).not.toMatch(/within \d|hours|business days/i);
  });

  it("trims the visitor's description to about 300 characters", () => {
    const v = autoReply({ ...sample, message: "word ".repeat(200) }, env);
    const excerpt = v.text.split("Your message:\n")[1].split("\n")[0];
    expect(excerpt.length).toBeLessThanOrEqual(301);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("gives every image width, height and alt, with absolute URLs from PUBLIC_SITE_URL", () => {
    const site = "https://www.bitechteam.org";
    for (const e of [teamEmail(sample, { ...env, PUBLIC_SITE_URL: `${site}/` }, "/contact", NOW), autoReply(sample, { ...env, PUBLIC_SITE_URL: site })]) {
      const imgs = e.html.match(/<img\b[^>]*>/g) ?? [];
      expect(imgs.length).toBe(1 + EMAIL_SOCIALS.length);
      for (const img of imgs) {
        expect(img).toMatch(/\swidth="\d+"/);
        expect(img).toMatch(/\sheight="\d+"/);
        expect(img).toMatch(/\salt="[^"]+"/);
        expect(img).toMatch(new RegExp(`src="${site}/email/[a-z/-]+\\.png"`));
      }
    }
    expect(teamEmail(sample, env, "", NOW).html).toContain(`src="${DEFAULT_SITE_URL}/email/bitechteam-logo-white.png"`);
    expect(siteUrl({ PUBLIC_SITE_URL: "javascript:alert(1)" })).toBe(DEFAULT_SITE_URL);
  });

  it("links the socials in the agreed order", () => {
    const html = autoReply(sample, env).html;
    const order = EMAIL_SOCIALS.map((s) => html.indexOf(`href="${s.href}"`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(EMAIL_SOCIALS.map((s) => s.label)).toEqual(["LinkedIn", "X", "Instagram", "Facebook", "TikTok"]);
  });

  it("supports dark mode and uses no yellow/amber colours", () => {
    for (const e of [teamEmail(sample, env, "/contact", NOW), autoReply(sample, env)]) {
      expect(e.html).toContain('<meta name="color-scheme" content="light dark">');
      expect(e.html).toContain('<meta name="supported-color-schemes" content="light dark">');
      expect(e.html).toContain("@media (prefers-color-scheme:dark)");
      expect(e.html).toContain("<!--[if mso]><v:roundrect");
      for (const [, h] of e.html.matchAll(/#([0-9a-f]{6})\b/gi)) {
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max - min < 24) continue; // grey
        let hue = max === r ? ((g - b) / (max - min)) * 60 : max === g ? (2 + (b - r) / (max - min)) * 60 : (4 + (r - g) / (max - min)) * 60;
        hue = (hue + 360) % 360;
        expect(hue >= 30 && hue <= 70, `#${h} looks yellow/amber`).toBe(false);
      }
      expect(e.html).not.toMatch(/amber|yellow|gold/i);
    }
  });
});
