import { expect, it } from "vitest";
import { makeTemper, PEACE } from "../../src/temper";

it("a martin has had enough at every sixth knock or so, and never twice in four minutes", () => {
  const knock = makeTemper(() => 0.5); // six each time
  const mad: number[] = [];
  for (let k = 1; k <= 200; k++) if (knock(k * 3)) mad.push(k * 3); // one every three seconds
  expect(mad[0]).toBe(18);
  expect(mad.length).toBeGreaterThan(2);
  for (let i = 1; i < mad.length; i++) expect(mad[i] - mad[i - 1]).toBeGreaterThanOrEqual(PEACE);
});

it("slow knocks count too, and it takes five to seven", () => {
  for (const [dice, many] of [[0, 5], [0.5, 6], [0.99, 7]]) {
    const knock = makeTemper(() => dice);
    expect(Array.from({ length: 14 }, (_, k) => knock(k * 300)).flatMap((mad, k) => (mad ? [k + 1] : []))).toEqual([many, many * 2].filter((k) => k <= 14));
  }
});
