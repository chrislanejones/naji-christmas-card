// The card's sound, all made up on the spot with Web Audio: there is no sound file to download.
// Jingle Bells (James Lord Pierpont, 1857, long out of copyright) on a soft music box. In Explore it turns
// into a rock 'n' roll chiptune of the same old tune (not "Jingle Bell Rock", which is still in copyright),
// with quiet sounds for his hooves, the hay, the ice and whatever he bumps into.
// Music and sounds have a button each, and both start off: a browser only lets a page make a noise from a
// click anyway.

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
// The rock version: chorus, verse, chorus, a little faster and swung.
const ROCK = [1, 0, 1];
const ROCK_BEAT = 60 / 184;
/** Swung: the second half of each beat comes late. */
const swing = (beat: number) => (Math.floor(beat) + (beat % 1) * (4 / 3)) * ROCK_BEAT;
/** Boogie-woogie: the bass runs up each chord and back down, two notes a beat. */
const BOOGIE = [0, 4, 7, 9, 10, 9, 7, 4];
const BOOGIE_MINOR = [0, 3, 7, 9, 10, 9, 7, 3];
/** The answer while the tune holds a long note: a slide from the blue note and up. [beat, steps above the chord] */
const LICK = [[1, 3], [1.25, 4], [1.5, 7], [2, 9], [2.5, 7], [3, 12], [3.5, 9]];
/** The two songs: how many lines of four bars, and how long each line is. */
const SONGS = [
  { lines: 8, long: LINE },
  { lines: ROCK.length * 4, long: 16 * ROCK_BEAT },
];
const RING = 1.8; // seconds for the last notes to die away

