import type { RefObject } from "react";
import { canPlay } from "../sound";

type Props = {
  ref: RefObject<HTMLButtonElement | null>;
  name: string;
  from: string;
  open: boolean;
  /** Something else shows the card now: the 3D one, or the picture. */
  gone: boolean;
  /** Music is off. */
  quiet: boolean;
  onOpen: () => void;
};

/** The closed card: 5 by 7, standing a little open. The 3D card takes over once opened. */
export function Cover({ ref, name, from, open, gone, quiet, onOpen }: Props) {
  return (
    <div className="closed" data-gone={gone}>
      <div className="under" aria-hidden="true" />
      <button ref={ref} className="cover" data-open={open} data-named={name ? (name.length > 22 ? "long" : "short") : undefined} inert={open} onClick={onOpen}>
        <span className="art">
          <img src={`${import.meta.env.BASE_URL}naji-cover.webp`} alt="" width={640} height={761} />
        </span>
        <span className="greeting">
          Merry Christmas
          {name && (
            <>
              , <span className="name">{name}</span>
            </>
          )}
        </span>
        {from && <span className="from">from {from}</span>}
        <span className="hint">
          <span className="click">Click</span>
          <span className="tap">Tap</span> to open the card{canPlay && !quiet && ", play music"} and see Naji gallop
          {canPlay && quiet && <span className="plays">Music is off</span>}
        </span>
      </button>
    </div>
  );
}
