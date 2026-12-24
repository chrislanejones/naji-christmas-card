// "Donkey vs Horses" (tvGame.ts) over the whole screen, on the curved glass of an old TV. Naji stopped in front of the one in
// the barn. The 3D view rests meanwhile. Exit or Escape goes back to him.
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { sound } from "../sound";
import { HIGH, WIDE } from "../tvArt";
import { makeGame, type Heard, type Part } from "../tvGame";

const BIG = 4; // dots of the glass for each of the game's
const DOME = 0.055; // how much the glass bulges
const FRAME = 1000 / 31; // ms

/** Bends the game's picture over the glass: every row a little shorter toward the top and bottom, then every column toward the sides. */
function glass(out: CanvasRenderingContext2D) {
  const sheet = () => Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH }).getContext("2d")!;
  const flat = sheet(), bent = sheet();
  [bent.canvas.width, bent.canvas.height] = [out.canvas.width, out.canvas.height] = [WIDE * BIG, HIGH * BIG];
  bent.imageSmoothingEnabled = out.imageSmoothingEnabled = false;
  const squeeze = (k: number, n: number) => 1 / (1 + DOME * ((2 * k + 1) / n - 1) ** 2);
  return {
    flat,
    show(time: number) {
      const W = WIDE * BIG, H = HIGH * BIG;
      flat.fillStyle = "rgb(255 255 255 / 0.05)"; // the line that never settles
      flat.fillRect(0, HIGH - ((time * 34) % (HIGH + 40)), WIDE, 14);
      bent.fillStyle = out.fillStyle = "#050507";
      bent.fillRect(0, 0, W, H);
      out.fillRect(0, 0, W, H);
      for (let y = 0; y < HIGH; y++) {
        const w = W * squeeze(y, HIGH);
        bent.drawImage(flat.canvas, 0, y, WIDE, 1, (W - w) / 2, y * BIG, w, BIG);
      }
      bent.fillStyle = "rgb(0 0 0 / 0.3)"; // scan lines
      for (let y = 0; y < HIGH; y++) bent.fillRect(0, y * BIG + BIG - 1, W, 1);
      for (let x = 0; x < WIDE; x++) {
        const h = H * squeeze(x, WIDE);
        out.drawImage(bent.canvas, x * BIG, 0, BIG, H, x * BIG, (H - h) / 2, BIG, h);
      }
    },
  };
}

/** The beeps: notes as [pitch, when, how long], in sixteenths of a second and MIDI. */
const BEEPS: Record<Heard, [number, number, number][]> = {
  pick: [[76, 0, 1]],
  tick: [[64, 0, 2]],
  go: [[76, 0, 6]],
  munch: [[40, 0, 1], [36, 3, 1], [40, 6, 1], [36, 9, 1]],
  bump: [[38, 0, 1], [33, 1, 2]],
  carrot: [[72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 2]],
  slip: [[84, 0, 1], [80, 1, 1], [84, 2, 1], [80, 3, 1]],
  won: [[72, 0, 2], [76, 2, 2], [79, 4, 2], [84, 6, 5]],
  lost: [[70, 0, 3], [58, 3, 4], [70, 8, 3], [58, 11, 6]], // hee haw
  cup: [[72, 0, 2], [72, 2, 1], [72, 3, 1], [76, 4, 2], [79, 6, 2], [76, 8, 2], [79, 10, 2], [84, 12, 8]],
};

const KEYS: Record<string, number> = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };

