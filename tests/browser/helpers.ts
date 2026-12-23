import type { Page } from "@playwright/test";

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** The parts of the card's insides these tests look at (world/forTests.ts, world/Ease.tsx). */
type Insides = {
  cardShow: { t: number; state: string };
  cardRide: { x: number; z: number };
  cardLook: { x: number; z: number };
  cardSteady: { now: { sharp: number; cut: number }; hopeless: () => boolean; frame: (seconds: number) => boolean };
  cardEased: { cut: number };
  cardDrive: { at: { toArray: () => number[] } };
  cardScene: { __r3f: { root: { getState: () => { camera: { position: { toArray: () => number[] } }; viewport: { dpr: number }; gl: { getContext: () => WebGLRenderingContext; getPixelRatio: () => number } } } } };
};
export const inside = <T, A = undefined>(page: Page, look: (w: Insides, arg: A) => T, arg?: A) =>
  page.evaluate(([look, arg]) => (0, eval)(`(${look})`)(window, arg) as T, [look.toString(), arg] as const);

/** Open, skip to the greeting, and go for a ride. */
export async function ride(page: Page) {
  await page.goto("/?to=Bob&from=Becky");
  await page.locator(".cover").click();
  await button(page, "Skip to greeting").click({ timeout: 60_000 });
  await button(page, "Explore").click();
}
