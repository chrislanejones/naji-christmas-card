// On the closed card: how much gets drawn. Goes round High, Medium and Low, for whoever wants more or less than strong.ts picked.
import { Triangle } from "lucide-react";
import { choose, level } from "./strong";

const NAMES = ["Low", "Medium", "High"];

export function TriangleButton() {
  const next = (level + 2) % 3;
  return (
    <button onClick={() => choose(next)} aria-label={`${NAMES[level]} triangles. Switch to ${NAMES[next].toLowerCase()}`} title={`Switch to ${NAMES[next].toLowerCase()} triangles`}>
      <Triangle aria-hidden="true" />
      <span>{NAMES[level]}</span>
    </button>
  );
}
