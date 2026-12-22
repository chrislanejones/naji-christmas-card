// About: Chris and Becky, how the card was made, then Naji himself, a page at a time. In the 3D view the camera glides
// over to a second open card on the table (CardModel), and these lie on it: words on the left, pictures on the right.
// Upright screens have one page, with the pictures under the words. With no 3D, the picture card turns over instead.
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { extras } from "./strong";

type Props = {
  /** No 3D: it is on the back of the picture card. */
  back: boolean;
  /** The words can be read now. */
  shown: boolean;
  onBack: () => void;
};

/** The pictures, in public/made: name, width, height. Each is fetched as its page comes up, and the next page's with it. */
const SIZES = {
  us: [900, 713],
  naji: [760, 1013],
  photo: [520, 693],
  blender: [520, 693],
  refs: [900, 450],
  "toy-first": [520, 520],
  toy: [520, 520],
  stitches: [800, 640],
  bones: [420, 280], // one of 16 side by side: a stride (style.css)
  gallop: [900, 600],
  farm: [854, 480],
  tank: [520, 578],
  "card-tank": [520, 557],
  solid: [520, 446],
  wire: [520, 446],
  pop: [900, 475],
  hay: [800, 600],
  link: [900, 600],
} as const;
type Name = keyof typeof SIZES;

/** One step: a little to read and one picture, or two side by side, made to fit with no scrolling. */
type Page = { title: string; words?: string[]; pics?: [Name, string][]; under?: string };

const PAGES: Page[] = [
  {
    title: "From Chris and Becky",
    words: ["Merry Christmas! After eight years in Virginia, we traded the mountains for beaches. We’re back in Florida, and as of last week, so is our horse, Naji. This card is from all three of us."],
    pics: [["us", "Becky and Chris smiling together, with the white houses and blue domes of Santorini behind them."]],
    under: "The two of us in Santorini.",
  },
  {
    title: "How it was made",
    pics: [["naji", "A chestnut horse with a white star looks into the camera under a wooden shelter, with a stem of hay in his mouth."]],
    under: "This is the real Naji. The hay is always there.",
  },
  {
    title: "First he was a toy",
    words: ["The first Naji I built in Blender was a stuffed toy made of felt, with sewn seams, a Santa hat and a candy cane he could pick up."],
    pics: [
      ["toy-first", "The first toy Naji, orange felt with dotted seams, holding a candy cane."],
      ["toy", "The later toy Naji in a Santa hat, with a boot on one front leg."],
    ],
    under: "The boot is real too: he wears one some years to keep the flies off an old injury.",
  },
  {
    title: "All that thread",
    pics: [["stitches", "Close-up of the toy's big brown eye, with thread stitches running through fuzzy felt."]],
    under: "Every stitch is its own piece of thread.",
  },
  {
    title: "Then he got real",
    words: ["A toy wasn’t enough. I went back to dozens of photos and built him again: his head, the uneven star, the round hay belly, the two white feet, and four hooves in four different colors."],
    pics: [["refs", "Eight photos of the real horse: tail, legs, white feet, belly, ears and face."]],
    under: "A few of the photos I worked from.",
  },
  {
    title: "Spot the real one",
    words: ["He has about 1.5 million short hairs, and 85,000 long ones in his mane, forelock and tail."],
    pics: [
      ["photo", "A photo of the real Naji's face from the side, a stem of hay in his mouth."],
      ["blender", "The Blender model of Naji from nearly the same side, also with a stem of hay."],
    ],
    under: "Left: Naji. Right: Blender. His head lands within about four pixels of the photos.",
  },
  {
    title: "The bones inside him",
    words: ["Blender lets you put a skeleton inside a model. He has 47 bones, even in his tail and his hat. Move a bone and the skin around it follows, like a puppet."],
    pics: [["bones", "A see-through Naji gallops in his hat and blanket, with 47 orange bones moving inside him: one along his back, and chains down his legs, neck and tail."]],
    under: "Pose the bones a few times, and Blender fills in the moves between.",
  },
  {
    title: "He learned to run",
    words: ["One stride takes 0.8 seconds and covers 3.65 meters, about 12 feet, then it repeats."],
    pics: [["gallop", "The realistic Blender Naji at full gallop across a green field."]],
    under: "No hat, no blanket, no snow. He liked this part.",
  },
  {
    title: "He got a farm",
    words: ["The barn, the fences, the hay and the hills are all Blender too. It worked out how the winter sun lands on everything, and that light is painted on. Your screen only has to light Naji."],
    pics: [["farm", "Naji in a Santa hat and red blanket gallops through a snowy toy farm in Blender."]],
    under: "An early look, back when it still had flowers in the snow.",
  },
  {
    title: "His water tank",
    pics: [
      ["tank", "The real Naji standing by a big black plastic water tank."],
      ["card-tank", "The card's black water tank, full of broken ice with a milk jug floating in it."],
    ],
    under: "The milk jug is a real trick: horses bump it, and that keeps the ice broken.",
  },
  {
    title: "He had to fit on a phone",
    words: ["Millions of hairs won’t load on a phone. So his fur became a painting, his mane and tail became flat ribbons, and he came down to 35,000 triangles. All the 3D files add up to about 1.2 MB."],
    pics: [
      ["solid", "Naji galloping uphill in the card."],
      ["wire", "The same moment drawn as a net of triangles."],
    ],
    under: "It’s triangles all the way down.",
  },
  {
    title: "And fold up like a card",
    words: ["The farm folds the way a pop-up book does, and the red words follow a pen path, one stroke at a time. It all runs in your browser with React Three Fiber."],
    pics: [["pop", "Four steps of the farm popping up: flat, the barn half folded, the trees swinging up, and all standing."]],
    under: "On a fast computer, the barn unfolds like a box.",
  },
  {
    title: "It knows your name",
    words: ["Everyone’s link ends in its own code, eight characters long. It’s a hex number: hex counts 0 to 9, then goes on with a to f. Your name isn’t in the link. The card looks the code up in a private list and puts your name on the front."],
    pics: [["link", "A web address ending in the code c0ffee25, with an arrow to a card that says Merry Christmas, Santa."]],
    under: "Eight hex digits make about 4.3 billion codes, so guessing one won’t get you far.",
  },
  {
    title: "Tricks to try",
    words: [
      extras()
        ? "Press Explore and run into things. Hay breaks apart, there’s a ball by the barn, and a good gallop knocks the water tank over."
        : "Press Explore and ride him round the farm. Fast computers get more: hay that breaks apart, a ball, and a water tank he can knock over.",
    ],
    pics: [["hay", "A hay bale bursts into flakes, straw and snow."]],
  },
  {
    title: "About Naji",
    words: [
      "Naji is a chestnut Arabian gelding. His name means “survivor.” We met him in Virginia, where he saw plenty of snow. Last week he moved down to Princess Place Preserve, Florida, so this may be his last snow for a while.",
      "The Santa hat and the red blanket are new. He’s putting up with them.",
    ],
    pics: [["solid", "Naji in his Santa hat and red blanket, galloping uphill in the card."]],
  },
];

