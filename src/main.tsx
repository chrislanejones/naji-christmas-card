import { lazy, StrictMode, Suspense, use } from "react";
import { createRoot } from "react-dom/client";
import { Door } from "./Door";
import { mayBeLink, whoFor } from "./link";
import "@fontsource/pacifico";
import "./style.css";

const person = whoFor(window.location);
const getApp = () => import("./App").then(({ App }) => ({ default: App }));
const App = lazy(getApp);
if (mayBeLink(window.location)) void getApp().catch(() => {}); // starts loading while we ask who it is for

function Card() {
  const who = use(person);
  return who ? <App {...who} /> : <Door />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={<main className="table" />}>
      <Card />
    </Suspense>
  </StrictMode>,
);
