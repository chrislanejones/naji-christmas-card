// Every button in one row, the sound ones last. On phones they are squares, icon over word (style.css).
import { ArrowLeft, Info, Music, Play, Rotate3d, RotateCcw, SkipForward, Volume2, VolumeOff } from "lucide-react";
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

/** Music, and with `onSounds` the sounds of being down there with him. The game on the TV has them too. */
export function SoundButtons({ music, sounds, onSounds }: { music: MusicState; sounds: boolean; onSounds?: () => void }) {
  if (!canPlay) return null;
  return (
    <div className="sound">
      {onSounds && (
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
  );
}

type Props = {
  flow: Flow;
  music: MusicState;
  sounds: boolean;
  onSounds: () => void;
  explore: Button;
  close: Button;
  skip: Button;
  backToCard: Button;
  /** Restart: back to the closed card, to be opened again. */
  onClose: () => void;
  onSkip: () => void;
  /** The ring round Explore has flashed. */
  onRung: () => void;
  onBack: () => void;
  /** `from`: the button that was pressed, which gets the focus back afterwards. */
  onGo: (place: Exclude<Place, "card">, from: HTMLButtonElement) => void;
};

export function Bar({ flow, music, sounds, onSounds, explore, close, skip, backToCard, onClose, onSkip, onRung, onBack, onGo }: Props) {
  const { place } = flow, failed = pictured(flow);
  const away = place === "explore" || place === "meet", about = place === "about";
  return (
    <div className="bar">
      {/* Each keeps its place in here even while it is hidden, so the focus stays on it. */}
      <nav className="row" aria-label="The card" data-hidden={about} inert={about}>
        {away && (
          <button ref={backToCard} onClick={onBack}>
            <ArrowLeft />
            <span>Back to card</span>
          </button>
        )}
        {flow.invited && !failed && (
          <button ref={explore} hidden={away} data-ring={flow.ring === "on"} onAnimationEnd={onRung} onClick={(e) => onGo("explore", e.currentTarget)}>
            <HorseHead />
            <span>Explore</span>
          </button>
        )}
        {flow.all && !failed && (
          <button hidden={away} onClick={(e) => onGo("meet", e.currentTarget)}>
            <Rotate3d />
            <span>Meet Naji</span>
          </button>
        )}
        {(flow.all || failed) && (
          <button hidden={away} onClick={(e) => onGo("about", e.currentTarget)}>
            <Info />
            <span>About</span>
          </button>
        )}
        <button ref={close} hidden={away} onClick={onClose}>
          <RotateCcw />
          <span>Restart</span>
        </button>
        {flow.started && !flow.all && !failed && (
          <button ref={skip} hidden={away} onClick={onSkip}>
            <SkipForward />
            <span>Skip to greeting</span>
          </button>
        )}
        {(flow.all || failed) && <SaveCard hidden={away} />}
      </nav>
      <SoundButtons music={music} sounds={sounds} onSounds={away ? onSounds : undefined} />
    </div>
  );
}
