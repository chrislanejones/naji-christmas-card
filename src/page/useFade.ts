import { useEffect, useMemo, useRef } from "react";

const FADE = 320; // ms, as in style.css (.scene)

/** Something to do once the farm has faded out. Going anywhere else first calls it off. */
export function useFade() {
  const timer = useRef(0);
  const fade = useMemo(
    () => ({
      after(then: () => void) {
        clearTimeout(timer.current);
        timer.current = window.setTimeout(then, FADE);
      },
      cancel: () => clearTimeout(timer.current),
    }),
    [],
  );
  useEffect(() => fade.cancel, [fade]);
  return fade;
}
