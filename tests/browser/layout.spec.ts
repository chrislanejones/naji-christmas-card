// Every button on every screen: all of it on the screen, big enough for a thumb, and clear of the others.
import { expect, test, type Page } from "@playwright/test";
import { button, inside } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const SIZES = [[320, 568], [390, 844], [412, 915], [568, 320], [844, 390], [915, 412]];

/** What is wrong with the things that can be pressed, in words. */
const wrong = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>("button, .pad, .hint-ride")].filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest("[inert]") && !el.closest(".closed"));
    const name = (el: HTMLElement) => el.getAttribute("aria-label") ?? (el.textContent?.trim().slice(0, 20) || el.className);
    const bad: string[] = [];
    const boxes = all.map((el) => ({ el, box: el.getBoundingClientRect() }));
    for (const { el, box } of boxes) {
      if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) bad.push(`${name(el)} is off the screen`);
      const reach = el.classList.contains("hide") ? 16 : 0; // easier to hit than it looks (style.css)
      if (Math.min(box.width, box.height) + reach < 44) bad.push(`${name(el)} is ${Math.round(box.width)} by ${Math.round(box.height)}`);
      if (el.matches("button:not(.hide)") && el.scrollWidth > el.clientWidth + 1) bad.push(`${name(el)} is cut off`);
      for (const other of boxes) {
        if (other.el === el || el.contains(other.el) || other.el.contains(el)) continue;
        const o = other.box;
        if (box.left < o.right - 1 && o.left < box.right - 1 && box.top < o.bottom - 1 && o.top < box.bottom - 1) bad.push(`${name(el)} lies over ${name(other.el)}`);
      }
    }
    return bad;
  });

async function everySize(page: Page, where: string) {
  const found: string[] = [];
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    found.push(...(await wrong(page)).map((w) => `${where}, ${width} by ${height}: ${w}`));
  }
  return found;
}

for (const place of ["Explore", "Meet Naji", "About"])
  test(`fits every phone, either way up: ${place}`, async ({ page }) => {
    await page.goto("/?to=Maximiliana-Alexandrina+and+the+whole+family&from=Becky");
    await page.locator(".cover").click();
    await button(page, "Skip to greeting").click({ timeout: 60_000 });
    await expect(button(page, "Replay")).toBeVisible();
    const found = place === "About" ? await everySize(page, "greeting") : [];
    await button(page, place).click();
    if (place === "About") await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
    else await page.waitForTimeout(1500);
    found.push(...(await everySize(page, place)));
    if (place === "Explore") {
      await inside(page, (w) => void (w.cardSteady.hopeless = () => true));
      await expect(button(page, "View still card")).toBeVisible();
      found.push(...(await everySize(page, "the offer")));
    }
    expect(found).toEqual([]);
  });