/** A big button for a thumb: it steers for as long as it is held. A press from a keyboard, a switch or a screen reader is a nudge. */
function Hold({ name, side, onHold }: { name: string; side: number; onHold: (id: number, side: number) => void }) {
  const end = (e: PointerEvent) => onHold(e.pointerId, 0);
  return (
    <button
      aria-label={name}
      onPointerDown={(e) => {
        onHold(e.pointerId, side);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onClick={(e) => {
        if (e.detail) return; // a finger or a mouse: that was the holding
        onHold(-1, side);
        setTimeout(() => onHold(-1, 0), 250);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {side < 0 ? <ChevronLeft aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </button>
  );
}

const START: Record<Part, string> = { title: "Start", pick: "Go", race: "", end: "Next" };

/** `tools`: the buttons for the sound, which would be out of reach behind it. */
export function Arcade({ onExit, tools }: { onExit: () => void; tools: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), tube = useRef<HTMLDivElement>(null), screen = useRef<HTMLCanvasElement>(null);
  const held = useRef(new Map<string | number, number>()), press = useRef<(side?: number) => void>(null);
  const start = useRef<HTMLButtonElement>(null);
  const [part, setPart] = useState<Part>("title"), [said, setSaid] = useState("");

  useEffect(() => {
    const dialog = box.current!, game = makeGame(), { flat, show } = glass(screen.current!.getContext("2d")!), down = held.current;
    if (import.meta.env.DEV) Object.assign(window, { cardGame: game });
    dialog.showModal?.();
    start.current?.focus();
    press.current = (side) => game.press(side);
    let last = performance.now(), asked = 0, quiet = 0, words = "", was: Part = "title";
    const frame = (time: number) => {
      asked = requestAnimationFrame(frame);
      if (time - last < FRAME - 3) return;
      const dt = Math.min(0.1, (time - last) / 1000);
      last = time;
      game.step(dt, Math.sign([...down.values()].reduce((a, b) => a + b, 0)));
      for (const what of game.heard.splice(0)) sound.beep(BEEPS[what]);
      game.draw(flat);
      const { part } = game.now;
      if (part !== was) {
        // Start is gone during the race, so the focus waits on the picture.
        if (part === "race" && document.activeElement === start.current) tube.current?.focus();
        setPart(part);
      }
      // Places can change quickly: said at most every three seconds.
      quiet -= dt;
      const now = game.said();
      if (now !== words && (part !== was || part !== "race" || quiet < 0)) {
        setSaid((words = now));
        quiet = 3;
      }
      was = part;
      show(time / 1000);
    };
    asked = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => {
      const name = e.key.length === 1 ? e.key.toLowerCase() : e.key, on = e.type === "keydown";
      if (name in KEYS) {
        e.preventDefault();
        if (on) down.set(name, KEYS[name]);
        else down.delete(name);
      } else if (on && !e.repeat && (name === "ArrowUp" || ((name === "Enter" || name === " ") && !(e.target instanceof HTMLButtonElement)))) game.press();
    };
    const drop = () => down.clear();
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", drop);
    return () => {
      cancelAnimationFrame(asked);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", drop);
      drop();
      dialog.close?.();
    };
  }, []);

  /** Shut first: until then nothing behind it can take the focus. */
  const leave = () => {
    box.current?.close?.();
    onExit();
  };
  const hold = (id: number, side: number) => void (side ? held.current.set(id, side) : held.current.delete(id));
  return (
    <dialog
      ref={box}
      className="arcade"
      data-title={part === "title" /* no word of cars yet */}
      aria-label="Donkey vs Horses, a video game"
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <p className="sr-only" role="status">
        {said}
      </p>
      <div className="top">
        <button ref={start} className="start" data-away={part === "race"} onKeyDown={(e) => e.repeat && e.preventDefault()} onClick={() => press.current?.()}>
          {START[part] || "Go"}
        </button>
        {tools}
        <button className="exit" onClick={leave}>
          <X aria-hidden="true" />
          Exit game
        </button>
      </div>
      <div
        ref={tube}
        className="tube"
        role="group"
        aria-label="The television"
        tabIndex={-1}
        onPointerDown={(e) => {
          const { left, width } = e.currentTarget.getBoundingClientRect();
          press.current?.(e.clientX < left + width / 2 ? 0 : 1);
        }}
      >
        <canvas ref={screen} role="img" aria-label="The game's picture" />
      </div>
      <div className="wheel">
        <Hold name="Left" side={-1} onHold={hold} />
        <Hold name="Right" side={1} onHold={hold} />
      </div>
      <p className="rules">
        <span className="keys">Left and right arrows to pick and steer, Enter to go. </span>
        Hay stops you, ice slides, carrots are turbo.
      </p>
    </dialog>
  );
}
