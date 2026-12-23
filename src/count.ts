// Counts visits with the same Google Analytics as chrislanejones.com, and only on the real card. Google never gets a name:
// it is told the plain address, what was done, and the code in the link as `card_id`, so it can count by card. Loads after the
// card is opened or after ten seconds, so it never slows the opening, and if it is blocked the card doesn't notice.
import { cardId, looking } from "./link";

const ID = "G-4RZ5XQXZ9Y";
const HOME = "christmas.chrislanejones.com";
const IDLE = 10_000; // ms

type Done = "page_view" | "card_opened" | "greeting_seen" | "card_finished" | "explore" | "meet_naji" | "about" | "card_saved" | "still_card";

const lines: unknown[] = [];
const said = new Set<Done>();
let loading = false;

/** Google reads the list by its `arguments`, so a plain array won't do. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function tell(..._what: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  lines.push(arguments);
}

function load() {
  if (loading) return;
  loading = true;
  Object.assign(window, { dataLayer: lines });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(script);
}

/** Once each, for every visit. */
export function count(done: Done) {
  if (location.hostname !== HOME || looking(location) || said.has(done)) return;
  if (!said.size) {
    const plain = { page_location: `https://${HOME}/`, page_referrer: "", page_title: "Christmas card" };
    tell("js", new Date());
    tell("set", plain);
    tell("config", ID, { ...plain, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    setTimeout(load, IDLE);
  }
  said.add(done);
  tell("event", done, { card_id: cardId(location) ?? "none" });
  if (done !== "page_view") setTimeout(load, 3000); // the card is unfolding just now
}
