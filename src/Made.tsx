// About: Chris and Becky, how the card was made, then Naji himself, a page at a time. In the 3D view the camera glides
// over to a second open card on the table (CardModel), and these lie on it: words on the left, pictures on the right.
// Upright screens have one page, with the pictures under the words. With no 3D, the picture card turns over instead.
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { SaveCard } from "./Save";
import { useEffect, useRef, useState, type CSSProperties } from "react";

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
  toy: [520, 520],
  horse: [520, 520],
  bones: [420, 280], // one of 16 side by side: a stride (style.css)
  gallop: [900, 600],
  rafters: [900, 640],
  nativity: [900, 640],
  tank: [520, 578],
  "card-tank": [560, 600],
  solid: [700, 600],
  wire: [700, 600],
  pop: [1080, 479],
  hay: [720, 600],
  ball: [720, 600],
  "card-naji": [600, 800],
  link: [900, 600],
} as const;
type Name = keyof typeof SIZES;

/** One step: a little to read and one picture, or two side by side, made to fit with no scrolling. */
type Page = { title: string; words?: string[]; pics?: [Name, string][]; under?: string; save?: boolean };

const PAGES: Page[] = [
  {
    title: "From Chris and Becky",
    words: ["Merry Christmas! After eight years in Virginia, we traded the mountains for beaches. We’re back in Florida, and as of last week, so is our horse, Naji. This card is from all of us, the cats included."],
    pics: [["us", "Becky and Chris smiling together, with the white houses and blue domes of Santorini behind them."]],
    under: "The two of us in Santorini.",
    save: true,
  },
  {
    title: "How it was made",
    words: [
      "First he was a toy. I built him in Blender out of felt, with a Santa hat and a candy cane he could pick up. Every stitch in his seams is its own piece of thread.",
      "Later I decided to use a real horse, so I started over and built Naji the way he really looks.",
    ],
    pics: [
      ["toy", "The toy Naji in a Santa hat, holding a candy cane, with a boot on one front leg."],
      ["horse", "The realistic Blender Naji standing the same way on green grass, a chestnut horse with a long mane."],
    ],
    under: "From a toy to a real horse.",
  },
  {
    title: "Then he got real",
    words: ["I went back to dozens of photos for all of him: his head, the uneven star, the round hay belly, the two white feet, and four hooves in four different colors."],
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
    words: ["The hay, the trees and the hills are Blender too. The barn goes up board by board as the card loads. The winter sun is worked out ahead of time and painted on, so your screen only has to light Naji."],
    pics: [["rafters", "Straight up into the barn's roof: brown boards, crossing rafters and beams, and daylight in the square tower at the top."]],
    under: "Look up from Naji’s stall. Every beam in this barn is built in code.",
  },
  {
    title: "Grandma’s nativity",
    words: ["This was the Christmas display in Grandma’s front yard. Now it has the stall next to Naji’s, behind a red rope."],
    pics: [["nativity", "Over Naji's head and a red rope: Mary, Joseph and the baby in his manger, glowing in a stall full of straw."]],
    under: "To see it, press Explore, then Visit the barn.",
  },
  {
    title: "His water tank",
    pics: [
      ["tank", "The real Naji standing by a big black plastic water tank."],
      ["card-tank", "The card's black water tank, frozen over, with a milk jug floating in a hole in the ice."],
    ],
    under: "The milk jug is a real trick: horses bump it, and that keeps the ice broken.",
  },
  {
    title: "He had to fit on a phone",
    words: ["Millions of hairs won’t load on a phone. So his fur became a painting, his mane and tail became flat ribbons, and he came down to 35,000 triangles. All the 3D files add up to about 1.1 MB."],
    pics: [
      ["solid", "Naji galloping in the card, in his quilted red blanket."],
      ["wire", "The same moment drawn as a net of triangles."],
    ],
    under: "It’s triangles all the way down.",
  },
  {
    title: "And fold up like a card",
    words: ["The farm folds the way a pop-up book does, and the red words follow a pen path, one stroke at a time. It all runs in your browser with React Three Fiber."],
    pics: [["pop", "Four steps of the farm popping up: flat, the barn half folded, the trees swinging up, and all standing."]],
    under: "The barn unfolds like a box.",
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
      "Press Explore and run into things. Hay breaks apart, there’s a ball by the barn, and a good gallop knocks the water tank over.",
    ],
    pics: [
      ["hay", "Naji charges through a stack of hay bales, and straw and snow fly."],
      ["ball", "Naji by the barn with his big red, white and green ball."],
    ],
  },
  {
    title: "About Naji",
    words: [
      "Naji is a chestnut Arabian gelding. His name means “survivor,” and he earned it. Before we met him, when he was still a stallion, his whole herd died. He was the only one who lived.",
      "He lived in Louisa County, Virginia, where he saw plenty of snow. Last week he moved down to Princess Place Preserve, Florida, so this may be his last snow for a while.",
      "The Santa hat and the red blanket are new. He’s putting up with them.",
    ],
    pics: [
      ["naji", "The real Naji, looking into the camera, with a stem of hay in his mouth."],
      ["card-naji", "Naji in the card from the same side, in his Santa hat and quilted red blanket, with his stem of hay."],
    ],
    under: "Left: the real Naji. Right: Naji in this card.",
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
      <div className={page.words && page.words.length > 2 ? "leaf long" : "leaf"} key={at}>
        <div className="text">
          <h2 id="made-title" ref={title} tabIndex={-1}>
            {page.title}
          </h2>
          {page.words?.map((text) => <p key={text}>{text}</p>)}
          {page.under && <p className="under-pics">{page.under}</p>}
          {page.save && <SaveCard wide />}
        </div>
        {shown && page.pics && <Pictures of={page.pics} />}
      </div>
      <nav className="turn" aria-label="Pages">
        <button onClick={onBack}>
          <Undo2 />
          <span>Back</span>
        </button>
        <p className="count" aria-live="polite">
          <span className="sr-only">{page.title}, page </span>
          {at + 1} of {PAGES.length}
        </p>
        {/* Not `disabled` at the ends: that would drop the focus. */}
        <button aria-disabled={first} onClick={() => setAt(Math.max(0, at - 1))}>
          <ChevronLeft />
          <span>Previous</span>
        </button>
        <button aria-disabled={last} onClick={() => setAt(Math.min(PAGES.length - 1, at + 1))}>
          <ChevronRight />
          <span>Next</span>
        </button>
      </nav>
      <p className="credit">
        <a href="https://chrislanejones.com" target="_blank" rel="noopener">Created by Chris Lane Jones<span className="sr-only"> (opens in a new tab)</span></a>
        <a href="https://github.com/chrislanejones/naji-christmas-card" target="_blank" rel="noopener">See the code on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
      </p>
    </>
  );
  return (
    <section className={back ? "back words" : "about words"} data-shown={shown} inert={!shown} aria-labelledby="made-title">
      {words}
    </section>
  );
}