const file = (name: Name) => `${import.meta.env.BASE_URL}made/${name}.webp`;

function Pictures({ of }: { of: [Name, string][] }) {
  const all = of.reduce((sum, [name]) => sum + SIZES[name][0] / SIZES[name][1], 0);
  return (
    <div className="pics" style={{ "--all": all, "--gaps": of.length - 1 } as CSSProperties}>
      {of.map(([name, alt]) => {
        const [width, height] = SIZES[name];
        // As big as the room allows, side by side at one height (style.css).
        const shape = { "--shape": width / height } as CSSProperties;
        return <img key={name} className={name === "bones" ? "strip" : undefined} src={file(name)} alt={alt} width={width} height={height} decoding="sync" style={shape} />;
      })}
    </div>
  );
}

export function Made({ back, shown, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const [at, setAt] = useState(0);
  const [wasShown, setWasShown] = useState(shown);
  // It always opens at the first page.
  if (shown !== wasShown) {
    setWasShown(shown);
    if (shown) setAt(0);
  }
  const page = PAGES[at];
  const first = at === 0, last = at === PAGES.length - 1;

  // Turned over: the heading takes focus. Escape puts the card back, and the arrow keys turn the pages.
  useEffect(() => {
    if (!shown) return;
    title.current?.focus({ preventScroll: true });
    const press = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") onBack();
      if (e.key === "ArrowRight") setAt((n) => Math.min(PAGES.length - 1, n + 1));
      if (e.key === "ArrowLeft") setAt((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [shown, onBack]);

  // The next page's pictures come in while this one is read.
  useEffect(() => {
    if (!shown) return;
    for (const [name] of PAGES[at + 1]?.pics ?? []) new Image().src = file(name);
  }, [shown, at]);

  const words = (
    <>
      <div className="leaf" key={at}>
        <div className="text">
          <h2 id="made-title" ref={title} tabIndex={-1}>
            {page.title}
          </h2>
          {page.words?.map((text) => <p key={text}>{text}</p>)}
          {page.under && <p className="under-pics">{page.under}</p>}
        </div>
        {shown && page.pics && <Pictures of={page.pics} />}
      </div>
      <nav className="turn" aria-label="Pages">
        <button onClick={onBack}>
          <Undo2 />
          <span>Back</span>
        </button>
        {/* Not `disabled` at the ends: that would drop the focus. */}
        <button aria-disabled={first} onClick={() => setAt(Math.max(0, at - 1))}>
          <ChevronLeft />
          <span>Previous</span>
        </button>
        <button aria-disabled={last} onClick={() => setAt(Math.min(PAGES.length - 1, at + 1))}>
          <ChevronRight />
          <span>Next</span>
        </button>
        <p className="count" aria-live="polite">
          <span className="sr-only">{page.title}, page </span>
          {at + 1} of {PAGES.length}
        </p>
      </nav>
    </>
  );
  return (
    <section className={back ? "back words" : "about words"} data-shown={shown} inert={!shown} aria-labelledby="made-title">
      {words}
    </section>
  );
}
