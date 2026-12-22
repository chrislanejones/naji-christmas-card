import { useState } from "react";
import { sound } from "../sound";

/** The music button: on or off, or "play again" once the song is over. Turned off by hand, it stays off wherever you go next. */
export function useMusic() {
  const [on, setOn] = useState(false);
  const [over, setOver] = useState(false); // the song has played through
  const [quiet, setQuiet] = useState(false); // they turned it off, before opening the card or after

  const play = (next: boolean) => {
    setOn(next);
    setOver(false);
    sound.music(next, () => {
      setOn(false);
      setOver(true);
    });
  };
  return {
    on,
    over,
    quiet,
    play,
    /** The card closes: silence, whatever they had chosen. */
    stop: () => play(false),
    toggle: () => {
      setQuiet(on);
      play(!on);
    },
    /** Shut, the card only remembers what they want. */
    toggleQuiet: () => setQuiet(!quiet),
  };
}
export type MusicState = ReturnType<typeof useMusic>;
