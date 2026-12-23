// Saving the card as a picture, and the music and sounds when a phone takes them away for a while.
import { expect, test, type Page } from "@playwright/test";
import { button } from "./helpers";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

type Shared = { shared: { name: string; size: number }[]; answer: "" | "AbortError" | "NotAllowedError"; ctx: AudioContext };
const about = async (page: Page) => {
  await page.goto("/?to=Bob");
  await page.locator(".cover").click();
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await button(page, "About").click();
  await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
};
const picture = async (page: Page) => {
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Save Christmas card").click()]);
  return file.suggestedFilename();
};

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

  test("hands the picture to the phone, says nothing when that is called off, and downloads it when it can't", async ({ page }) => {
    await page.addInitScript(() => {
      const w = Object.assign(window as unknown as Shared, { shared: [], answer: "" });
      Object.assign(navigator, {
        canShare: () => true,
        share: ({ files: [file] }: { files: File[] }) => {
          w.shared.push({ name: file.name, size: file.size });
          return w.answer ? Promise.reject(new DOMException("no", w.answer)) : Promise.resolve();
        },
      });
    });
    let picked = "";
    page.on("request", (r) => void (/card-(tall|wide)\.jpg/.test(r.url()) && (picked = r.url())));
    let downloads = 0;
    page.on("download", () => downloads++);
    await about(page);
    const shared = () => page.evaluate(() => (window as unknown as Shared).shared);
    await button(page, "Save Christmas card").click();
    await expect.poll(async () => (await shared()).length).toBe(1);
    expect((await shared())[0].size).toBeGreaterThan(10_000);
    expect(picked).toContain("card-tall");
    await page.evaluate(() => ((window as unknown as Shared).answer = "AbortError"));
    await button(page, "Save Christmas card").click();
    await expect.poll(async () => (await shared()).length).toBe(2);
    await page.waitForTimeout(300);
    expect(downloads).toBe(0);
    await expect(button(page, "Save Christmas card")).toBeVisible();
    await page.evaluate(() => ((window as unknown as Shared).answer = "NotAllowedError"));
    expect(await picture(page)).toMatch(/\.jpg$/);
    await page.setViewportSize({ width: 700, height: 390 });
    await page.evaluate(() => ((window as unknown as Shared).answer = ""));
    await button(page, "Save Christmas card").click();
    await expect.poll(() => picked).toContain("card-wide");
  });
});

test("downloads the picture where nothing can be shared, and says so when it won't come", async ({ page }) => {
  await about(page);
  expect(await picture(page)).toMatch(/\.jpg$/);
  await page.route("**/card-*.jpg", (route) => route.abort());
  await button(page, "Save Christmas card").click();
  await expect(page.locator(".about .save")).toContainText("Try again");
});

test("the sound comes back at the next touch after a call took it, and sleeps when all is off", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    let made = 0;
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super(options);
        if (++made > 1) throw new Error("a second sound card");
        (window as unknown as Shared).ctx = this;
      }
    };
  });
  await page.goto("/?to=Bob");
  await page.locator(".cover").click();
  const state = () => page.evaluate(() => (window as unknown as Shared).ctx.state);
  await expect.poll(state).toBe("running");
  await page.evaluate(() => (window as unknown as Shared).ctx.suspend()); // what a phone call does
  await expect.poll(state).toBe("suspended");
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await expect.poll(state).toBe("running");
  // The effects go on by themselves with the music off.
  await button(page, "Explore").click();
  await button(page, "Music").click();
  await page.waitForTimeout(2300);
  expect(await state()).toBe("running");
  await button(page, "Back to card").click();
  await expect.poll(state).toBe("suspended");
});