const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Everything that makes a noise, in one audio context. Tests hand in an offline one. */
export function makeBand(ctx: BaseAudioContext, out: AudioNode) {
  let music = new GainNode(ctx, { gain: 0.5 });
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

  // A game console's thin square wave: on for a quarter of the time.
  const waves = Array.from({ length: 24 }, (_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0));
  const pulse = ctx.createPeriodicWave(new Float32Array(waves), new Float32Array(waves.length));
  /** One console note: straight on, held, and off. */
  const chip = (at: number, midi: number, loud: number, long: number, square = false) => {
    const o = new OscillatorNode(ctx, square ? { type: "square", frequency: pitch(midi) } : { periodicWave: pulse, frequency: pitch(midi) });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at).linearRampToValueAtTime(loud, at + 0.004).linearRampToValueAtTime(loud * 0.6, at + long * 0.8).linearRampToValueAtTime(0, at + long);
    o.connect(g).connect(music);
    o.start(at);
    o.stop(at + long + 0.01);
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
    /** "One, two, three, four": the drummer's sticks. */
    count(start: number) {
      for (let b = 0; b < 4; b++) {
        puff(music, start + b * ROCK_BEAT, "bandpass", 2600, 7, 0.55, 0.05);
        chip(start + b * ROCK_BEAT, b === 3 ? 79 : 67, 0.06, 0.07, true);
      }
    },
    /** Four bars of the rock version. The last chorus goes up a step, with everything on. */
    rock(which: number, start: number) {
      const { notes, bars } = PARTS[ROCK[which >> 2]];
      const last = which >> 2 === ROCK.length - 1;
      const up = last ? 2 : 0;
      const first = (which % 4) * 4;
      const time = (b: number) => start + swing(b);
      let beat = -first * 4;
      for (const [midi, beats] of notes) {
        if (beat >= 0 && beat < 16) {
          const long = Math.min(beats, 2) * ROCK_BEAT;
          chip(time(beat), midi + up, 0.16, long * (beats === 2 ? 0.45 : 0.8));
          if (last) chip(time(beat), midi + up + 12, 0.055, long * 0.5); // an octave on top
          if (beats === 2) chip(time(beat + 1.5), midi + up, 0.13, ROCK_BEAT * 0.3); // long notes bounce
          if (beats === 4) {
            const [low] = CHORDS[bars[first + Math.floor(beat / 4)]];
            for (const [b, steps] of LICK) chip(time(beat + b), low + 24 + steps + up, 0.1, ROCK_BEAT * (b === 1 ? 0.2 : 0.4));
          }
        }
        beat += beats;
      }
      [...bars.slice(first, first + 4)].forEach((name, bar) => {
        const [low, mid, high] = CHORDS[name];
        const run = name === "a" ? BOOGIE_MINOR : BOOGIE;
        for (let half = 0; half < 8; half++) {
          const at = time(bar * 4 + half / 2);
          const off = half % 2 === 1;
          tone(music, at, pitch(low + up + run[half]), off ? 0.24 : 0.34, off ? 0.16 : 0.24, "triangle");
          puff(music, at, "highpass", 8000, 0.7, off ? 0.035 : 0.055, 0.03);
          // Short piano chords on every off-beat.
          if (off) for (const m of [mid, high]) chip(at, m + up + 12, 0.032, 0.07, true);
          if (off) continue;
          const b = half / 2;
          if (b % 2) {
            puff(music, at, "bandpass", 1900, 0.6, 0.22, 0.11);
            for (const late of [0, 0.012, 0.024]) puff(music, at + late, "bandpass", 1150, 1.6, 0.16, 0.06); // hand claps
          } else tone(music, at, 140, 0.42, 0.13, "sine", 45);
          if (last) puff(music, at, "bandpass", 7600, 3, 0.09, 0.12, 0.008); // sleigh bells
        }
        // Every fourth bar ends on two quick claps, or a drum roll into the next part.
        if (bar < 3) return;
        if (first === 12) for (const b of [2.5, 3, 3.5]) puff(music, time(12 + b), "bandpass", 1500, 0.6, 0.2, 0.08);
        else for (const b of [2.5, 3.5]) puff(music, time(12 + b), "bandpass", 1150, 1.6, 0.2, 0.06);
      });
    },
    /** Fades out what is playing, and what is lined up, to start another tune. */
    fresh() {
      const old = music;
      const now = ctx.currentTime;
      old.gain.setTargetAtTime(0, now, 0.06);
      setTimeout(() => old.disconnect(), 600);
      music = new GainNode(ctx, { gain: 0.5 });
      music.connect(out);
      music.connect(room);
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
    /** His ball: a hollow rubber bonk. */
    ball(at: number, hard: number) {
      tone(effects, at, 210, 0.3 * hard, 0.2, "sine", 118);
      tone(effects, at, 470, 0.07 * hard, 0.08, "triangle", 300);
      puff(effects, at, "bandpass", 800, 1.2, 0.08 * hard, 0.03);
    },
    /** A startled hen: bk-bk-bkaw. */
    cluck(at: number, hard: number) {
      const own = some(0.9, 1.15);
      [0, 0.09, 0.19].forEach((late, i) => {
        tone(effects, at + late, (i === 2 ? 620 : 480) * own, 0.05 * hard, i === 2 ? 0.2 : 0.05, "sawtooth", (i === 2 ? 940 : 400) * own);
        puff(effects, at + late, "bandpass", 1500 * own, 4, 0.05 * hard, 0.03);
      });
    },
    /** He found the treat: a quick run up, like an old game. */
    treat(at: number) {
      [67, 71, 74, 79, 83, 86].forEach((midi, i) => tone(effects, at + i * 0.07, pitch(midi), 0.13, i === 5 ? 0.5 : 0.12, "square"));
    },
    /** The whole tank going over: a hollow boom, a wash of water, and the ice after it. */
    spill(at: number, hard: number) {
      tone(effects, at, 105, 0.42 * hard, 0.35, "sine", 48);
      puff(effects, at, "bandpass", 420, 1.4, 0.3 * hard, 0.12);
      puff(effects, at + 0.22, "bandpass", 900, 0.6, 0.34 * hard, 0.7, 0.1);
      puff(effects, at + 0.5, "bandpass", 520, 0.8, 0.2 * hard, 1.1, 0.25);
      for (let i = 0; i < 14; i++) tone(effects, at + 0.3 + some(0, 0.06) + i * 0.055, some(1600, 4000), (0.06 * hard) / (1 + i * 0.12), some(0.06, 0.18));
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
let out: GainNode | undefined;
const LOUD = [0.85, 0.6]; // each recording, so they sound about as loud
let playing = false; // the music is on
let hearing = false; // his hooves, the hay and the rest are on
let next = 0; // when the next line starts
let which = 0;
let song = 0; // 0 the card's, 1 Explore's
let timer = 0;
let hush = 0;
let over: (() => void) | undefined; // told when the tune has played through

// The songs are recordings made by tools/music.py: a soft Jingle Bells for the card, and Joy to the World as
// rock 'n' roll for Explore. Each is fetched the first time it is wanted. If one won't come, the tune is made
// here instead.
const FILES = ["jingle-bells.mp3", "joy-to-the-world.mp3"];
const records: (AudioBuffer | "coming" | "missing" | undefined)[] = [];
let spin: { from: AudioBufferSourceNode; gain: GainNode } | undefined;

async function fetchRecord(ctx: AudioContext, n: number) {
  records[n] = "coming";
  try {
    const got = await fetch(`${import.meta.env.BASE_URL}${FILES[n]}`);
    if (!got.ok) throw new Error(String(got.status));
    records[n] = await ctx.decodeAudioData(await got.arrayBuffer());
  } catch {
    records[n] = "missing";
  }
  ahead();
}

/** Stops whatever tune is on. */
function still() {
  band?.fresh();
  if (!spin || !ctx) return;
  const { from, gain } = spin;
  spin = undefined;
  from.onended = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  from.stop(ctx.currentTime + 0.3);
}

function finish() {
  const ended = over;
  sound.music(false);
  ended?.();
}

/** Lines up the next line a little before the last one ends. After the last, the music goes off. */
function ahead() {
  if (!ctx || !band || !playing) return;
  const record = records[song];
  if (record !== "missing") {
    if (!record) void fetchRecord(ctx, song);
    if (spin || !(record instanceof AudioBuffer)) return;
    const from = new AudioBufferSourceNode(ctx, { buffer: record });
    const gain = new GainNode(ctx, { gain: LOUD[song] });
    from.connect(gain).connect(out!);
    from.onended = finish;
    from.start();
    spin = { from, gain };
    return;
  }
  if (which === SONGS[song].lines) {
    if (ctx.currentTime < next + RING) return;
    finish();
    return;
  }
  if (ctx.currentTime < next - 1) return;
  let start = Math.max(next, ctx.currentTime + 0.08);
  if (song && which === 0) {
    band.count(start);
    start += 4 * ROCK_BEAT;
  }
  if (song) band.rock(which, start);
  else band.line(which, start);
  next = start + SONGS[song].long;
  which++;
}

const awake = () => {
  if (!ctx || !(playing || hearing)) return;
  if (document.hidden) void ctx.suspend(); // another tab, or the phone was put away
  else void ctx.resume();
};

/** Starts the audio, only ever from a click, or puts it to sleep once both are off. */
function wake() {
  clearTimeout(hush);
  if (!playing && !hearing) {
    hush = window.setTimeout(() => void ctx?.suspend(), 2000); // once the last echo has gone
    return;
  }
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    const master = (out = new GainNode(ctx, { gain: 0.8 }));
    // Several sounds at once never clip.
    master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 5 })).connect(ctx.destination);
    band = makeBand(ctx, master);
    document.addEventListener("visibilitychange", awake);
  }
  void ctx.resume();
}

