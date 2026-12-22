import { ArrowLeft, Gamepad2, Info, Music, Play, Rotate3d, RotateCcw, SkipForward, Volume2, VolumeOff, X } from "lucide-react";
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { download, restartDownloads } from "./downloads";
import { Made } from "./Made";
import { canPlay, sound } from "./sound";
import { SaveCard } from "./Save";
import { level, treats } from "./quality";
import { HorseHead } from "./Icons";
import { Pad, ResetView } from "./Pad";
import { useRideKeys } from "./ride";
import { peel, show, TIME, unfold } from "./show";
import { Wreath } from "./Wreath";

const BASE = import.meta.env.BASE_URL;

// three.js loads in its own file, so the cover shows right away. It and the farm's files start
// loading at once, while the card is still closed.
const loadWorld = () => import("./World");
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
const GREETING = "Merry Christmas from Chris, Becky, Naji and the cats";

// For tests and the video recorder: the card's clock, from the browser console.
if (import.meta.env.DEV) Object.assign(window, { cardShow: show, cardTime: TIME });


/** `name` goes on the cover, and `from` under it. Either may be empty. */
export function App({ name, from }: { name: string; from: string }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false); // the scene is ready: the show starts, the wreath fades
  const [gone, setGone] = useState(false); // the wreath has faded out
  const [settled, setSettled] = useState(false);
  const [failed, setFailed] = useState(!has3D);
  const [flipped, setFlipped] = useState(false); // About is open
  const [still, setStill] = useState(false); // the camera has reached About, and rests there
  const [exploring, setExploring] = useState(false); // riding Naji around the farm
  const [music, setMusic] = useState(false); // starts as the card is clicked open, unless they have turned it off
  const [played, setPlayed] = useState(false); // the song has played through: the button offers it again
  const [quiet, setQuiet] = useState(false); // they turned Music off, before opening or after: it stays off
  const [sounds, setSounds] = useState(true); // hooves, wind and the rest, wherever you are down with him: on until they turn it off
  const [barn, setBarn] = useState(false); // the sign, the portrait, the TV and the ball
  const [hint, setHint] = useState(true); // how to ride, until it is closed or times out
  const [looking, setLooking] = useState(false); // Explore: at the rope in the barn, looking at Grandma's nativity
  const [viewing, setViewing] = useState(false); // Meet Naji: turning round him
  const [viewHint, setViewHint] = useState(true);
  const [found, setFound] = useState({ words: "", n: 0 }); // the big words after a treat or the ice bucket
  const [fading, setFading] = useState(false); // Replay: the farm is fading out
  const [takeover, setTakeover] = useState(false); // the 3D card has taken over from the page's closed card
  const [World, setWorld] = useState(() => lazy(loadWorld));
  const cover = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const backToCard = useRef<HTMLButtonElement>(null);

  const toBarn = useRef(0);
  const goBack = useCallback(() => {
    clearTimeout(toBarn.current);
    setFading(false);
    setLooking(false);
    setExploring(false);
    setViewing(false);
  }, []);

  const playMusic = (on: boolean) => {
    setMusic(on);
    setPlayed(false);
    sound.music(on, () => {
      setMusic(false);
      setPlayed(true);
    });
  };
  const openCard = () => {
    if (open) return;
    setOpen(true);
    if (canPlay && !quiet) playMusic(true); // browsers allow it: this is a click
    setSettled(false);
    setFull(false);
    setGone(false);
    // Reduced motion: straight to the words, still snow.
    show.t = calm ? TIME.end : 0;
    unfold.u = calm ? 1 : 0; // the cover swings open from where it stands
    show.state = "opening"; // the clock waits for the wreath and the cover
  };

  const closeCard = () => {
    playMusic(false);
    setOpen(false);
    goBack();
    setFlipped(false);
    setStill(false);
    setSettled(false);
    setFull(false);
    setGone(false);
    setTakeover(false);
    show.state = "closed";
    show.t = 0;
    peel.on = false;
    peel.u = 0;
    unfold.hold = 0;
    setFading(false);
  };

  const replay = () => {
    if (fading) return;
    // Back to the closed card: the farm fades to the green table, and the card lies there shut for
    // a moment, then swings open again by itself.
    const start = () => {
      setSettled(false);
      setFading(false);
      peel.u = 0; // if the camera was still on its way back
      unfold.u = 0;
      unfold.hold = 0.9;
      show.t = 0;
      show.state = "waiting"; // the clock starts once the cover is open
    };
    if (calm) return start();
    setFading(true);
    setTimeout(() => show.state === "done" && start(), 320);
  };

  const tryAgain = () => {
    loadWorld()
      .then((m) => m.forgetDownloads())
      .catch(() => {});
    restartDownloads().catch(() => {});
    setWorld(() => lazy(loadWorld));
    setReady(false);
    setFull(false);
    setGone(false);
    setFailed(false);
    show.t = calm ? TIME.end : 0;
    show.state = open ? "opening" : "closed";
  };

  const onReady = useCallback(() => setReady(true), []);
  const onSettled = useCallback(() => setSettled(true), []);
  const onShown = useCallback(() => setTakeover(true), []);
  const onPeeled = useCallback(() => setStill(true), []);
  const onFound = useCallback((words: string) => setFound((last) => ({ words, n: last.n + 1 })), []);
  const onFull = useCallback(() => {
    setFull(true);
    if (calm) setGone(true); // reduced motion: no fade, the wreath goes at once
    if (show.state === "opening") show.state = "waiting";
  }, []);

  // Closing hands focus back to the cover; a replay hands it to Skip.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) cover.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Opening leaves focus on the cover, which is out of reach now: hand it to Skip, or Close.
    const lost = document.activeElement === document.body || document.activeElement === cover.current;
    if (open && !settled && lost) (skip.current ?? close.current)?.focus();
  }, [open, settled, full]);


  // About glides the camera over to its own pages. With no 3D, the picture card turns over
  // instead. With reduced motion either one just swaps sides.
  const turnOver = (from: HTMLButtonElement) => {
    opener.current = from;
    setFlipped(true);
    if (failed) {
      if (calm) setStill(true);
    } else peel.on = true;
  };
  const turnBack = useCallback(() => {
    peel.on = false;
    setFlipped(false);
    setStill(false);
  }, []);
  // Explore: ride him with the keys or the pad. Back to card (or Escape) returns to the greeting.
  useRideKeys(exploring || viewing);
  const explore = (from: HTMLButtonElement) => {
    opener.current = from;
    peel.u = 0;
    setExploring(true);
    setFound((last) => ({ ...last, words: "" }));
    if (canPlay && !quiet) playMusic(true); // Explore's own song, even if the first one is over
    if (treats()) setBarn(true); // the first time, this fetches what is in the barn
  };
  useEffect(() => sound.ride(exploring), [exploring]);
  // Meet Naji: the camera comes down to him, and a drag, a scroll or the arrow keys turn it round him.
  const viewHorse = (from: HTMLButtonElement) => {
    opener.current = from;
    peel.u = 0;
    setViewing(true);
  };
  const away = exploring || viewing;
  useEffect(() => sound.effects(away && sounds), [away, sounds]);
  // The hint's button: the farm fades out, and comes back with him at the rope in front of Grandma's nativity.
  const visitBarn = () => {
    backToCard.current?.focus(); // the hint goes, and its button with it
    if (calm) return setLooking(true);
    setFading(true);
    toBarn.current = window.setTimeout(() => {
      setLooking(true);
      setFading(false);
    }, 320);
  };
  const onLooked = useCallback(() => {
    delete until.ride; // now the hint has its 20 seconds
    setLooking(false);
  }, []);
  const wasExploring = useRef(false);
  useEffect(() => {
    if (away) backToCard.current?.focus();
    else if (wasExploring.current) opener.current?.focus();
    wasExploring.current = away;
    if (!away) return;
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") goBack();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [away, goBack]);

  const wasFlipped = useRef(false);
  useEffect(() => {
    if (wasFlipped.current && !flipped) opener.current?.focus();
    wasFlipped.current = flipped;
  }, [flipped]);

  const loading = open && !gone && !failed;
  const done = open && (settled || failed);
  const things = level === 0 ? "" : barn ? " Knock the hay around and visit the hens." : " Go knock the hay around!";

  const loader = loading ? (
    <div className="card-loader" data-leaving={full} onAnimationEnd={(e) => e.target === e.currentTarget && setGone(true)}>
      <Wreath ready={ready} onFull={onFull} />
    </div>
  ) : undefined;

  return (
    <main className="table">
      <h1 className="sr-only">A Christmas card from Chris, Becky, Naji and the cats</h1>
      {/* The card lies open on the green table: the whole window is the 3D view. */}
      {!failed && (
        <div className="scene" role="img" aria-label={sceneWords} data-shown={open && takeover} data-fading={fading}>
          <Boundary onError={() => setFailed(true)}>
            <Suspense fallback={null}>
              <World
                calm={calm}
                open={open}
                name={name}
                from={from}
                made={flipped}
                still={still && flipped}
                explore={exploring}
                visit={viewing}
                looking={looking}
                onLooked={onLooked}
                barn={barn}
                loader={loader}
                onShown={onShown}
                onReady={onReady}
                onSettled={onSettled}
                onPeeled={onPeeled}
                onFound={onFound}
              />
            </Suspense>
          </Boundary>
        </div>
      )}

      {/* The closed card: 5 by 7, standing a little open. The 3D card takes over once opened. */}
      <div className="closed" data-gone={open && (takeover || failed)}>
        <div className="under" aria-hidden="true" />
        <button ref={cover} className="cover" data-open={open} data-named={name.length > 22 ? "long" : Boolean(name)} inert={open} onClick={openCard}>
          <img className="art" src={`${BASE}naji-hat.webp`} alt="" width={400} height={400} />
          <span className="greeting">Merry Christmas{name && `, ${name}`}</span>
          {from && <span className="from">from {from}</span>}
          <span className="hint">
            <span className="click">Click</span>
            <span className="tap">Tap</span> to open the card{canPlay && !quiet && ", play music"} and see Naji gallop
            {canPlay && quiet && <span className="plays">Music is off</span>}
          </span>
        </button>
      </div>

      <div className="overlay" data-hidden={flipped} inert={!open || flipped}>
        <p className="sr-only" role="status">
          {settled ? GREETING : full ? "The card is open. Naji is galloping round his snowy farm. You can skip to the greeting." : ""}
        </p>
        {exploring && (
          <div className="riding">
            <div role="status">
              {found.words && (
                <p key={found.n} className="found" onAnimationEnd={() => setFound((last) => ({ ...last, words: "" }))}>
                  {found.words}
                </p>
              )}
            </div>
            {looking && <p className="quiet-line">This was the Christmas display in Grandma’s front yard.</p>}
            {hint && !looking && !fading && (
              <Hint
                name="ride"
                icon={<Gamepad2 aria-hidden="true" />}
                onGone={(byHand) => {
                  setHint(false);
                  if (byHand) backToCard.current?.focus(); // its own button has gone
                }}
              >
                <span className="click">Arrow keys to ride, down to back up, down and a side to turn round.{things}</span>
                <span className="tap">Left pad rides, and the view follows. Hold the right pad to look around.{things}</span>
                {barn && (
                  <button className="go" onClick={visitBarn}>
                    Visit the barn
                  </button>
                )}
              </Hint>
            )}
            <Pad />
            <ResetView />
            <Pad view />
          </div>
        )}
        {viewing && viewHint && (
          <div className="riding">
            <Hint
              name="view"
              icon={<Rotate3d aria-hidden="true" />}
              onGone={(byHand) => {
                setViewHint(false);
                if (byHand) backToCard.current?.focus();
              }}
            >
              <span className="click">Drag to go round him, or use the arrow keys. Scroll to come closer.</span>
              <span className="tap">Slide your thumb to go round him. Pinch to come closer.</span>
            </Hint>
          </div>
        )}
      </div>

      {/* Shut, the card already offers its Music button, so nobody is surprised by a song. */}
      {!open && canPlay && (
        <div className="bar">
          <div className="sound">
            <button aria-pressed={!quiet} aria-label="Music" title={quiet ? "Open it with music" : "Open it without music"} onClick={() => setQuiet(!quiet)}>
              <Music>{quiet && <path d="m2 2 20 20" />}</Music>
              <span>Music</span>
            </button>
          </div>
        </div>
      )}

      {/* Every button in one row, the sound ones last. On phones they are squares, icon over word (style.css). */}
      {open && (
        <div className="bar">
          <div className="row" data-hidden={flipped} inert={flipped}>
            {away ? (
              <button ref={backToCard} className="back-to-card" onClick={goBack}>
                <ArrowLeft />
                <span>Back to card</span>
              </button>
            ) : (
              <button ref={close} className="close" onClick={closeCard}>
                <X />
                <span>Close the card</span>
              </button>
            )}
            {full && !settled && !failed && (
              <button
                ref={skip}
                className="skip"
                onClick={() => {
                  show.t = TIME.end;
                  close.current?.focus(); // Skip goes away once the words settle
                }}
              >
                <SkipForward />
                <span>Skip to greeting</span>
              </button>
            )}
            {done && (
              <nav className="links" aria-label="More" hidden={away}>
                {!failed && (
                  <button onClick={replay}>
                    <RotateCcw />
                    <span>Replay</span>
                  </button>
                )}
                {!failed && (
                  <button onClick={(e) => explore(e.currentTarget)}>
                    <HorseHead />
                    <span>Explore</span>
                  </button>
                )}
                {!failed && (
                  <button onClick={(e) => viewHorse(e.currentTarget)}>
                    <Rotate3d />
                    <span>Meet Naji</span>
                  </button>
                )}
                <button onClick={(e) => turnOver(e.currentTarget)}>
                  <Info />
                  <span>About</span>
                </button>
                {!failed && <SaveCard />}
              </nav>
            )}
          </div>
          {canPlay && (
            <div className="sound">
              {away && (
                <button aria-pressed={sounds} aria-label="Sounds" title={sounds ? "Turn the sounds off" : "Turn the sounds on"} onClick={() => setSounds(!sounds)}>
                  {sounds ? <Volume2 /> : <VolumeOff />}
                  <span>Sounds</span>
                </button>
              )}
              <button
                aria-pressed={played ? undefined : music}
                aria-label={played ? "Play the song again" : "Music"}
                title={played ? "Play the song again" : music ? "Turn the music off" : "Turn the music on"}
                onClick={() => {
                  setQuiet(music);
                  playMusic(!music);
                }}
              >
                {/* Lucide has no crossed-out note, so this is theirs with their slash. */}
                {played ? <Play /> : <Music>{!music && <path d="m2 2 20 20" />}</Music>}
                <span>{played ? "Play again" : "Music"}</span>
              </button>
            </div>
          )}
        </div>
      )}


      {/* The words on About's page, once the camera is there. */}
      {done && !failed && <Made back={false} shown={flipped && still} onBack={turnBack} />}

      {/* No 3D: the picture card, and About on its back. */}
      <div className="stage">
        <div
          className="card"
          data-flipped={flipped && failed}
          data-shown={open && failed}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === "transform" && flipped) setStill(true);
          }}
        >
          {failed && open && <Fallback canRetry={has3D} onRetry={tryAgain} />}
          {done && failed && <Made back shown={flipped} onBack={turnBack} />}
        </div>
      </div>
    </main>
  );
}

