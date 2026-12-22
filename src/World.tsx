// Everything three.js, in one lazy file: the canvas, the card in 3D (CardModel.tsx), and the farm that grows out of it
// (world/Farm.tsx). App.tsx says what is going on, by props; what happens inside comes back through the `on...` ones.
import { Canvas } from "@react-three/fiber";
import { Suspense, useState, type RefObject } from "react";
import { CardModel } from "./CardModel";
import { sharpest, startSharp } from "./quality";
import { Depth } from "./world/Depth";
import { Ease } from "./world/Ease";
import { Farm, type FarmProps } from "./world/Farm";
import { Lost } from "./world/Lost";

export { forgetDownloads } from "./world/files";

/** The table the card lies on. */
const TABLE = "#6f9476";

type Props = Omit<FarmProps, "table"> & {
  /** The card is open (or opening): shut, the 3D card stands still behind the page's own. */
  open: boolean;
  /** About has finished opening: nothing moves, so frames are drawn only when something changes. */
  still: boolean;
  name: string;
  from: string;
  loader: RefObject<HTMLDivElement | null>;
  onShown: () => void;
  /** The graphics chip let go of it all, and didn't take it back. */
  onLost: () => void;
  /** Everything is left out that can be, and it is still too slow to use. */
  onHopeless: () => void;
};

export default function World({ open, still, name, from, loader, onShown, onLost, onHopeless, ...farm }: Props) {
  const { calm, made, explore, visit, barn } = farm;
  const [sharp, setSharp] = useState(() => Math.min(startSharp, sharpest())); // pixels drawn for each one on the page
  return (
    <Canvas
      shadows="percentage"
      dpr={sharp}
      gl={{ alpha: false }} // or the page shows through the soft edges of his hair, as pale specks
      camera={{ fov: 30, near: 0.1, far: 400, position: [9.5, 60, -4] }}
      frameloop={!open ? "never" : still ? "demand" : "always"}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      aria-hidden
    >
      <color attach="background" args={[TABLE]} />
      <CardModel made={made} open={open} name={name} from={from} calm={calm} loader={loader} onShown={onShown} />
      <Lost onLost={onLost} />
      <Suspense fallback={null}>
        <Depth />
        <Ease sharp={sharp} onEase={setSharp} onHopeless={onHopeless} still={still} scene={`${made} ${explore} ${visit} ${barn}`} />
        <Farm {...farm} table={TABLE} />
      </Suspense>
    </Canvas>
  );
}
