// Changing your mind: going somewhere else while the card is still on its way, or turning the phone anywhere.
import { expect, test, type Page } from "@playwright/test";
import { button, inside } from "./helpers";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const greeting = async (page: Page) => {
  await page.goto("/?to=Bob");
  await page.locator(".cover").click();
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await expect(button(page, "Replay")).toBeVisible();
};
/** Where he is, and where it is seen from. */
const placed = (page: Page) => inside(page, (w) => ({ eye: w.cardScene.__r3f.root.getState().camera.position.toArray(), him: w.cardDrive.at.toArray() }));
const far = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

test("Back while the barn is still fading in stays back, and the next ride starts free", async ({ page }) => {
  await greeting(page);
  await button(page, "Explore").click();
  await page.waitForTimeout(1500);
  await page.keyboard.down("ArrowUp"); // on his way toward a rail
  await page.waitForTimeout(700);
  // In one go: the barn takes a third of a second to fade to.
  await page.evaluate(() => {
    const press = (word: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === word)!.click();
    press("Visit the barn");
    press("Back to card");
  });
  await page.keyboard.up("ArrowUp");
  await expect(button(page, "Explore")).toBeVisible();
  await page.waitForTimeout(900);
  await expect(button(page, "Explore")).toBeVisible(); // nothing late took it away again
  await expect(page.locator(".scene")).toHaveAttribute("data-fading", "false");

  await button(page, "Explore").click();
  await page.waitForTimeout(1500);
  const { him } = await placed(page);
  await page.waitForTimeout(800);
  expect(far(him, (await placed(page)).him)).toBeLessThan(0.05); // no key is stuck
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(2500);
  await page.keyboard.up("ArrowUp");
  expect(far(him, (await placed(page)).him)).toBeGreaterThan(0.5); // and he can be ridden
});

test("goes to the barn from a gallop, and closing the card there leaves nothing over the cover", async ({ page }) => {
  await greeting(page);
  await button(page, "Explore").click();
  await page.waitForTimeout(1500);
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(900);
  await button(page, "Visit the barn").click();
  await page.keyboard.up("ArrowUp");
  await page.waitForTimeout(1500);
  const { eye } = await placed(page);
  await page.waitForTimeout(700);
  expect(far(eye, (await placed(page)).eye)).toBeLessThan(1.5); // it stays in there, and doesn't follow him out
  await button(page, "Back to card").click();
  await button(page, "Close the card").click();
  await expect(page.locator(".cover")).toBeFocused();
  await page.waitForTimeout(600);
  await expect(page.locator(".pad, .hint-ride")).toHaveCount(0);
  await page.locator(".cover").click();
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
});

test("the phone can be turned anywhere: while it folds open, on the words, in the barn, in About", async ({ page }) => {
  const turn = async () => {
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });
    await page.waitForTimeout(500);
    const seen = await page.locator(".scene canvas").evaluate((el) => [el.clientWidth - innerWidth, el.clientHeight - innerHeight]);
    expect(seen).toEqual([0, 0]);
  };
  await page.goto("/?to=Bob");
  await page.locator(".cover").click();
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
  await turn();
  const { t } = await inside(page, (w) => ({ ...w.cardShow }));
  await page.waitForTimeout(500);
  expect(await inside(page, (w) => w.cardShow.t)).toBeGreaterThan(t);
  await button(page, "Skip to greeting").click();
  await expect(button(page, "Replay")).toBeVisible();
  await turn();
  await button(page, "Explore").click();
  await button(page, "Visit the barn").click();
  await page.waitForTimeout(1000);
  await turn();
  await button(page, "Back to card").click();
  await button(page, "About").click();
  await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
  await turn();
  await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
});
