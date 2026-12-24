// How much the martins put up with. Naji runs into the pole of their house, and every sixth time or so one of them has had
// enough (Martins.tsx). After that there is peace for four minutes, however often he does it.
export const PEACE = 240; // seconds

/** Says at each knock, `now` in seconds, whether that was the one too many. */
export function makeTemper(chance: () => number = Math.random) {
  const some = () => 5 + Math.floor(chance() * 3); // five to seven
  let left = some(), last = -Infinity;
  return (now: number) => {
    left--;
    if (left > 0 || now - last < PEACE) return false;
    left = some();
    last = now;
    return true;
  };
}
