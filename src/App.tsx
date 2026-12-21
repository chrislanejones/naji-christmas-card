import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { download, restartDownloads } from "./downloads";
import { show, TIME } from "./show";
import { Wreath } from "./Wreath";

const BASE = import.meta.env.BASE_URL;

// three.js loads in its own file, so the cover shows right away. It and the farm's files start
// loading at once, while the card is still closed.
const loadWorld = () => import("./World");
download().catch(() => {}); // a failure shows up again where the 3D scene waits for the files

/** ?to=Bob on the link puts "Merry Christmas, Bob" on the cover. */
function nameFromLink() {
  const to = new URLSearchParams(window.location.search).get("to") ?? "";
  return to
    .replace(/[^\p{L}\p{M}\s'’.&-]/gu, "")
    .trim()
    .slice(0, 40);
}

function canDraw3D() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

const name = nameFromLink();
const has3D = canDraw3D();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GREETING = "Merry Christmas from Chris, Becky and Naji";

// For tests and the video recorder: the card's clock, from the browser console.
if (import.meta.env.DEV) Object.assign(window, { cardShow: show, cardTime: TIME });

type Panel = "naji" | "made";

export function App() {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false); // the scene is ready: the show starts, the wreath fades
  const [gone, setGone] = useState(false); // the wreath has faded out
  const [settled, setSettled] = useState(false);
  const [failed, setFailed] = useState(!has3D);
  const [World, setWorld] = useState(() => lazy(loadWorld));
  const cover = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const dialogs = useRef<Record<Panel, HTMLDialogElement | null>>({ naji: null, made: null });

  const openCard = () => {
    if (open) return;
    setOpen(true);
    setSettled(false);
    setFull(false);
    setGone(false);
    // Reduced motion: straight to the words, still snow.
    show.t = calm ? TIME.end : 0;
    show.state = "opening"; // the clock waits for the wreath
  };

  const closeCard = () => {
    setOpen(false);
    setSettled(false);
    setFull(false);
    setGone(false);
    show.state = "closed";
    show.t = 0;
  };

  const replay = () => {
    setSettled(false);
    show.t = 0;
    show.state = "playing";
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
  useEffect(() => {
    if (open && !settled && document.activeElement === document.body) skip.current?.focus();
  }, [open, settled]);

  const showPanel = (panel: Panel, from: HTMLButtonElement) => {
    opener.current = from;
    dialogs.current[panel]?.showModal();
  };
  const panelClosed = () => opener.current?.focus();

  const loading = open && !gone && !failed;
  const done = open && (settled || failed);

  return (
    <main className="table">
      <div className="stage">
        <div className="card">
          <div className="inside" inert={!open}>
            {!failed && (
              <div className="scene" role="img" aria-label={sceneWords}>
                <Boundary onError={() => setFailed(true)}>
                  <Suspense fallback={null}>
                    <World calm={calm} onReady={onReady} onSettled={onSettled} />
                  </Suspense>
                </Boundary>
              </div>
            )}
            {loading && (
              <div
                className="loading"
                data-leaving={full}
                onAnimationEnd={(e) => e.target === e.currentTarget && setGone(true)}
              >
                <img src={`${BASE}opening.jpg`} alt="" onError={(e) => (e.currentTarget.hidden = true)} />
                <Wreath ready={ready} onFull={onFull} />
              </div>
            )}
            {failed && <Fallback canRetry={has3D} onRetry={tryAgain} />}
            <p className="sr-only" role="status">
              {settled ? GREETING : ""}
            </p>
            <button className="close" onClick={closeCard}>
              Close the card
            </button>
            {open && full && !settled && !failed && (
              <button ref={skip} className="skip" onClick={() => (show.t = TIME.end)}>
                Skip to greeting
              </button>
            )}
          </div>
          <button ref={cover} className="cover" data-open={open} inert={open} onClick={openCard}>
            <img className="art" src={`${BASE}naji-hat.jpg`} alt="" width={400} height={400} />
            <span className="greeting">Merry Christmas{name && `, ${name}`}</span>
            <span className="hint">
              <span className="click">Click the card to open</span>
              <span className="tap">Tap the card to open</span>
            </span>
          </button>
        </div>
        {done && (
          <nav className="links" aria-label="More">
            {!failed && <button onClick={replay}>Replay</button>}
            <button onClick={(e) => showPanel("naji", e.currentTarget)}>Meet Naji</button>
            <button onClick={(e) => showPanel("made", e.currentTarget)}>How this was made</button>
          </nav>
        )}
      </div>

      <dialog ref={(d) => void (dialogs.current.naji = d)} onClose={panelClosed} aria-labelledby="naji-title">
        <h2 id="naji-title">Meet Naji</h2>
        <p>
          Naji is a chestnut Arabian gelding. His name means “survivor.” He lives in Florida, so this is the
          most snow he’s ever going to see.
        </p>
        <p>The Santa hat and the red blanket are new. He’s putting up with them.</p>
        <form method="dialog">
          <button>Close</button>
        </form>
      </dialog>
      <dialog ref={(d) => void (dialogs.current.made = d)} onClose={panelClosed} aria-labelledby="made-title">
        <h2 id="made-title">How this was made</h2>
        <ul>
          <li>I built Naji in Blender from photos of the real horse, down to the shape of his head.</li>
          <li>He has 47 bones and about 85,000 hairs. The web copy trims him to 39,000 triangles so he loads on a phone.</li>
          <li>The farm’s sunlight was worked out in Blender and painted onto the farm, so your phone only has to light Naji.</li>
          <li>The words follow the same pen path as the cursive letters, one stroke at a time.</li>
          <li>The page runs on React Three Fiber.</li>
        </ul>
        <form method="dialog">
          <button>Close</button>
        </form>
      </dialog>
    </main>
  );
}

const sceneWords =
  "Naji, a chestnut horse in a Santa hat and red blanket, gallops out of a red barn across a snowy farm. " +
  "The view rises over the hill as “Merry Christmas from Chris, Becky and Naji” writes itself in red felt on the snow.";

/** The same view as the end of the card, as a picture, with the words also as text. */
function Fallback({ canRetry, onRetry }: { canRetry: boolean; onRetry: () => void }) {
  return (
    <div className="fallback">
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={`${BASE}reveal-tall.jpg`} />
        <img src={`${BASE}reveal-wide.jpg`} alt="“Merry Christmas from Chris, Becky and Naji” in red felt letters on a snowy hill." />
      </picture>
      <p className="fallback-words">
        Merry Christmas <span>from Chris, Becky and Naji</span>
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
