import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What Google would be told from this address. */
async function told(hostname: string, path: string, ...done: string[]) {
  const scripts: { src: string }[] = [], page: { dataLayer?: ArrayLike<unknown>[] } = {};
  vi.stubGlobal("location", { hostname, pathname: path, href: `https://${hostname}${path}` });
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

  it("counts each thing once, and never tells whose card it is", async () => {
    const { scripts, lines } = await told("christmas.chrislanejones.com", "/7f3a9c2e", "page_view", "card_opened", "card_opened", "explore");
    expect(scripts).toHaveLength(1);
    expect(lines.filter(([what]) => what === "event").map(([, name]) => name)).toEqual(["page_view", "card_opened", "explore"]);
    expect(JSON.stringify(lines)).not.toMatch(/7f3a9c2e|Bob/);
    expect(JSON.stringify(lines)).toContain('"page_location":"https://christmas.chrislanejones.com/"');
  });

  it("counts nothing anywhere else", async () => {
    expect(await told("localhost", "/", "page_view", "card_opened")).toEqual({ scripts: [], lines: [] });
  });
});
