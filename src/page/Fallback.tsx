import { Component, useState, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL;

/** The same view as the end of the card, as a picture, with the words also as text. */
export function Fallback({ canRetry, still, onRetry }: { canRetry: boolean; still: boolean; onRetry: () => void }) {
  const [picture, setPicture] = useState(true); // without it the words are still there
  return (
    <div className="fallback">
      {picture && <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={`${BASE}reveal-tall.webp`} />
        <img src={`${BASE}reveal-wide.webp`} alt="“Merry Christmas from Chris, Becky, Naji (the horse) and the cats” in red felt letters on a snowy hill." onError={() => setPicture(false)} />
      </picture>}
      <p className="fallback-words">
        Merry Christmas <span>from Chris, Becky, Naji (the horse) and the cats</span>
      </p>
      {canRetry ? <button onClick={onRetry}>{still ? "Back to the moving card" : "Try again"}</button> : <p className="fallback-note">This browser can’t show the 3D farm, so here’s the picture.</p>}
    </div>
  );
}

/** A download or the 3D view failed: the page shows the picture version instead of a blank card. */
export class Boundary extends Component<{ onError: () => void; children: ReactNode }, { broken: boolean }> {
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
