// The loader: a Christmas wreath in eight equal parts that light up clockwise from the top as
// the farm downloads, one part for every eighth. Plain SVG, no three.js.
import { useEffect, useRef } from "react";
import { downloaded } from "./downloads";

const PARTS = 8;
/** The shortest a fill may take, so a quick (or cached) download still shows the wreath filling. */
const AT_LEAST = 1600;
const R = 64; // the ring's middle

type Props = {
  /** The 3D scene is built and its shaders are ready. The last part waits for this. */
  ready: boolean;
  /** Reduced motion: no minimum wait. */
  calm: boolean;
  /** Called once, when the wreath is full and the scene is ready. */
  onFull: () => void;
};

export function Wreath({ ready, calm, onFull }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const isReady = useRef(ready);
  const full = useRef(onFull);
  useEffect(() => {
    isReady.current = ready;
    full.current = onFull;
  }, [ready, onFull]);

  // One small loop while the wreath is up. It writes to the DOM directly: no React update per frame.
  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    let shownLit = -1;
    const tick = (now: number) => {
      const real = isReady.current ? downloaded() : Math.min(downloaded(), 0.99);
      const shown = calm ? real : Math.min(real, (now - start) / AT_LEAST);
      const lit = Math.floor(shown * PARTS + 1e-6);
      if (lit !== shownLit && box.current) {
        shownLit = lit;
        box.current.querySelectorAll<SVGGElement>(".part").forEach((part, i) => {
          part.classList.toggle("lit", i < lit);
        });
      }
      if (percent.current) percent.current.textContent = `${Math.floor(shown * 100)}%`;
      if (shown >= 1) {
        full.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm]);

  return (
    <div className="wreath" ref={box}>
      <p className="sr-only" role="status">
        Loading
      </p>
      <svg viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
        {parts}
        <g className="bow">
          <path d="M0 -82 C -18 -100 -36 -96 -32 -82 C -28 -70 -10 -76 0 -82 Z" />
          <path d="M0 -82 C 18 -100 36 -96 32 -82 C 28 -70 10 -76 0 -82 Z" />
          <circle cx="0" cy="-82" r="5.5" />
        </g>
      </svg>
      <div className="wreath-words" aria-hidden="true">
        <span>Loading</span>
        <span ref={percent}>0%</span>
      </div>
    </div>
  );
}

/** Leaves along each eighth of the ring in two rows, a sprig of berries in the middle. Drawn once. */
const parts = Array.from({ length: PARTS }, (_, k) => {
  const span = 360 / PARTS;
  const from = -90 + span * k;
  const leaves = [];
  for (let j = 0; j < 12; j++) {
    const row = j % 3; // outer, middle, inner
    const a = from + ((Math.floor(j / 3) + (row === 1 ? 0.5 : 0)) / 4) * span + 3;
    const r = R + [13, 0, -13][row];
    const t = (a * Math.PI) / 180;
    const x = r * Math.cos(t);
    const y = r * Math.sin(t);
    leaves.push(
      <ellipse
        key={j}
        className={row === 1 ? "leaf deep" : "leaf"}
        cx={x}
        cy={y}
        rx="16"
        ry="7.5"
        transform={`rotate(${a + 90 + [-35, 0, 35][row]} ${x} ${y})`}
      />,
    );
  }
  const mid = ((from + span / 2) * Math.PI) / 180;
  const berries = [
    [0, -5],
    [5, 3],
    [-5, 3],
  ].map(([dx, dy], j) => <circle key={j} className="berry" cx={R * Math.cos(mid) + dx} cy={R * Math.sin(mid) + dy} r="4.6" />);
  return (
    <g key={k} className="part">
      {leaves}
      {berries}
    </g>
  );
});
