// For Chris to test with: goes round high, medium and low triangle mode. Take it off before the card goes
// out: this file, its line in App.tsx and .triangle in style.css.
import { level } from "./strong";

const NAMES = ["Low", "Medium", "High"];
const EXTRAS = ["slow", "medium", "fast"];

export function TriangleButton() {
  const next = (level + 2) % 3; // high, medium, low, and round again
  // What a device gets is settled as the page opens (strong.ts), so this opens it again.
  const change = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("extras", EXTRAS[next]);
    window.location.replace(url);
  };
  return (
    <button className="triangle" onClick={change} title={`Switch to ${NAMES[next].toLowerCase()} triangle mode`}>
      {NAMES[level]} triangle
    </button>
  );
}
