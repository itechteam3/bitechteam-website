// Phone menu: the nav links first, then "Talk to us" (outlined), then
// "Start a Business" (solid) at the bottom, unless Site settings says
// "start-first". Start a Business is never repeated in the link list.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { PHONE_MENU_BUTTONS } from "./site";

describe("phone menu", () => {
  it("defaults to Talk to us, then Start a Business", () => expect(PHONE_MENU_BUTTONS).toEqual(["talk", "start"]));

  it.runIf(existsSync("dist/index.html"))("renders links, then the outlined Talk to us, then the solid Start a Business", () => {
    const html = readFileSync("dist/index.html", "utf8");
    const menu = html.slice(html.indexOf('id="mobile-menu"'));
    const end = menu.indexOf("</nav>");
    const nav = menu.slice(0, end);
    const list = nav.indexOf("</ul>");
    const talk = nav.indexOf('data-menu-button="talk"');
    const start = nav.indexOf('data-menu-button="start"');
    expect(list).toBeGreaterThan(0);
    expect(talk).toBeGreaterThan(list);
    expect(start).toBeGreaterThan(talk);
    expect(nav.slice(nav.lastIndexOf("<a", talk), talk + 200)).toContain("btn-ghost-dark");
    expect(nav.slice(nav.lastIndexOf("<a", start), start + 200)).toContain("btn-on-dark");
    expect(nav.slice(0, list).includes('href="/start-a-business"')).toBe(false);
  });
});
