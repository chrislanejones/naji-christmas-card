import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What Google would be told from this address. */
async function told(hostname: string, path: string, ...done: string[]) {
  const scripts: { src: string }[] = [], page: { dataLayer?: ArrayLike<unknown>[] } = {};
  vi.stubGlobal("location", { hostname, pathname: path.split("?")[0], search: path.split("?")[1] ? `?${path.split("?")[1]}` : "", href: `https://${hostname}${path}` });
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", { title: "Merry Christmas, Bob", createElement: () => ({}), head: { append: (s: { src: string }) => scripts.push(s) } });
  const { count } = await import("../../src/count");
  for (const what of done) count(what as Parameters<typeof count>[0]);
  vi.runAllTimers();
  return { scripts, lines: (page.dataLayer ?? []).map((line) => Array.from(line)) };
}

describe("counting visits", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("counts each thing once, by the code of the card, and never tells a name", async () => {
    const { scripts, lines } = await told("christmas.chrislanejones.com", "/7f3a9c2e", "page_view", "card_opened", "card_opened", "explore");
    expect(scripts).toHaveLength(1);
    expect(lines.filter(([what]) => what === "event").map(([, name]) => name)).toEqual(["page_view", "card_opened", "explore"]);
    expect(JSON.stringify(lines)).not.toContain("Bob");
    expect(JSON.stringify(lines)).toContain('"page_location":"https://christmas.chrislanejones.com/"');
  });

  it("knows a card by its code", async () => {
    const ids = async (path: string) => (await told("christmas.chrislanejones.com", path, "card_opened", "card_finished")).lines.filter(([what]) => what === "event").map(([, , more]) => (more as { card_id: string }).card_id);
    expect(await ids("/7f3a9c2e")).toEqual(["7f3a9c2e", "7f3a9c2e"]);
    vi.resetModules();
    expect(await ids("/")).toEqual(["none", "none"]);
    vi.resetModules();
    expect(await ids("/7f3a9c2e?look")).toEqual([]);
  });

  it("counts nothing anywhere else", async () => {
    expect(await told("localhost", "/", "page_view", "card_opened")).toEqual({ scripts: [], lines: [] });
  });
});
