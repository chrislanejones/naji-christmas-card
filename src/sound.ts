// The card's sound, all made up on the spot with Web Audio: there is no sound file to download.
// Jingle Bells (James Lord Pierpont, 1857, long out of copyright) on a soft music box, and in Explore
// quiet sounds for his hooves, the hay, the ice and whatever he bumps into.
// Nothing plays until someone turns the sound on: `sound.on()` runs from that button's click, which is
// also the only time a browser lets a page start one.

import { level } from "./strong";

/** Good phones as well as fast computers (strong.ts). */
export const canPlay = level >= 1 && "AudioContext" in window;

// ---------------------------------------------------------------- the tune

type Note = [midi: number, beats: number];
const [D4, E4, F4, G4, A4, B4, C5, D5, E5] = [62, 64, 66, 67, 69, 71, 72, 74, 76];
const JINGLE: Note[] = [[B4, 1], [B4, 1], [B4, 2], [B4, 1], [B4, 1], [B4, 2], [B4, 1], [D5, 1], [G4, 1.5], [A4, 0.5], [B4, 4]];
const SLEIGH: Note[] = [[C5, 1], [C5, 1], [C5, 1.5], [C5, 0.5], [C5, 1], [B4, 1], [B4, 1], [B4, 0.5], [B4, 0.5]];
const CHORUS: Note[] = [
  ...JINGLE, ...SLEIGH, [B4, 1], [A4, 1], [A4, 1], [B4, 1], [A4, 2], [D5, 2],
  ...JINGLE, ...SLEIGH, [D5, 1], [D5, 1], [C5, 1], [A4, 1], [G4, 4],
];
const VERSE: Note[] = [
  [D4, 1], [B4, 1], [A4, 1], [G4, 1], [D4, 3], [D4, 0.5], [D4, 0.5], [D4, 1], [B4, 1], [A4, 1], [G4, 1], [E4, 4],
  [E4, 1], [C5, 1], [B4, 1], [A4, 1], [F4, 4], [D5, 1], [D5, 1], [C5, 1], [A4, 1], [B4, 4],
  [D4, 1], [B4, 1], [A4, 1], [G4, 1], [D4, 4], [D4, 1], [B4, 1], [A4, 1], [G4, 1], [E4, 3], [E4, 1],
  [E4, 1], [C5, 1], [B4, 1], [A4, 1], [D5, 1], [D5, 1], [D5, 1], [D5, 1], [E5, 1], [D5, 1], [C5, 1], [A4, 1], [G4, 2], [D5, 2],
];
/** One chord a bar: its bass note, and two notes above. */
const CHORDS: Record<string, [number, number, number]> = { G: [43, 59, 62], C: [48, 60, 64], D: [50, 57, 60], a: [45, 57, 60] };
const PARTS = [
  { notes: VERSE, bars: "GGGCaDDGGGGCaDDG", bells: false },
  { notes: CHORUS, bars: "GGGGCGaDGGGGCGDG", bells: true },
];
const BEAT = 60 / 168;
const LINE = 16 * BEAT; // four bars. Both parts have four lines
const RING = 1.8; // seconds for the last notes to die away

