// Every button in one row, the sound ones last. On phones they are squares, icon over word (style.css).
import { ArrowLeft, Info, Music, Play, Rotate3d, RotateCcw, SkipForward, Volume2, VolumeOff, X } from "lucide-react";
import type { RefObject } from "react";
import { HorseHead } from "../Icons";
import { SaveCard } from "../Save";
import { canPlay } from "../sound";
import { pictured, type Flow, type Place } from "./flow";
import type { MusicState } from "./useMusic";

type Button = RefObject<HTMLButtonElement | null>;

/** Lucide has no crossed-out note, so this is theirs with their slash. */
const Note = ({ off }: { off: boolean }) => <Music>{off && <path d="m2 2 20 20" />}</Music>;

/** Shut, the card already offers its Music button, so nobody is surprised by a song. */
export function ShutBar({ music }: { music: MusicState }) {
  if (!canPlay) return null;
  return (
    <div className="bar">
      <div className="sound">
        <button aria-pressed={!music.quiet} aria-label="Music" title={music.quiet ? "Open it with music" : "Open it without music"} onClick={music.toggleQuiet}>
          <Note off={music.quiet} />
          <span>Music</span>
        </button>
      </div>
    </div>
  );
}

type Props = {
  flow: Flow;
  music: MusicState;
  sounds: boolean;
  onSounds: () => void;
  close: Button;
  skip: Button;
  backToCard: Button;
  onClose: () => void;
  onSkip: () => void;
  onReplay: () => void;
  onBack: () => void;
  /** `from`: the button that was pressed, which gets the focus back afterwards. */
  onGo: (place: Exclude<Place, "card">, from: HTMLButtonElement) => void;
};

export function Bar({ flow, music, sounds, onSounds, close, skip, backToCard, onClose, onSkip, onReplay, onBack, onGo }: Props) {
  const { place } = flow, failed = pictured(flow);
  const away = place === "explore" || place === "meet", about = place === "about";
  return (
    <div className="bar">
      <div className="row" data-hidden={about} inert={about}>
        {away ? (
          <button ref={backToCard} className="back-to-card" onClick={onBack}>
            <ArrowLeft />
            <span>Back to card</span>
          </button>
        ) : (
          <button ref={close} className="close" onClick={onClose}>
            <X />
            <span>Close the card</span>
          </button>
        )}
        {flow.started && !flow.settled && !failed && (
          <button ref={skip} className="skip" onClick={onSkip}>
            <SkipForward />
            <span>Skip to greeting</span>
          </button>
        )}
        {(flow.settled || failed) && (
          <nav className="links" aria-label="More" hidden={away}>
            {!failed && (
              <>
                <button onClick={onReplay}>
                  <RotateCcw />
                  <span>Replay</span>
                </button>
                <button onClick={(e) => onGo("explore", e.currentTarget)}>
                  <HorseHead />
                  <span>Explore</span>
                </button>
                <button onClick={(e) => onGo("meet", e.currentTarget)}>
                  <Rotate3d />
                  <span>Meet Naji</span>
                </button>
              </>
            )}
            <button onClick={(e) => onGo("about", e.currentTarget)}>
              <Info />
              <span>About</span>
            </button>
            {!failed && <SaveCard />}
          </nav>
        )}
      </div>
      {canPlay && (
        <div className="sound">
          {away && (
            <button aria-pressed={sounds} aria-label="Sounds" title={sounds ? "Turn the sounds off" : "Turn the sounds on"} onClick={onSounds}>
              {sounds ? <Volume2 /> : <VolumeOff />}
              <span>Sounds</span>
            </button>
          )}
          <button
            aria-pressed={music.over ? undefined : music.on}
            aria-label={music.over ? "Play the song again" : "Music"}
            title={music.over ? "Play the song again" : music.on ? "Turn the music off" : "Turn the music on"}
            onClick={music.toggle}
          >
            {music.over ? <Play /> : <Note off={!music.on} />}
            <span>{music.over ? "Play again" : "Music"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