const HINT = 20_000;
const until: Record<string, number> = {};

/** How to ride, or to look round him. It goes away by itself 20 seconds after it first showed, or with its x. Going out and coming back doesn't start it over. */
function Hint({ name, icon, children, onGone }: { name: string; icon: ReactNode; children: ReactNode; onGone: (byHand: boolean) => void }) {
  const gone = useRef(onGone);
  useEffect(() => {
    until[name] ??= performance.now() + HINT;
    const timer = setTimeout(() => gone.current(false), Math.max(0, until[name] - performance.now()));
    return () => clearTimeout(timer);
  }, [name]);
  return (
    <div className="hint-ride">
      {icon}
      <p>{children}</p>
      <button className="hide" aria-label="Hide this hint" onClick={() => onGone(true)}>
        <X />
      </button>
    </div>
  );
}

const sceneWords =
  "The card lies open on a green table and a snowy farm grows up out of it like a pop-up card. " +
  "Naji, a chestnut horse in a Santa hat and red blanket, gallops out of a barn hung with Christmas lights. " +
  "He gallops round the hay and down the hill, and as he hops the low rail of the field fence the view hovers up over the card " +
  "until it looks straight down on “Merry Christmas from Chris, Becky, Naji and the cats”, writing itself in red felt on the snow, " +
  "while he finishes his laps and stops to look at an iced-over water trough with an old milk jug floating in it.";

/** The same view as the end of the card, as a picture, with the words also as text. */
function Fallback({ canRetry, onRetry }: { canRetry: boolean; onRetry: () => void }) {
  return (
    <div className="fallback">
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={`${BASE}reveal-tall.webp`} />
        <img src={`${BASE}reveal-wide.webp`} alt="“Merry Christmas from Chris, Becky, Naji and the cats” in red felt letters on a snowy hill." />
      </picture>
      <p className="fallback-words">
        Merry Christmas <span>from Chris, Becky, Naji and the cats</span>
      </p>
      {canRetry ? (
        <button onClick={onRetry}>Try again</button>
      ) : (
        <p className="fallback-note">This browser can’t show the 3D farm, so here’s the picture.</p>
      )}
    </div>
  );
}

/** A download or the 3D view failed: show the picture version instead of a blank card. */
class Boundary extends Component<{ onError: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}