export const sound = {
  /** The music, always from the top. It plays once, then goes off by itself and `ended` runs. */
  music(on: boolean, ended?: () => void) {
    if (!canPlay || playing === on) return;
    playing = on;
    over = ended;
    clearInterval(timer);
    which = next = 0;
    wake();
    if (on) {
      ahead();
      timer = window.setInterval(ahead, 300);
    } else still();
  },
  /** The sounds of riding him about. */
  effects(on: boolean) {
    if (!canPlay || hearing === on) return;
    hearing = on;
    wake();
  },
  /** Explore has its own tune: changes over, from the top. */
  ride(on: boolean) {
    if (song === Number(on)) return;
    song = Number(on);
    which = next = 0;
    still();
    ahead();
  },
  step: (hard: number, indoors: boolean) => play("step", (b, t) => b.step(t, hard, indoors), 0.05),
  hay: (hard: number) => play("hay", (b, t) => b.hay(t, hard), 0.12),
  thud: (hard: number) => play("thud", (b, t) => b.thud(t, hard), 0.3),
  ball: (hard: number) => play("ball", (b, t) => b.ball(t, hard), 0.12),
  cluck: (hard: number) => play("cluck", (b, t) => b.cluck(t, hard), 0.35),
  treat: () => play("treat", (b, t) => b.treat(t), 1),
  spill: (hard: number) => play("spill", (b, t) => b.spill(t, hard), 1),
  ice: (hard: number) => play("ice", (b, t) => b.ice(t, hard), 0.3),
};

const lastly = new Map<string, number>();
/** Plays an effect now, unless the sounds are off or the same kind has only just played. */
function play(kind: string, make: (band: Band, at: number) => void, gap: number) {
  if (!hearing || !ctx || !band || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (now - (lastly.get(kind) ?? -9) < gap) return;
  lastly.set(kind, now);
  make(band, now);
}
