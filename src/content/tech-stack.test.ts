// The "Tools we build with" strip lists only tools found in our own projects,
// the hero typing words are the approved ones, and "Related work" on service
// pages stays hidden until a permitted project relates to that service.
import { existsSync, readFileSync } from "node:fs";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Marquee from "../components/Marquee.astro";
import { TECH_STACK, TYPING_SENTENCE, TYPING_WORDS } from "./tech-stack";
import { projectsForService, type Project } from "./work";

describe("tech stack", () => {
  it("is exactly the verified list (edit src/content/tech-stack.ts with evidence)", () => {
    expect([...TECH_STACK]).toEqual(["React", "TypeScript", "Node.js", "Express", "MongoDB", "Tailwind CSS", "Astro", "Vite", "Vercel", "Render", "Cloudinary", "Paystack", "Socket.IO"]);
    for (const banned of ["Next.js", "AWS", "Flutter"]) expect(TECH_STACK as readonly string[]).not.toContain(banned);
  });
  it("this website's own package.json backs Astro, TypeScript and Tailwind", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const d of ["astro", "typescript", "tailwindcss"]) expect(deps[d], d).toBeTruthy();
  });
  it("renders as text chips in the marquee", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Marquee, { props: { label: "Tools", items: TECH_STACK.map((t) => ({ kind: "text" as const, text: t })) } });
    expect(html).toContain('class="tech-chip"');
    expect(html).toContain("Socket.IO");
    expect(html).not.toMatch(/<img/);
  });
});

describe("hero typing", () => {
  it("uses the approved words", () => expect(TYPING_WORDS).toEqual(["start a business", "register with CAC", "build your brand", "get online", "build websites and apps", "manage your business", "grow with AI and data"]));
  it("gives screen readers one static sentence", () => expect(TYPING_SENTENCE).toBe("We help you start, build and grow your business."));
});

describe("service 'Related work'", () => {
  const p = (permission: boolean, services: string[]): Project => ({ slug: "x", client: "c", title: "x", summary: "s", challenge: "c", approach: "a", outcome: "r", images: [], services, permission });
  it("needs a permitted project for that service", () => {
    expect(projectsForService("software-and-web", [])).toHaveLength(0);
    expect(projectsForService("software-and-web", [p(false, ["software-and-web"])])).toHaveLength(0);
    expect(projectsForService("software-and-web", [p(true, ["data-and-ai-automation"])])).toHaveLength(0);
    expect(projectsForService("software-and-web", [p(true, ["software-and-web"])])).toHaveLength(1);
  });
  it.runIf(existsSync("dist/services/software-and-web/index.html"))("is not on the built service pages today", () => {
    expect(readFileSync("dist/services/software-and-web/index.html", "utf8")).not.toContain('id="work"');
  });
});
