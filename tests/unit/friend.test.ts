import { expect, it, vi } from "vitest";
import { after } from "../../src/Friend";

it("sends the other horse 6 to 11 minutes after the card is opened", () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  expect(after()).toBe(360);
  random.mockReturnValue(1);
  expect(after()).toBe(660);
  random.mockRestore();
});
