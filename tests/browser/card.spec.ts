// The whole card in a real browser, from the closed cover to every place in it and back.
import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** When the 3D view fails: the failure itself, and drei's <Html> tidying up twice as it goes, which harms nothing. */
const allow = (failure: RegExp) => {
  const known = [failure, /removeChild/];
  errors.splice(0, errors.length, ...errors.filter((e) => !known.some((k) => k.test(e))));
};

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim());
const clock = (page: Page) => page.evaluate(() => (window as unknown as { cardShow: { t: number; state: string } }).cardShow);

async function open(page: Page, how: "click" | "tap" = "click") {
  await page.goto("/?to=Bob&from=Becky");
  await page.locator(".cover")[how]();
}
async function toGreeting(page: Page, how: "click" | "tap" = "click") {
  await open(page, how);
  await button(page, "Skip to greeting")[how]({ timeout: 60_000 });
  await expect(button(page, "Replay")).toBeVisible();
}

test("opens with the keyboard, plays, skips, closes, and opens again", async ({ page }) => {
  await page.goto("/?to=Bob&from=Becky");
  await expect(page.locator(".greeting")).toHaveText("Merry Christmas, Bob");
  await expect(page.locator(".from")).toHaveText("from Becky");
  await page.locator(".cover").focus();
  await page.keyboard.press("Enter");
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await expect(page.locator(".overlay > [role=status]")).toHaveText("Merry Christmas from Chris, Becky, Naji and the cats");
  await button(page, "Close the card").click();
  await expect(page.locator(".cover")).toBeFocused();
  expect(await clock(page)).toMatchObject({ t: 0, state: "closed" });
  await page.keyboard.press("Space");
  await expect(button(page, "Skip to greeting")).toBeVisible();
});

test("goes to every place and comes back to the button that led there", async ({ page }) => {
  await toGreeting(page);
  for (const name of ["Explore", "Meet Naji"]) {
    await button(page, name).click();
    await expect(button(page, "Back to card")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect.poll(() => focused(page)).toBe(name);
  }
  await button(page, "About").click();
  await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".about .count")).toContainText("2 of");
  await page.keyboard.press("Escape");
  await expect.poll(() => focused(page)).toBe("About");
});

test("a replay called off by Explore stays off", async ({ page }) => {
  await toGreeting(page);
  const { t } = await clock(page);
  // In one go: Replay waits a third of a second for the farm to fade, and Explore comes first.
  await page.evaluate(() => {
    const press = (word: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === word)!.click();
    press("Replay");
    press("Explore");
  });
  await expect(button(page, "Back to card")).toBeVisible();
  await page.waitForTimeout(1000);
  expect((await clock(page)).t).toBeGreaterThanOrEqual(t);
  await expect(page.locator(".scene")).toHaveAttribute("data-fading", "false");
});

test("replays from the start", async ({ page }) => {
  await toGreeting(page);
  await button(page, "Replay").click();
  await expect(button(page, "Skip to greeting")).toBeVisible();
  expect((await clock(page)).t).toBeLessThan(26);
});

test("works by touch, with two pads", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await toGreeting(page, "tap");
  await button(page, "Explore").tap();
  await expect(page.locator(".pad")).toHaveCount(2);
  const pad = (await page.locator(".pad").first().boundingBox())!;
  const where = () => page.evaluate(() => (window as unknown as { cardDrive: { at: { x: number; z: number } } }).cardDrive.at);
  const { x, z } = await where();
  await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2);
  await page.mouse.down();
  await page.mouse.move(pad.x + pad.width / 2, pad.y + 4);
  await expect.poll(async () => Math.hypot((await where()).x - x, (await where()).z - z)).toBeGreaterThan(0.5);
  await page.mouse.up();
  await page.close();
});

test("remembers that the music was turned off", async ({ page }) => {
  await page.goto("/");
  await button(page, "Music").click();
  await expect(page.locator(".plays")).toHaveText("Music is off");
  await page.locator(".cover").click();
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await button(page, "Explore").click();
  await expect(button(page, "Music")).toHaveAttribute("aria-pressed", "false");
  await expect(button(page, "Sounds")).toHaveAttribute("aria-pressed", "true");
});

test("shows the picture when a file won't come, and Try again plays", async ({ page }) => {
  let broken = true;
  await page.route("**/farm.glb", (route) => (broken ? route.abort() : route.continue()));
  await open(page);
  await expect(page.locator(".fallback img")).toBeVisible();
  await button(page, "About").click();
  await expect(page.locator(".card")).toHaveAttribute("data-flipped", "true");
  await page.keyboard.press("Escape");
  broken = false;
  await button(page, "Try again").click();
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
  allow(/Failed to fetch/);
});

test("shows the picture when the farm's numbers are wrong", async ({ page }) => {
  await page.route("**/scene.json", (route) => route.fulfill({ json: { fps: 24 } }));
  await open(page);
  await expect(button(page, "Try again")).toBeVisible();
  allow(/^scene\.json: missing or wrong/);
});

test("shows the picture, with nothing to try again, where there is no 3D", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page);
  await expect(page.locator(".fallback-note")).toBeVisible();
  await expect(button(page, "Try again")).toHaveCount(0);
});

test("opens straight on the greeting with reduced motion", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 }, reducedMotion: "reduce" });
  await open(page);
  await expect(button(page, "Replay")).toBeVisible({ timeout: 60_000 });
  await button(page, "About").click();
  await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
  await page.close();
});

test("keeps playing when the window is turned, and waits in another tab", async ({ page }) => {
  await open(page);
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
  await page.setViewportSize({ width: 320, height: 480 });
  await expect.poll(async () => (await clock(page)).t).toBeGreaterThan(1);
  await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, get: () => true }));
  await page.waitForTimeout(300);
  const { t } = await clock(page);
  await page.waitForTimeout(800);
  expect((await clock(page)).t).toBe(t);
});
