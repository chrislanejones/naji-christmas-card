// Everyone has their own link: christmas.chrislanejones.com/7f3a9c2e. The names stay on the server, a Convex table
// that Chris fills in on the website's admin page (Christmas Cards), so a name is never in a link or in this code.

const LIST = "https://hardy-fox-765.convex.site/christmas";
const HOME = "christmas.chrislanejones.com";
const PATIENCE = 4000; // ms. After that the card opens without a name

export type Person = { name: string; from: string };

/** AbortSignal.timeout, which Safari has only since 16. */
function giveUpAfter(ms: number) {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
}

/** Who the card is for, or null when this isn't anyone's link. */
export async function whoFor(at: Location): Promise<Person | null> {
  if (atHome(at)) {
    const asked = new URLSearchParams(at.search);
    return { name: tidy(asked.get("to")), from: tidy(asked.get("from")) };
  }
  const code = cardId(at);
  if (!code) return null;
  try {
    const answer = await fetch(`${LIST}?code=${code}`, { signal: giveUpAfter(PATIENCE) });
    if (!answer.ok) throw new Error(String(answer.status));
    const { card } = (await answer.json()) as { card: { name?: unknown } | null };
    return card && { name: tidy(card.name), from: "" };
  } catch {
    return { name: "", from: "" }; // the list can't be reached: better a card without a name than a shut door
  }
}

/** Chris looks at a card from the admin page. That isn't counted anywhere. */
export const looking = (at: Location) => /[?&]look\b/.test(at.search);

let told = false;
/**
 * Tells the list that this person's card has been opened, so the admin page can say so. Once a visit, only from the real card,
 * and not when Chris looks at it from the admin page. If it doesn't get there, the card doesn't notice.
 */
export function tellOpened(at: Location) {
  const code = cardId(at);
  if (told || !code || at.hostname !== HOME || looking(at)) return;
  told = true;
  fetch(`${LIST}/opened?code=${code}`, { method: "POST", keepalive: true }).catch(() => {});
}

/** On our own computers there is no door, and ?to=Bob&from=Becky puts the names on. ?door puts the door back. */
const atHome = (at: Location) => ["localhost", "127.0.0.1"].includes(at.hostname) && !/[?&]door\b/.test(at.search);

export const mayBeLink = (at: Location) => atHome(at) || Boolean(cardId(at));

/** The random part of somebody's link. */
export const cardId = (at: Location) => /\/([0-9a-f]{8})\/?$/.exec(at.pathname.toLowerCase())?.[1];

/** Only what a name has, and no more than fits. */
const tidy = (raw: unknown) =>
  (typeof raw === "string" ? raw : "")
    .replace(/[^\p{L}\p{M}\s'’.,&-]/gu, "")
    .trim()
    .slice(0, 40);
