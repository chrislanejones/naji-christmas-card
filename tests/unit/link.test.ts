import { afterEach, beforeEach, expect, it, vi } from "vitest";

const at = (href: string) => new URL(href) as unknown as Location;
const asked = vi.fn<typeof fetch>(() => Promise.reject(new Error("offline")));
let tellOpened: (at: Location) => void;

beforeEach(async () => {
  vi.resetModules();
  asked.mockClear();
  vi.stubGlobal("fetch", asked);
  ({ tellOpened } = await import("../../src/link"));
});
afterEach(() => vi.unstubAllGlobals());

it("says once that this card was opened, and doesn't mind when it can't", () => {
  tellOpened(at("https://christmas.chrislanejones.com/7f3a9c2e"));
  tellOpened(at("https://christmas.chrislanejones.com/7f3a9c2e"));
  expect(asked).toHaveBeenCalledOnce();
  expect(asked.mock.calls[0]).toEqual([expect.stringMatching(/\/christmas\/opened\?code=7f3a9c2e$/), { method: "POST", keepalive: true }]);
});

it.each(["https://christmas.chrislanejones.com/7f3a9c2e?look", "https://christmas.chrislanejones.com/", "http://localhost:5173/7f3a9c2e"])("says nothing from %s", (href) => {
  tellOpened(at(href));
  expect(asked).not.toHaveBeenCalled();
});
