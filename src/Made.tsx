// About: how the card was made, then Naji himself. In the 3D card the board's right half turns over and shows the card's insides
// (CardModel), and these words lie on the bare page it leaves. Where there is no 3D, the picture card
// turns over instead: the insides on one half of its back, the words on the other.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { circuitUrl } from "./circuit";

type Props = {
  /** No 3D: draw the card's whole back. */
  back: boolean;
  /** The words can be read now. */
  shown: boolean;
  onBack: () => void;
};

/** The pictures, in public/made: name, width, height. They are only fetched once the page is turned. */
const SIZES = {
  naji: [760, 1013],
  photo: [520, 693],
  blender: [520, 693],
  refs: [900, 450],
  "toy-first": [520, 520],
  toy: [520, 520],
  stitches: [800, 640],
  gallop: [900, 600],
  farm: [854, 480],
  tank: [520, 578],
  "card-tank": [520, 557],
  solid: [520, 446],
  wire: [520, 446],
  pop: [900, 475],
  hay: [800, 600],
} as const;
type Name = keyof typeof SIZES;

function Pictures({ show, of, children }: { show: boolean; of: [Name, string][]; children: ReactNode }) {
  return (
    <figure>
      <div className="pics">
        {of.map(([name, alt]) => {
          const [width, height] = SIZES[name];
          const src = show ? `${import.meta.env.BASE_URL}made/${name}.webp` : undefined;
          return <img key={name} src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" style={{ aspectRatio: `${width} / ${height}` }} />;
        })}
      </div>
      <figcaption>{children}</figcaption>
    </figure>
  );
}

export function Made({ back, shown, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const about = useRef<HTMLHeadingElement>(null);
  const [seen, setSeen] = useState(shown);
  if (shown && !seen) setSeen(true);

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

  /** Scrolls the page to a heading and moves the focus there. */
  const goTo = (to: HTMLHeadingElement | null) => {
    const page = to?.closest(".words");
    if (!to || !page) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = to === title.current ? 0 : page.scrollTop + to.getBoundingClientRect().top - page.getBoundingClientRect().top - 56;
    page.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
    to.focus({ preventScroll: true });
  };

  const words = (
    <>
      <nav className="parts" aria-label="On this page">
        <button onClick={() => goTo(title.current)}>How it was made</button>
        <button onClick={() => goTo(about.current)}>About Naji</button>
      </nav>
      <h2 id="made-title" ref={title} tabIndex={-1}>
        How it was made
      </h2>
      <Pictures show={seen} of={[["naji", "A chestnut horse with a white star looks into the camera under a wooden shelter, with a stem of hay in his mouth."]]}>
        This is the real Naji. The hay is always there.
      </Pictures>

      <h3>First he was a toy</h3>
      <p>The first Naji I built in Blender was a stuffed toy made of felt, with sewn seams, a Santa hat and a candy cane he could pick up.</p>
      <Pictures
        show={seen}
        of={[
          ["toy-first", "The first toy Naji, orange felt with dotted seams, holding a candy cane."],
          ["toy", "The later toy Naji in a Santa hat, with a boot on one front leg."],
        ]}
      >
        The first try, and the one with the hat. The boot is real too: he wears one some years to keep the flies off an old injury.
      </Pictures>
      <Pictures show={seen} of={[["stitches", "Close-up of the toy's big brown eye, with thread stitches running through fuzzy felt."]]}>
        Every stitch is its own piece of thread.
      </Pictures>

      <h3>Then he got real</h3>
      <p>
        A toy wasn’t enough. I went back to dozens of photos and built him again: the shape of his head, the uneven star, the
        round hay belly, the two white feet, and four hooves in four different colors.
      </p>
      <Pictures show={seen} of={[["refs", "Eight photos of the real horse: tail, legs, white feet, belly, ears and face."]]}>
        A few of the photos I worked from.
      </Pictures>
      <Pictures
        show={seen}
        of={[
          ["photo", "A photo of the real Naji's face from the side, a stem of hay in his mouth."],
          ["blender", "The Blender model of Naji from nearly the same side, also with a stem of hay."],
        ]}
      >
        Left: Naji. Right: Blender. His head was measured from eight photos, and it lands within about four pixels of them.
      </Pictures>
      <p>He has about 1.5 million short hairs, and 85,000 long ones in his mane, forelock and tail.</p>

      <h3>He learned to run</h3>
      <p>Inside him are 47 bones. One stride takes 0.8 seconds and covers 3.65 meters, about 12 feet, then it repeats.</p>
      <Pictures show={seen} of={[["gallop", "The realistic Blender Naji at full gallop across a green field."]]}>
        No hat, no blanket, no snow. He liked this part.
      </Pictures>

      <h3>He got a farm</h3>
      <p>
        The barn, the fences, the hay and the hills are all Blender too. Blender worked out how the winter sun lands on
        everything, and that light is painted onto the farm. Your screen only has to light Naji.
      </p>
      <Pictures show={seen} of={[["farm", "Naji in a Santa hat and red blanket gallops through a snowy toy farm in Blender."]]}>
        An early look at the farm, back when it still had flowers in the snow.
      </Pictures>
      <Pictures
        show={seen}
        of={[
          ["tank", "The real Naji standing by a big black plastic water tank."],
          ["card-tank", "The card's black water tank, full of broken ice with a milk jug floating in it."],
        ]}
      >
        His water tank is in the card. The milk jug is a real trick: horses bump it, and that keeps the ice broken.
      </Pictures>

      <h3>Then he had to fit on a phone</h3>
      <p>
        Millions of hairs won’t load on a phone. So his fur became a painting, his mane and tail became flat ribbons, and he
        came down to 39,000 triangles. All his files and the farm’s add up to about 1.4 MB, less than many single photos.
      </p>
      <Pictures
        show={seen}
        of={[
          ["solid", "Naji galloping uphill in the card."],
          ["wire", "The same moment drawn as a net of triangles."],
        ]}
      >
        The same moment, with and without its skin. It’s triangles all the way down.
      </Pictures>

      <h3>And fold up like a card</h3>
      <p>
        The farm folds the way a pop-up book does, and the red words follow a pen path, one stroke at a time. It all runs in
        your browser with React Three Fiber.
      </p>
      <Pictures show={seen} of={[["pop", "Four steps of the farm popping up: flat, the barn half folded, the trees swinging up, and all standing."]]}>
        On a fast computer, the barn unfolds like a box and the trees swing up.
      </Pictures>
      <Pictures show={seen} of={[["hay", "A hay bale bursts into flakes, straw and snow."]]}>
        Fast computers also get hay that breaks apart and ice that sloshes. Go to Explore and run into things.
      </Pictures>

      <h2 ref={about} tabIndex={-1}>
        About Naji
      </h2>
      <p>
        Naji is a chestnut Arabian gelding. His name means “survivor.” He lives in Florida, so this is the most snow he’s
        ever going to see.
      </p>
      <p>The Santa hat and the red blanket are new. He’s putting up with them.</p>
      <p className="joke">The foil runs under the snow to Naji. Please don’t unplug him.</p>
      <button className="flip-back" onClick={onBack}>{back ? "Flip back" : "Tape it back down"}</button>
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
