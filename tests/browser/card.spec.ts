// The whole card in a real browser, from the closed cover to every place in it and back.
import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** When the 3D view fails, the failure itself is let through, and nothing else. */
const allow = (failure: RegExp) => void errors.splice(0, errors.length, ...errors.filter((e) => !failure.test(e)));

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
  await expect(button(page, "Explore")).toBeVisible();
}

test("opens with the keyboard, plays, skips, closes, and opens again", async ({ page }) => {
  await page.goto("/?to=Bob&from=Becky");
  await expect(page.locator(".greeting")).toHaveText("Merry Christmas, Bob");
  await expect(page.locator(".from")).toHaveText("from Becky");
  await page.locator(".cover").focus();
  await page.keyboard.press("Enter");
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await expect(page.locator(".overlay > [role=status]")).toHaveText("Merry Christmas from Chris, Becky, Naji (the horse) and the cats");
  await button(page, "Restart").click();
  await expect(page.locator(".cover")).toBeFocused();
  expect(await clock(page)).toMatchObject({ t: 0, state: "closed" });
  await page.keyboard.press("Space");
  await expect(button(page, "Skip to greeting")).toBeVisible();
});

test("says how to ride him, and a hint stays while the keyboard is on it", async ({ page }) => {
  test.slow();
  await toGreeting(page);
  await button(page, "Explore").click();
  await expect(page.locator(".overlay > [role=status]")).toContainText("The up arrow key goes forward");
  // "Running slowly?" would take its place on a slow machine.
  await page.evaluate(() => void ((window as unknown as { cardSteady: { hopeless: () => boolean } }).cardSteady.hopeless = () => false));
  await button(page, "Hide this hint").focus();
  await page.waitForTimeout(17_000);
  await expect(button(page, "Hide this hint")).toBeFocused();
  await button(page, "Back to card").focus();
  await expect(button(page, "Hide this hint")).toHaveCount(0);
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

test("the words on the cover stay as they are when the 3D card takes over", async ({ page }) => {
  await page.goto("/?to=Bartholomew+and+Wilhelmina&from=Becky");
  const cover = page.locator(".cover"), shown = (await cover.innerText()).replace(/\s+/g, " ").trim();
  const tall = await page.locator(".cover .name").evaluate((name) => name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight));
  expect(tall).toBeLessThan(1.5); // a couple fits on one line
  await cover.click();
  await expect(page.locator(".closed")).toHaveAttribute("data-gone", "true", { timeout: 60_000 });
  const written = await page.evaluate(() => (window as unknown as { cardFront: { written: string[] } }).cardFront.written);
  expect(written.slice(0, 3)).toEqual(["Merry Christmas,", "Bartholomew and Wilhelmina", "from Becky"]);
  expect(written.join(" ")).toBe(shown);
});

test("Explore comes up with the C of Christmas, and the show goes on after it", async ({ page }) => {
  await open(page);
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
  await expect(button(page, "Explore")).toHaveCount(0);
  await page.evaluate(() => void ((window as unknown as { cardShow: { t: number } }).cardShow.t = 14.2));
  await button(page, "Explore").click({ timeout: 20_000 });
  await expect(page.locator(".pad, .riding").first()).toBeVisible();
  await expect(button(page, "Skip to greeting")).toBeHidden();
  await button(page, "Back to card").click();
  await expect(button(page, "Explore")).toBeFocused();
  await expect(button(page, "Meet Naji")).toBeVisible({ timeout: 60_000 }); // it plays to its end
});

test("the game on the barn's TV takes over the screen, and gives it back", async ({ page }) => {
  await toGreeting(page);
  await button(page, "Explore").click();
  await page.waitForFunction(() => "cardDrive" in window);
  const gameHere = () => page.evaluate(() => performance.getEntriesByType("resource").some((it) => it.name.includes("tvGame")));
  await page.waitForFunction(() => performance.getEntriesByType("resource").some((it) => it.name.includes("BarnTv")));
  expect(await gameHere()).toBe(false); // only once it starts, not with the barn
  // Before the TV, facing it: along and across the barn, as BarnTv.tsx has it.
  await page.evaluate(() => {
    const w = window as unknown as { cardData: { spots: { barn: number[]; barnAisle: number } }; cardDrive: { at: { x: number; z: number }; yaw: number }; cardRiding: { facing: number; effort: number } };
    const [bx, , bz] = w.cardData.spots.barn, turn = w.cardData.spots.barnAisle, c = Math.cos(turn), s = Math.sin(turn);
    const spot = (u: number, v: number) => [bx + u * c - v * s, bz - (u * s + v * c)], [x, z] = spot(0.6, 1.2), [tx, tz] = spot(1.72, 2.42);
    Object.assign(w.cardDrive.at, { x, z });
    w.cardDrive.yaw = w.cardRiding.facing = Math.atan2(tx - x, tz - z);
    w.cardRiding.effort = 0;
  });
  const game = () => page.evaluate(() => (window as unknown as { cardGame: { now: { part: string; car: number } } }).cardGame.now);
  await expect(page.locator(".arcade")).toBeVisible();
  expect(await gameHere()).toBe(true);
  await page.waitForTimeout(700);
  await page.keyboard.press("Enter");
  expect((await game()).part).toBe("pick");
  await page.keyboard.press("ArrowRight", { delay: 200 });
  expect((await game()).car).toBe(1);
  // It says what happens, the sound can be turned off, and it all works with the keyboard.
  const heard = page.locator(".arcade [role=status]");
  await expect(heard).toContainText("You have the big car");
  await expect(page.locator(".arcade").getByRole("button", { name: "Music" })).toBeVisible();
  await expect(button(page, "Go")).toBeFocused();
  // A press in the first 0.3 seconds of a screen doesn't count, by the game's own clock, which runs slow on a slow machine.
  await page.waitForFunction(() => (window as unknown as { cardGame: { now: { t: number } } }).cardGame.now.t > 0.4);
  await page.keyboard.press("Enter");
  await expect(heard).toHaveText("Three, two, one, go!");
  await page.evaluate(() => void ((window as unknown as { cardGame: { now: { gone: number } } }).cardGame.now.gone = 9999));
  await expect(heard).toContainText("Horses win!");
  // Zoomed in to 400%, every button can still be reached.
  await page.setViewportSize({ width: 320, height: 256 });
  for (const name of ["Next", "Exit game"]) {
    await button(page, name).scrollIntoViewIfNeeded();
    await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  }
  await button(page, "Exit game").click();
  await expect(page.locator(".arcade")).toHaveCount(0);
  await expect(button(page, "Back to card")).toBeFocused();
  await page.waitForTimeout(3000);
  await expect(page.locator(".arcade")).toHaveCount(0); // not again while he only stands there
});

test("invites you to explore once the show is over, once", async ({ page }) => {
  await open(page);
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  const invitation = page.locator(".hint-ride", { hasText: "Want to run around with Naji?" });
  await expect(invitation).toBeVisible();
  await button(page, "Let’s go").click();
  await expect(page.locator(".hint-ride")).toContainText("Arrow keys to ride");
  await button(page, "Back to card").click();
  await expect(button(page, "Explore")).toBeFocused();
  await expect(invitation).toHaveCount(0);
});

test("Restart goes back to the closed card, which waits to be opened", async ({ page }) => {
  await toGreeting(page);
  await button(page, "Restart").click();
  await expect(page.locator(".cover")).toBeFocused();
  await page.waitForTimeout(1500);
  expect(await clock(page)).toMatchObject({ t: 0, state: "closed" });
  await page.locator(".cover").click();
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
  await expect(button(page, "Explore")).toBeVisible({ timeout: 60_000 });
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
