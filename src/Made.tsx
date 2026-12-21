// "How this was made". In the 3D card the board's right half turns over and shows the card's insides
// (CardModel), and these words lie on the bare page it leaves. Where there is no 3D, the picture card
// turns over instead: the insides on one half of its back, the words on the other.
import { useEffect, useRef } from "react";
import { circuitUrl } from "./circuit";

type Props = {
  /** No 3D: draw the card's whole back. */
  back: boolean;
  /** The words can be read now. */
  shown: boolean;
  onBack: () => void;
};

export function Made({ back, shown, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);

  // Turned over: the heading takes focus, and Escape puts the card back.
  useEffect(() => {
    if (!shown) return;
    title.current?.focus({ preventScroll: true });
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [shown, onBack]);

  const words = (
    <>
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
      <p className="joke">The foil runs under the snow to Naji. Please don’t unplug him.</p>
      <button onClick={onBack}>{back ? "Flip back" : "Tape it back down"}</button>
    </>
  );
  if (!back) {
    return (
      <section className="about words" data-shown={shown} inert={!shown} aria-labelledby="made-title">
        {words}
      </section>
    );
  }
  return (
    <section className="back" inert={!shown} aria-labelledby="made-title">
      <div className="page circuit" aria-hidden="true">
        <img src={circuitUrl(false)} alt="" />
      </div>
      <div className="page words">{words}</div>
    </section>
  );
}
