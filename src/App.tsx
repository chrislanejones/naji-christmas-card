// The page: the closed card, the buttons and the words, round one 3D view that is loaded behind them. Where you are in the
// card is in page/flow.ts, and the clock in show.ts. This puts the two together and hands the focus on.
import { lazy, Suspense, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { count } from "./count";
import { download, restartDownloads } from "./downloads";
import { tellOpened } from "./link";
import { Made } from "./Made";
import { Bar, ShutBar, SoundButtons } from "./page/Bar";
import { Cover } from "./page/Cover";
import { Boundary, Fallback } from "./page/Fallback";
import { flow, pictured, shut, type Place } from "./page/flow";
import { ExploreHint, MeetHint, restartHints, RideHint, StillOffer } from "./page/Hints";
import { useFade } from "./page/useFade";
import { useMusic } from "./page/useMusic";
import { Pad, ResetView } from "./Pad";
import { treats } from "./quality";
import { useRideKeys } from "./ride";
import { closeShow, openShow, peel, retryShow, show, skipShow, startShow, TIME } from "./show";
import { canPlay, sound } from "./sound";
import { Wreath } from "./Wreath";

// three.js loads in its own file, so the cover shows right away. It and the farm's files start
// loading at once, while the card is still closed.
const loadWorld = () => import("./World");
const Arcade = lazy(() => import("./page/Arcade").then(({ Arcade }) => ({ default: Arcade })));
download().catch(() => {}); // a failure shows up again where the 3D scene waits for the files

function canDraw3D() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

const has3D = canDraw3D();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GREETING = "Merry Christmas from Chris, Becky, Naji (the horse) and the cats";

// For tests and the video recorder: the card's clock, from the browser console.
if (import.meta.env.DEV) Object.assign(window, { cardShow: show, cardTime: TIME });

type HintState = "up" | "over" | "closed";
const again = (hint: HintState): HintState => (hint === "closed" ? hint : "up");

/** `name` goes on the cover, and `from` under it. Either may be empty. */
export function App({ name, from }: { name: string; from: string }) {
  const [now, step] = useReducer(flow, has3D, shut);
  const { open, all, settled, place } = now, failed = pictured(now); // for the page it makes no difference why the picture is up
  const exploring = place === "explore", meeting = place === "meet", about = place === "about", away = exploring || meeting;
  const [World, setWorld] = useState(() => lazy(loadWorld));
  const music = useMusic();
  const fade = useFade();
  const [sounds, setSounds] = useState(true); // hooves, wind and the rest, wherever you are down with him: on until they turn it off
  const [barn, setBarn] = useState(false); // the sign, the portrait, the TV and the ball: fetched the first time you ride
  const [noNativity, setNoNativity] = useState(false);
  const [rideHint, setRideHint] = useState<HintState>("up");
  const [invite, setInvite] = useState(true); // the invitation to explore, at the end of the show
  const [tv, setTv] = useState(false); // the game on the barn's TV has the screen
  const playing = tv && exploring && !failed;
  const [padUsed, setPadUsed] = useState(false);
  const [meetHint, setMeetHint] = useState<HintState>("up");
  const [found, setFound] = useState({ words: "", n: 0 }); // the big words after a treat or the ice bucket
  const hush = () => setFound((last) => ({ ...last, words: "" }));

  const skipped = useRef(calm); // with reduced motion there is nothing to watch
  useEffect(() => count("page_view"), []);
  useEffect(() => {
    if (open) {
      count("card_opened");
      tellOpened(window.location);
    }
    if (settled && place === "card") count("greeting_seen");
    if (settled && !skipped.current) count("card_finished"); // watched to the end
    if (failed && open) count("still_card");
    if (place !== "card") count(place === "meet" ? "meet_naji" : place);
  }, [open, settled, failed, place]);

  // ------------------------------------------------------------ opening, closing, and starting over

  const openCard = () => {
    if (open) return;
    if (canPlay && !music.quiet) music.play(true); // browsers allow it: this is a click
    openShow(calm);
    skipped.current = calm;
    restartHints();
    setInvite(true);
    step({ type: "open" });
  };
  const closeCard = () => {
    fade.cancel();
    music.stop();
    closeShow();
    step({ type: "close" });
  };
  const tryAgain = () => {
    // The broken scene is off the page by now, so what it had loaded can be let go.
    loadWorld()
      .then((m) => m.forgetDownloads())
      .catch(() => {});
    restartDownloads().catch(() => {});
    setWorld(() => lazy(loadWorld));
    retryShow(open, calm);
    step({ type: "retry" });
  };

  /** The picture card, because they would rather have it. The 3D view goes, and with it all its work and his sounds. The music stays as it was. */
  const goStill = () => {
    fade.cancel();
    peel.on = false;
    step({ type: "still" });
  };
  /** The 3D view can't go on. */
  const giveUp = useCallback(() => {
    fade.cancel(); // or it would go to the barn, behind the picture
    peel.on = false;
    step({ type: "failed" });
  }, [fade]);

  // ------------------------------------------------------------ from the card to him, to About, and back

  const opener = useRef<HTMLButtonElement | null>(null); // the button that took you there
  const backToCard = useRef<HTMLButtonElement>(null);

  const go = (to: Exclude<Place, "card">, pressed: HTMLButtonElement) => {
    fade.cancel();
    opener.current = pressed;
    if (!all) skipped.current = true; // off before the end
    step({ type: "go", place: to });
    // How to get about, for 15 seconds, unless they have put it away.
    restartHints();
    setInvite(false);
    if (to === "explore") setRideHint(again);
    if (to === "meet") setMeetHint(again);
    // With no 3D the picture card turns over instead, which style.css does.
    if (to === "about" && !failed) peel.on = true;
    if (to === "about" && failed && calm) step({ type: "arrived" });
    if (to !== "about") peel.u = 0;
    hush();
    if (to !== "explore") return;
    if (canPlay && !music.quiet) music.play(true); // Explore's own song, even if the first one is over
    if (treats()) setBarn(true);
  };
  const goBack = useCallback(() => {
    setTv(false);
    fade.cancel();
    peel.on = false;
    step({ type: "back" });
  }, [fade]);
  // The hint's button: the farm fades out, and comes back with him at the rope in front of Grandma's nativity.
  const visitBarn = () => {
    backToCard.current?.focus(); // the hint goes, and its button with it
    if (calm) return step({ type: "look" });
    step({ type: "fade" });
    fade.after(() => step({ type: "look" }));
  };

  const onPad = useCallback(() => setPadUsed(true), []);
  useRideKeys(away && !playing);
  useEffect(() => sound.ride(exploring), [exploring]);
  useEffect(() => sound.effects(away && sounds), [away, sounds]);
  useEffect(() => {
    if (!away || playing) return;
    const press = (e: KeyboardEvent) => void (e.key === "Escape" && goBack());
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [away, playing, goBack]);

  // ------------------------------------------------------------ the focus never gets lost with a button that goes

  const cover = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const explore = useRef<HTMLButtonElement>(null);
  const was = useRef({ open: false, place: "card" as Place });
  useEffect(() => {
    // Closing hands it back to the cover, and coming back to the button that took you there.
    if (was.current.open && !open) cover.current?.focus();
    else if (away) backToCard.current?.focus();
    else if (place === "card" && was.current.place !== "card") (opener.current?.isConnected ? opener : close).current?.focus();
    was.current = { open, place };
  }, [open, place, away]);
  useEffect(() => {
    // Opening leaves it on the cover, which is out of reach now: hand it to Skip, or Restart.
    const lost = document.activeElement === document.body || document.activeElement === cover.current;
    if (open && (!all || failed) && lost) (skip.current ?? close.current)?.focus();
  }, [open, all, now.started, failed]);

  useEffect(() => {
    // "Running slowly?" takes a hint's place, and the focus may have been on it.
    if (now.offer && document.activeElement === document.body) (away ? backToCard : close).current?.focus();
  }, [now.offer, away]);

  // ------------------------------------------------------------ what the 3D view says back

  const onReady = useCallback(() => step({ type: "ready" }), []);
  const onStarted = useCallback(() => {
    startShow();
    step({ type: "started", calm });
  }, []);
  const onShown = useCallback(() => step({ type: "taken" }), []);
  const onCue = useCallback((moment: "invite" | "cats") => step({ type: moment }), []);
  const onSettled = useCallback(() => step({ type: "settled" }), []);
  const onPeeled = useCallback(() => step({ type: "arrived" }), []);
  const onFound = useCallback((words: string) => setFound((last) => ({ words, n: last.n + 1 })), []);
  const onNoNativity = useCallback(() => setNoNativity(true), []);
  const onHopeless = useCallback(() => step({ type: "hopeless" }), []);
  const onLooked = useCallback(() => {
    restartHints();
    step({ type: "looked" });
  }, []);

  const onTv = useCallback(() => setTv(true), []);

  /** What you have just found, or who has just seen you. */
  const news = (
    <div role="status">
      {found.words && (
        <p key={found.n} className="found" onAnimationEnd={hush}>
          {found.words}
        </p>
      )}
    </div>
  );
  const board = useRef<HTMLDivElement>(null); // the 3D view lays it on the card (CardModel.tsx)
  const loader = open && !now.wreathGone && !failed && (
    <div className="card-loader" data-leaving={now.started} onAnimationEnd={(e) => e.target === e.currentTarget && step({ type: "wreath gone" })}>
      <Wreath ready={now.ready} onFull={onStarted} />
    </div>
  );

  return (
    <main className="table">
      <h1 className="sr-only">A Christmas card from Chris, Becky, Naji (the horse) and the cats</h1>
      {/* The card lies open on the green table: the whole window is the 3D view. */}
      {!failed && (
        <div className="scene" role="img" aria-label={away ? farmWords : sceneWords} data-shown={open && now.taken} data-fading={now.fading}>
          <Boundary onError={giveUp}>
            <Suspense fallback={null}>
              <World
                calm={calm}
                open={open}
                page={cover}
                made={about}
                still={(about && now.arrived) || playing}
                explore={exploring}
                visit={meeting}
                looking={now.looking}
                barn={barn}
                loader={board}
                onLooked={onLooked}
                onTv={onTv}
                onShown={onShown}
                onReady={onReady}
                onCue={onCue}
                onSettled={onSettled}
                onPeeled={onPeeled}
                onFound={onFound}
                onNoNativity={onNoNativity}
                onLost={giveUp}
                onHopeless={onHopeless}
              />
            </Suspense>
          </Boundary>
          <div ref={board} className="on-board">
            <div>
              <div>{loader}</div>
            </div>
          </div>
        </div>
      )}

      <Cover ref={cover} name={name} from={from} open={open} gone={open && (now.taken || failed)} quiet={music.quiet} onOpen={openCard} />

      <div className="overlay" data-hidden={about} inert={!open || about}>
        <p className="sr-only" role="status">
          {now.looking ? "Naji is in the barn, looking at Grandma’s nativity." : exploring ? RIDING : meeting ? MEETING : settled ? GREETING : now.started ? "The card is open. Naji is galloping round his snowy farm. You can skip to the greeting." : ""}
        </p>
        {open && settled && !failed && place === "card" && invite && !now.offer && (
          <div className="riding">
            <ExploreHint
              onGo={() => explore.current && go("explore", explore.current)}
              onGone={(byHand) => {
                setInvite(false);
                if (byHand) explore.current?.focus();
              }}
            />
          </div>
        )}
        {exploring && (
          <div className="riding">
            {news}
            {now.looking && <p className="quiet-line">This was the Christmas display in Grandma’s front yard.</p>}
            {rideHint === "up" && !now.offer && !now.looking && !now.fading && (
              <RideHint
                riding={padUsed}
                onBarn={barn && !noNativity ? visitBarn : undefined}
                onGone={(byHand) => {
                  setRideHint(byHand ? "closed" : "over");
                  if (byHand) backToCard.current?.focus();
                }}
              />
            )}
            <Pad onUse={onPad} />
            <ResetView />
            <Pad view />
          </div>
        )}
        {now.offer && (
          <div className="riding">
            <StillOffer
              onStill={goStill}
              onGone={() => {
                restartHints(); // the one this took the place of has its full time again
                step({ type: "carry on" });
                (away ? backToCard : close).current?.focus();
              }}
            />
          </div>
        )}
        {meeting && (
          <div className="riding">
            {news}
            {meetHint === "up" && !now.offer && <MeetHint
              onGone={(byHand) => {
                setMeetHint(byHand ? "closed" : "over");
                if (byHand) backToCard.current?.focus();
              }}
            />}
          </div>
        )}
      </div>

      {open ? (
        <Bar
          flow={now}
          music={music}
          sounds={sounds}
          onSounds={() => setSounds(!sounds)}
          explore={explore}
          close={close}
          skip={skip}
          backToCard={backToCard}
          onClose={closeCard}
          onSkip={() => {
            skipShow();
            skipped.current = true;
            close.current?.focus(); // Skip goes away once the words settle
          }}
          onRung={() => step({ type: "rung" })}
          onBack={goBack}
          onGo={go}
        />
      ) : (
        <ShutBar music={music} />
      )}

      {/* The words on About's page, once the camera is there. */}
      {open && all && !failed && <Made back={false} shown={about && now.arrived} onBack={goBack} />}

      {playing && (
        <Boundary onError={() => setTv(false)}>
          <Suspense fallback={null}>
            <Arcade
              tools={<SoundButtons music={music} sounds={sounds} onSounds={() => setSounds(!sounds)} />}
              onExit={() => {
                setTv(false);
                backToCard.current?.focus();
              }}
            />
          </Suspense>
        </Boundary>
      )}

      {/* No 3D: the picture card, and About on its back. */}
      <div className="stage">
        <div
          className="card"
          data-flipped={about && failed}
          data-shown={open && failed}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === "transform") step({ type: "arrived" });
          }}
        >
          {failed && open && <Fallback canRetry={has3D} still={now.still} onRetry={tryAgain} />}
          {open && failed && <Made back shown={about} onBack={goBack} />}
        </div>
      </div>
    </main>
  );
}

/** Said once you are down there with him. The hints on the screen go away again, and the pads are no use without seeing them. */
const RIDING =
  "You are riding Naji. The up arrow key goes forward, left and right turn, and down backs up. Escape goes back to the card. " +
  "In the barn, stop in front of the television to play its game.";
const MEETING = "You are standing with Naji. The arrow keys go round him. Escape goes back to the card.";
const farmWords =
  "Naji, a chestnut horse in a Santa hat and red blanket, on his snowy farm: a red barn hung with Christmas lights, a hen yard, hay bales, " +
  "an iced-over water trough, a horse trailer, an outhouse and a birdhouse on a tall pole.";
const sceneWords =
  "The card lies open on a green table and a snowy farm grows up out of it like a pop-up card. " +
  "Naji, a chestnut horse in a Santa hat and red blanket, gallops out of a barn hung with Christmas lights. " +
  "He gallops round the hay and down the hill, and as he hops a red and white striped rail hung with icicles the view hovers up over the card " +
  "until it looks straight down on “Merry Christmas from Chris, Becky, Naji (the horse) and the cats”, writing itself in red felt on the snow, " +
  "while he finishes his laps and stops to look at an iced-over water trough with an old milk jug floating in it.";
