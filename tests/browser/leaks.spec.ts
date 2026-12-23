// Round and round: nothing may pile up. Counts what the renderer holds, and what listens, after each time through the card.
import { expect, test } from "@playwright/test";

const ROUNDS = Number(process.env.ROUNDS ?? 5);

test("opening, riding and closing again leaves nothing behind", async ({ page }) => {
  test.setTimeout(ROUNDS * 48_000);
  await page.addInitScript(() => {
    const listening = { count: 0 };
    Object.assign(window, { listening });
    for (const target of [window, document]) {
      const { addEventListener: add, removeEventListener: remove } = target;
      const live = new Map<string, Set<unknown>>();
      const of = (type: string) => live.get(type) ?? live.set(type, new Set()).get(type)!;
      target.addEventListener = (type: string, listener: EventListener, options?: AddEventListenerOptions) => {
        if (!of(type).has(listener)) listening.count++;
        of(type).add(listener);
        add.call(target, type, listener, options);
      };
      target.removeEventListener = (type: string, listener: EventListener, options?: EventListenerOptions) => {
        if (of(type).delete(listener)) listening.count--;
        remove.call(target, type, listener, options);
      };
    }
  });
  await page.goto("/");
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click({ timeout: 60_000 });
  const held = () =>
    page.evaluate(() => {
      type Gl = { info: { memory: { geometries: number; textures: number }; programs: unknown[] } };
      const { cardScene, listening } = window as unknown as { cardScene: { __r3f: { root: { getState: () => { gl: Gl; internal: { subscribers: unknown[] } } } } }; listening: { count: number } };
      const { gl, internal } = cardScene.__r3f.root.getState();
      return { ...gl.info.memory, programs: gl.info.programs.length, eachFrame: internal.subscribers.length, listeners: listening.count };
    });
  const seen = [];
  for (let round = 0; round < ROUNDS; round++) {
    await page.locator(".cover").click();
    await press("Skip to greeting");
    // Things out of the picture too, or one that is first seen in a later round looks like one too many.
    await page.evaluate(() => (window as unknown as { cardScene: { traverse: (each: (part: { frustumCulled: boolean }) => void) => void } }).cardScene.traverse((part) => { part.frustumCulled = false; }));
    for (const place of ["Explore", "Meet Naji"]) {
      await press(place);
      await page.waitForTimeout(700);
      await press("Back to card");
    }
    await press("About");
    await expect(page.locator(".about")).toHaveAttribute("data-shown", "true");
    await page.keyboard.press("Escape");
    await press("Close the card");
    await page.waitForTimeout(300);
    seen.push(await held());
  }
  console.log(seen.map((s) => JSON.stringify(s)).join("\n"));
  // The first rounds fetch things for the first time. After that it stays level.
  expect(seen[ROUNDS - 1]).toEqual(seen[2]);
});