const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Everything that makes a noise, in one audio context. Tests hand in an offline one. */
export function makeBand(ctx: BaseAudioContext, out: AudioNode) {
  const music = new GainNode(ctx, { gain: 0.5 });
  const effects = new GainNode(ctx, { gain: 1.1 });
  // A small snowy room round it all.
  const size = Math.floor(ctx.sampleRate * 1.1);
  const echo = ctx.createBuffer(2, size, ctx.sampleRate);
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = echo.getChannelData(side);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 3.5;
  }
  const noise = hiss.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  const room = new ConvolverNode(ctx, { buffer: echo });
  const wet = new GainNode(ctx, { gain: 0.22 });
  music.connect(out);
  effects.connect(out);
  music.connect(room).connect(wet).connect(out);

  /** One plain tone that starts at once and dies away. `slide` bends it to another pitch. */
  const tone = (to: AudioNode, at: number, hz: number, loud: number, long: number, type: OscillatorType = "sine", slide = hz) => {
    const o = new OscillatorNode(ctx, { type, frequency: hz });
    const g = new GainNode(ctx, { gain: 0 });
    if (slide !== hz) o.frequency.setValueAtTime(hz, at).exponentialRampToValueAtTime(slide, at + long);
    g.gain.setValueAtTime(0, at).linearRampToValueAtTime(loud, at + 0.004).exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + long + 0.02);
  };
  /** A puff of noise through a filter: snow, straw, sleigh bells. */
  const puff = (to: AudioNode, at: number, type: BiquadFilterType, hz: number, q: number, loud: number, long: number, rise = 0.003) => {
    const n = new AudioBufferSourceNode(ctx, { buffer: hiss });
    const f = new BiquadFilterNode(ctx, { type, frequency: hz, Q: q });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at).linearRampToValueAtTime(loud, at + rise).exponentialRampToValueAtTime(0.0001, at + rise + long);
    n.connect(f).connect(g).connect(to);
    n.start(at, Math.random() * 0.5);
    n.stop(at + rise + long + 0.02);
  };
  /** A music box's tooth: the note, a bright ping above it that is gone at once, and a little warmth. */
  const pluck = (at: number, midi: number, loud: number) => {
    const hz = pitch(midi + 12);
    tone(music, at, hz, loud, 1.5);
    tone(music, at, hz * 2.003, loud * 0.22, 0.7);
    tone(music, at, hz * 5.4, loud * 0.1, 0.12);
    tone(music, at, hz / 2, loud * 0.35, 0.9, "triangle");
  };

  const some = (a: number, b: number) => a + Math.random() * (b - a);
  return {
    /** Lines up four bars to start at this time. Lines 0 to 3 are the verse, 4 to 7 the chorus. */
    line(which: number, start: number) {
      const { notes, bars, bells } = PARTS[which >> 2];
      const first = (which % 4) * 4;
      let beat = -first * 4;
      for (const [midi, beats] of notes) {
        if (beat >= 0 && beat < 16) pluck(start + beat * BEAT + some(0, 0.008), midi, beat % 4 === 0 ? 0.3 : 0.25);
        beat += beats;
      }
      [...bars.slice(first, first + 4)].forEach((name, bar) => {
        const at = start + bar * 4 * BEAT;
        const [low, mid, high] = CHORDS[name];
        tone(music, at, pitch(low), 0.24, 1.1, "triangle");
        tone(music, at + 2 * BEAT, pitch(low + 7), 0.14, 0.8, "triangle");
        for (const b of [1, 3]) for (const m of [mid, high]) tone(music, at + b * BEAT, pitch(m), 0.055, 0.5, "triangle");
        if (bells) for (let b = 0; b < 4; b++) puff(music, at + b * BEAT, "bandpass", 7600, 3, b % 2 ? 0.035 : 0.06, 0.11, 0.008);
      });
    },
    /** A hoof in the snow, or on the barn's floor. */
    step(at: number, hard: number, indoors: boolean) {
      if (indoors) {
        tone(effects, at, some(210, 260), 0.16 * hard, 0.07, "sine", 120);
        puff(effects, at, "bandpass", 1500, 2, 0.05 * hard, 0.03);
        return;
      }
      puff(effects, at, "bandpass", some(1300, 2100), 0.8, 0.12 * hard, some(0.05, 0.08), 0.012); // the crunch
      tone(effects, at, 95, 0.14 * hard, 0.09, "sine", 55);
    },
    /** A bale taking a hit: a soft thump, then straw settling. */
    hay(at: number, hard: number) {
      tone(effects, at, 120, 0.3 * hard, 0.16, "sine", 60);
      puff(effects, at, "lowpass", 900, 0.7, 0.3 * hard, 0.16);
      for (let i = 0; i < 6; i++) puff(effects, at + 0.05 + i * 0.06 + some(0, 0.04), "highpass", some(2400, 4200), 0.7, (0.05 * hard) / (1 + i * 0.4), 0.07, 0.015);
    },
    /** Something solid: a tree, a rail, the barn. */
    thud(at: number, hard: number) {
      tone(effects, at, 150, 0.32 * hard, 0.13, "sine", 70);
      puff(effects, at, "bandpass", 520, 2.5, 0.16 * hard, 0.05);
    },
    /** The water tank: ice pieces knocking, and the water after them. */
    ice(at: number, hard: number) {
      for (let i = 0; i < 9; i++) {
        const hz = some(1700, 4300);
        tone(effects, at + some(0, 0.07) + i * i * 0.012, hz, (0.06 * hard) / (1 + i * 0.25), some(0.08, 0.22));
      }
      puff(effects, at + 0.04, "bandpass", 620, 1.1, 0.16 * hard, 0.45, 0.12);
      puff(effects, at + 0.5, "bandpass", 480, 1.1, 0.08 * hard, 0.4, 0.15);
    },
  };
}
type Band = ReturnType<typeof makeBand>;

