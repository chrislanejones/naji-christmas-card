import { lazy, Suspense, useState } from "react";

// three.js loads in its own file, so the cover shows right away.
const World = lazy(() => import("./World"));

/** ?to=Bob on the link puts "Merry Christmas, Bob" on the cover. */
function nameFromLink() {
  const to = new URLSearchParams(window.location.search).get("to") ?? "";
  return to
    .replace(/[^\p{L}\p{M}\s'’.&-]/gu, "")
    .trim()
    .slice(0, 40);
}

const name = nameFromLink();

export function App() {
  const [open, setOpen] = useState(false);

  return (
    <main className="table">
      <div className="card">
        <div className="inside" inert={!open}>
          <Suspense fallback={null}>
            <World running={open} />
          </Suspense>
          <button className="close" onClick={() => setOpen(false)}>
            Close the card
          </button>
        </div>
        <button
          className="cover"
          data-open={open}
          inert={open}
          onClick={() => setOpen(true)}
        >
          <span className="greeting">
            Merry Christmas{name && `, ${name}`}
          </span>
          <span className="hint">Open the card</span>
        </button>
      </div>
    </main>
  );
}
