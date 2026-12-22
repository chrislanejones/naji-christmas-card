// When things go wrong or slowly: the still card, a lost graphics chip, a file that won't come, and thumbs the page loses sight of.
import { expect, test, type Page } from "@playwright/test";
import { button, inside, ride } from "./helpers";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const tooSlow = (page: Page) => inside(page, (w) => void (w.cardSteady.hopeless = () => true));

test("offers the still card once when it is too slow to use, and goes there and back", async ({ page }) => {
  await ride(page);
  await tooSlow(page);
  await button(page, "Keep the moving card").click();
  await page.waitForTimeout(500);
  await expect(button(page, "View still card")).toHaveCount(0);
  await expect(button(page, "Back to card")).toBeFocused();
});

test("the still card stops the farm, keeps the names, and leads back", async ({ page }) => {
  await ride(page);
  await tooSlow(page);
  await button(page, "View still card").click();
  await expect(page.locator(".fallback img")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(button(page, "Try again")).toHaveCount(0);
  await expect(button(page, "Close the card")).toBeFocused();
  await button(page, "About").click();
  await expect(page.locator(".card")).toHaveAttribute("data-flipped", "true");
  await page.keyboard.press("Escape");
  await button(page, "Close the card").click();
  await expect(page.locator(".greeting")).toHaveText("Merry Christmas, Bob");
  await page.locator(".cover").click();
  await button(page, "Back to the moving card").click();
  await expect(button(page, "Skip to greeting")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("carries on when the graphics chip comes back, and shows the picture when it doesn't", async ({ page }) => {
  await ride(page);
  const chip = (what: "loseContext" | "restoreContext") =>
    page.evaluate((what) => {
      const w = window as unknown as { chip?: WEBGL_lose_context; cardScene: { __r3f: { root: { getState: () => { gl: { getContext: () => WebGLRenderingContext } } } } } };
      w.chip ??= w.cardScene.__r3f.root.getState().gl.getContext().getExtension("WEBGL_lose_context")!;
      w.chip[what]();
    }, what);
  await chip("loseContext");
  await page.waitForTimeout(500);
  await chip("restoreContext");
  await page.waitForTimeout(6000);
  await expect(button(page, "Back to card")).toBeVisible();
  await expect(page.locator(".fallback")).toHaveCount(0);
  await chip("loseContext");
  await expect(button(page, "Try again")).toBeVisible();
});

test("doesn't send anyone to the barn for a nativity that never came", async ({ page }) => {
  await page.route("**/nativity.glb", (route) => route.abort());
  await ride(page);
  await expect(page.locator(".hint-ride")).toBeVisible();
  await expect(button(page, "Visit the barn")).toHaveCount(0);
  await expect(button(page, "Back to card")).toBeVisible();
  errors.splice(0, errors.length, ...errors.filter((e) => !/nativity\.glb|Failed to fetch/.test(e)));
});

test("draws as sharp as it says it does, after the phone is turned too", async ({ page }) => {
  await ride(page);
  await page.setViewportSize({ width: 320, height: 480 });
  await page.waitForTimeout(500);
  const { said, drawn, view } = await inside(page, (w) => {
    const { gl, viewport } = w.cardScene.__r3f.root.getState();
    return { said: w.cardSteady.now.sharp, drawn: gl.getPixelRatio(), view: viewport.dpr };
  });
  expect([drawn, view]).toEqual([said, said]);
});

test.describe("two thumbs", () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

  /** Each thumb is a pointer of its own. Playwright's touch screen only has one finger. */
  const thumb = (page: Page, pad: number, type: string, x: number, y: number) =>
    page.locator(".pad").nth(pad).evaluate((el, { pad, type, x, y }) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, { pointerId: 40 + pad, pointerType: "touch", bubbles: true, clientX: left + width * x, clientY: top + height * y }));
    }, { pad, type, x, y });
  const both = (page: Page) => inside(page, (w) => ({ ride: Math.hypot(w.cardRide.x, w.cardRide.z) > 0, look: Math.hypot(w.cardLook.x, w.cardLook.z) > 0 }));
  const hold = async (page: Page) => {
    for (const pad of [0, 1]) {
      await thumb(page, pad, "pointerdown", 0.5, 0.5);
      await thumb(page, pad, "pointermove", pad ? 1 : 0.5, pad ? 0.5 : 0);
    }
    expect(await both(page)).toEqual({ ride: true, look: true });
  };

  test("each pad lets go by itself, and both do when the page is left or turned", async ({ page }) => {
    await ride(page);
    await expect(page.locator(".hint-ride")).toContainText("Push the left pad up to walk.");
    await hold(page);
    await expect(page.locator(".hint-ride")).toContainText("Hold the right pad to look around.");
    await expect(button(page, "Visit the barn")).toBeVisible();
    await thumb(page, 0, "pointerup", 0.5, 0);
    expect(await both(page)).toEqual({ ride: false, look: true });
    await thumb(page, 1, "pointerup", 1, 0.5);
    await hold(page);
    await thumb(page, 1, "pointercancel", 1, 0.5);
    expect(await both(page)).toEqual({ ride: true, look: false });
    await thumb(page, 0, "pointerout", 0.5, -0.2); // these thumbs can't be captured, so sliding off is letting go
    expect(await both(page)).toEqual({ ride: false, look: false });
    await hold(page);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    expect(await both(page)).toEqual({ ride: false, look: false });
    await hold(page);
    await page.setViewportSize({ width: 700, height: 390 });
    await expect.poll(() => both(page)).toEqual({ ride: false, look: false });
    await hold(page);
    await button(page, "Back to card").click();
    expect(await both(page)).toEqual({ ride: false, look: false });
  });
});
