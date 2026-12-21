// The back of the card, for "How this was made": two white pages with a fold. The left page shows
// the card's insides (a coin battery in its clip, a little circuit board, a speaker and wires), the
// right page says how it was made. Plain SVG and CSS, no three.js.
import { useEffect, useRef, type CSSProperties } from "react";
import { WIRE } from "./wire";

type Props = {
  /** The card is turned over to this side. */
  shown: boolean;
  onBack: () => void;
};

export function Made({ shown, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);

  // Turned over: the heading takes focus, and Escape turns the card back.
  useEffect(() => {
    if (!shown) return;
    title.current?.focus({ preventScroll: true });
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [shown, onBack]);

  return (
    <section className="back" inert={!shown} aria-labelledby="made-title" style={{ "--wire": WIRE } as CSSProperties}>
      <div className="page circuit" aria-hidden="true">
        <Insides />
      </div>
      <div className="page words">
        <h2 id="made-title" ref={title} tabIndex={-1}>
          How this was made
        </h2>
        <ul>
          <li>I built Naji in Blender from photos of the real horse, down to the shape of his head.</li>
          <li>He has 47 bones and about 85,000 hairs. The web copy trims him to 39,000 triangles so he loads on a phone.</li>
          <li>The farm’s sunlight was worked out in Blender and painted onto the farm, so your phone only has to light Naji.</li>
          <li>The words follow the same pen path as the cursive letters, one stroke at a time.</li>
          <li>The page runs on React Three Fiber.</li>
        </ul>
        <p className="joke">The wire on the left runs under the snow to Naji. Please don’t unplug him.</p>
        <button onClick={onBack}>Flip back</button>
      </div>
    </section>
  );
}

/** The card's insides, like a musical card's: no brands, nothing real to read. */
function Insides() {
  const pins = [0, 1, 2, 3, 4].map((i) => 142 + i * 10);
  return (
    <svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="coin" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#f4f6f8" />
          <stop offset="0.55" stopColor="#c3c9d0" />
          <stop offset="1" stopColor="#8f979f" />
        </radialGradient>
        <linearGradient id="strap" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#dfe3e7" />
          <stop offset="1" stopColor="#9aa1a8" />
        </linearGradient>
      </defs>

      {/* The long wire: off the left edge of the page, under the snow, to Naji. */}
      <path className="wire" d="M170 112 C 120 96, 118 168, 70 160 S 20 112, -30 128 L -600 140" />

      {/* The circuit board, taped down. */}
      <rect x="150" y="80" width="210" height="160" rx="10" fill="#2e7a4b" stroke="#225c38" strokeWidth="3" />
      <g fill="none" stroke="#6bbf83" strokeWidth="3" strokeLinecap="round" opacity="0.75">
        <path d="M172 112 H 200 V 152 H 226" />
        <path d="M172 204 H 196 V 172 H 226" />
        <path d="M172 224 H 206 V 192 H 226" />
        <path d="M290 152 H 318 V 120 H 338" />
        <path d="M290 182 H 312 V 206" />
        <path d="M290 192 H 300 V 226 H 338" />
      </g>
      {[
        [164, 92],
        [348, 92],
        [164, 228],
        [348, 228],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill="#fbfaf6" stroke="#c9a94e" strokeWidth="2.5" />
      ))}
      {/* The chip. */}
      <rect x="226" y="134" width="64" height="64" rx="3" fill="#1d1f21" />
      {pins.map((p, i) => (
        <g key={i} fill="#c6ccd2">
          <rect x="219" y={p - 2} width="7" height="4" />
          <rect x="290" y={p - 2} width="7" height="4" />
          <rect x={p + 84 - 2} y="127" width="4" height="7" />
          <rect x={p + 84 - 2} y="198" width="4" height="7" />
        </g>
      ))}
      <circle cx="236" cy="144" r="3" fill="#3a3d40" />
      {/* A capacitor and two resistors. */}
      <circle cx="324" cy="182" r="10" fill="#2d3e57" stroke="#1d2a3c" strokeWidth="2" />
      <path d="M318 182 H 330" stroke="#9fb0c8" strokeWidth="2" />
      <g>
        <rect x="312" y="204" width="26" height="9" rx="4" fill="#d9c49a" />
        <rect x="318" y="204" width="3" height="9" fill="#7a3b2a" />
        <rect x="325" y="204" width="3" height="9" fill="#2b2b2b" />
        <rect x="312" y="216" width="26" height="9" rx="4" fill="#d9c49a" />
        <rect x="318" y="216" width="3" height="9" fill="#2b2b2b" />
        <rect x="325" y="216" width="3" height="9" fill="#c2932e" />
      </g>
      {/* Pads, with solder. */}
      {[
        [172, 112],
        [172, 204],
        [172, 224],
        [338, 120],
        [338, 226],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill="#c9a94e" />
          <circle cx={x} cy={y} r="4.5" fill="#d9dde1" />
        </g>
      ))}
      <rect className="tape" x="130" y="64" width="70" height="26" transform="rotate(-24 165 77)" />
      <rect className="tape" x="312" y="226" width="70" height="26" transform="rotate(-20 347 239)" />

      {/* The coin battery in its clip. */}
      <circle cx="112" cy="370" r="58" fill="#2b2d30" />
      <circle cx="112" cy="370" r="46" fill="url(#coin)" stroke="#7d858d" strokeWidth="2" />
      <circle cx="112" cy="370" r="39" fill="none" stroke="#aeb5bc" strokeWidth="1.5" />
      <path d="M92 352 h 12 M98 346 v 12" stroke="#7d858d" strokeWidth="3" strokeLinecap="round" />
      <path d="M62 360 H 162 L 176 352 V 388 L 162 380 H 62 Z" fill="url(#strap)" stroke="#858c93" strokeWidth="1.5" />
      <rect x="54" y="352" width="12" height="36" rx="3" fill="#2b2d30" />

      {/* The speaker. */}
      <circle cx="300" cy="400" r="50" fill="#2f3134" />
      <circle cx="300" cy="400" r="40" fill="#45484c" />
      <circle cx="300" cy="400" r="26" fill="#3a3d40" stroke="#56595e" strokeWidth="2" />
      <circle cx="300" cy="400" r="10" fill="#2a2c2f" />

      {/* Battery to board, board to speaker. */}
      <path className="wire" d="M176 370 C 214 366, 150 236, 172 204" />
      <path className="wire black" d="M112 428 C 118 480, 218 404, 172 224" />
      <path className="wire" d="M338 120 C 390 150, 372 330, 334 366" />
      <path className="wire black" d="M338 226 C 368 262, 352 330, 318 352" />
    </svg>
  );
}