// ---------------------------------------------------------------- the page's own

let ctx: AudioContext | undefined;
let band: Band | undefined;
let master: GainNode | undefined;
let playing = false;
let next = 0; // when the next line starts
let which = 0;
let timer = 0;
let hush = 0;
let over: (() => void) | undefined; // told when the tune has played through

/** Lines up the next line a little before the last one ends. After the eighth, the sound goes off. */
function ahead() {
  if (!ctx || !band || !playing) return;
  if (which === 8) {
    if (ctx.currentTime < next + RING) return;
    sound.off();
    over?.();
    return;
  }
  if (ctx.currentTime < next - 1) return;
  const start = Math.max(next, ctx.currentTime + 0.08);
  band.line(which, start);
  next = start + LINE;
  which++;
}

const awake = () => {
  if (!ctx || !playing) return;
  if (document.hidden) void ctx.suspend(); // another tab, or the phone was put away
  else void ctx.resume();
};

export const sound = {
  /** Turns it on. Only ever from a click. The tune plays once, then the sound goes off and `ended` runs. */
  on(ended?: () => void) {
    if (!canPlay || playing) return;
    playing = true;
    over = ended;
    if (which === 8) which = next = 0; // from the top
    clearTimeout(hush);
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "interactive" });
      master = new GainNode(ctx, { gain: 0 });
      // Several sounds at once never clip.
      master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 5 })).connect(ctx.destination);
      band = makeBand(ctx, master);
      document.addEventListener("visibilitychange", awake);
    }
    void ctx.resume();
    master!.gain.cancelScheduledValues(ctx.currentTime);
    master!.gain.setTargetAtTime(0.8, ctx.currentTime, 0.12);
    ahead();
    timer = window.setInterval(ahead, 300);
  },
  /** Fades it out, then puts the audio to sleep. Turned on again, the tune carries on from there. */
  off() {
    if (!ctx || !playing) return;
    playing = false;
    clearInterval(timer);
    master!.gain.cancelScheduledValues(ctx.currentTime);
    master!.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    hush = window.setTimeout(() => void ctx?.suspend(), 500);
  },
  step: (hard: number, indoors: boolean) => play("step", (b, t) => b.step(t, hard, indoors), 0.05),
  hay: (hard: number) => play("hay", (b, t) => b.hay(t, hard), 0.12),
  thud: (hard: number) => play("thud", (b, t) => b.thud(t, hard), 0.3),
  ice: (hard: number) => play("ice", (b, t) => b.ice(t, hard), 0.3),
};

const lastly = new Map<string, number>();
/** Plays an effect now, unless the sound is off or the same kind has only just played. */
function play(kind: string, make: (band: Band, at: number) => void, gap: number) {
  if (!playing || !ctx || !band || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (now - (lastly.get(kind) ?? -9) < gap) return;
  lastly.set(kind, now);
  make(band, now);
}
