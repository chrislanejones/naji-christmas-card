// The card's sound. The two songs are recordings (FILES, below). Everything else is made up on the spot with Web Audio,
// and so are plain versions of the tunes, in case a recording won't come: Jingle Bells (James Lord Pierpont, 1857, long
// out of copyright) on a music box, and for Explore as rock 'n' roll (not "Jingle Bell Rock", which is still in copyright).
// Explore adds the sounds of the place: the wind, his hooves (snow, road or barn floor), his breath and his snorts, buckles,
// hens, hay, bushes, ice and whatever he bumps into. In the barn they ring and the wind drops.
// Music and sounds have a button each, and both start on, with the click that opens the card.

import { level } from "./quality";

/** Only ?extras=slow goes without. */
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
function makeBand(ctx: BaseAudioContext, out: AudioNode) {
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
  const ring = new GainNode(ctx, { gain: 0.12 }); // how much the place itself answers: little outdoors, more in the barn
  effects.connect(ring).connect(room);

  // What is out in the yard: the hens, the birds, the other horse. From in the barn it comes through the wall, dull and far.
  const yard = new GainNode(ctx, { gain: 1 }), wall = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 18000, Q: 0.4 });
  yard.connect(wall).connect(effects);

  // The wind: a long loop of soft noise, low, with a thin whistle that comes and goes.
  const gust = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
  {
    const data = gust.getChannelData(0), n = data.length, join = ctx.sampleRate;
    let slow = 0;
    const raw = new Float32Array(n + join);
    for (let i = 0; i < raw.length; i++) raw[i] = slow = slow * 0.985 + (Math.random() * 2 - 1) * 0.12;
    for (let i = 0; i < n; i++) data[i] = i < join ? raw[i] * Math.sqrt(i / join) + raw[n + i] * Math.sqrt(1 - i / join) : raw[i]; // so the loop has no seam
  }
  const low = new GainNode(ctx, { gain: 0 }), thin = new GainNode(ctx, { gain: 0 });
  const whistle = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 620, Q: 5 });
  let blowing: AudioBufferSourceNode | undefined;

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
  /** One word of a hen's: a buzz that starts, peaks and ends at these pitches, through a small throat and an open beak. */
  const hen = (at: number, [from, top, to]: number[], long: number, loud: number, rough = 0.15) => {
    const voice = new OscillatorNode(ctx, { type: "sawtooth", frequency: from }), all = new GainNode(ctx, { gain: 0 });
    voice.frequency.setValueAtTime(from, at).exponentialRampToValueAtTime(top, at + long * 0.35).exponentialRampToValueAtTime(to, at + long);
    const rattle = new OscillatorNode(ctx, { type: "triangle", frequency: some(38, 52) }), deep = new GainNode(ctx, { gain: rough * 0.5 }), croak = new GainNode(ctx, { gain: 1 - rough * 0.5 });
    rattle.connect(deep).connect(croak.gain);
    const air = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true }), breath = new GainNode(ctx, { gain: 0.1 });
    air.connect(breath);
    for (const [hz, q, much] of [[950, 2.2, 1], [1750, 4, 0.7], [3100, 5, 0.3]]) {
      const throat = new BiquadFilterNode(ctx, { type: "bandpass", frequency: hz * some(0.94, 1.06), Q: q });
      voice.connect(throat);
      breath.connect(throat);
      throat.connect(new GainNode(ctx, { gain: much })).connect(croak);
    }
    all.gain.setValueAtTime(0, at).linearRampToValueAtTime(loud, at + Math.min(0.02, long * 0.2)).setValueAtTime(loud, at + long * 0.45).linearRampToValueAtTime(0, at + long);
    croak.connect(all).connect(yard);
    for (const o of [voice, rattle, air]) {
      o.start(at);
      o.stop(at + long + 0.02);
    }
  };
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
    /** The air round him: how hard it blows past (0 to 1), and whether he is in the barn. `t` is when. */
    air(t: number, blow: number, indoors: boolean) {
      if (!blowing) {
        blowing = new AudioBufferSourceNode(ctx, { buffer: gust, loop: true });
        blowing.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 420 })).connect(low).connect(out);
        blowing.connect(whistle).connect(thin).connect(out);
        blowing.start(t);
      }
      const gusts = 0.6 + 0.25 * Math.sin(t * 0.43) + 0.15 * Math.sin(t * 1.13 + 1);
      low.gain.setTargetAtTime((0.06 + 0.07 * blow) * gusts * (indoors ? 0.35 : 1), t, 0.35);
      thin.gain.setTargetAtTime((0.035 + 0.055 * blow) * gusts * gusts * (indoors ? 0.15 : 1), t, 0.5);
      whistle.frequency.setTargetAtTime(520 + 260 * gusts + 160 * blow, t, 0.8);
      ring.gain.setTargetAtTime(indoors ? 0.5 : 0.12, t, 0.2);
      yard.gain.setTargetAtTime(indoors ? 0.5 : 1, t, 0.25);
      wall.frequency.setTargetAtTime(indoors ? 750 : 18000, t, 0.25);
    },
    /** Nobody is out there: the wind dies down. */
    calm(t: number) {
      for (const g of [low, thin]) g.gain.setTargetAtTime(0, t, 0.15);
    },
    /** One breath out of two big nostrils: hard at a gallop, hardly there as he stands. */
    breath(at: number, hard: number) {
      const long = 0.16 + 0.5 * (1 - hard);
      puff(effects, at, "bandpass", some(850, 1050), 0.9, 0.03 + 0.12 * hard, long, 0.04 + 0.1 * (1 - hard));
      puff(effects, at, "highpass", 3200, 0.5, 0.004 + 0.014 * hard, long * 0.7, 0.05);
    },
    /** He blows: a rush of air that makes his nostrils flutter, slower and slower. */
    snort(at: number, hard: number) {
      const long = some(0.6, 0.85);
      const n = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true });
      const flap = new GainNode(ctx, { gain: 0.5 }), all = new GainNode(ctx, { gain: 0 });
      const beat = new OscillatorNode(ctx, { type: "triangle", frequency: 27 }), deep = new GainNode(ctx, { gain: 0.5 });
      beat.frequency.setValueAtTime(some(25, 30), at).linearRampToValueAtTime(13, at + long);
      beat.connect(deep).connect(flap.gain);
      all.gain.setValueAtTime(0, at).linearRampToValueAtTime(0.34 * hard, at + 0.05).setTargetAtTime(0, at + long * 0.45, long * 0.18);
      for (const [hz, q, loud] of [[330, 1.6, 1], [980, 1.4, 0.8], [2600, 0.9, 0.3]]) n.connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: hz, Q: q })).connect(new GainNode(ctx, { gain: loud })).connect(flap);
      flap.connect(all).connect(effects);
      for (const o of [n, beat]) {
        o.start(at);
        o.stop(at + long * 1.7);
      }
    },
    /** A nicker, low in his throat with his mouth shut: the hello he has for people with food. */
    nicker(at: number) {
      const long = some(0.95, 1.2), own = some(0.94, 1.06);
      const voice = new OscillatorNode(ctx, { type: "sawtooth", frequency: 100 }), shut = new GainNode(ctx, { gain: 0.55 }), all = new GainNode(ctx, { gain: 0 });
      voice.frequency.setValueAtTime(105 * own, at).linearRampToValueAtTime(150 * own, at + long * 0.3).linearRampToValueAtTime(92 * own, at + long);
      const beat = new OscillatorNode(ctx, { type: "sine", frequency: 12 }), deep = new GainNode(ctx, { gain: 0.45 }), wave = new GainNode(ctx, { gain: 16 });
      beat.frequency.setValueAtTime(13.5, at).linearRampToValueAtTime(9.5, at + long);
      beat.connect(deep).connect(shut.gain);
      beat.connect(wave).connect(voice.frequency); // it wavers with each beat
      const breathy = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true }), air = new GainNode(ctx, { gain: 0.16 });
      breathy.connect(air);
      for (const [hz, q, loud] of [[310, 3, 1], [760, 5, 0.5], [1500, 5, 0.16]]) {
        const throat = new BiquadFilterNode(ctx, { type: "bandpass", frequency: hz * own, Q: q });
        voice.connect(throat);
        air.connect(throat);
        throat.connect(new GainNode(ctx, { gain: loud })).connect(shut);
      }
      all.gain.setValueAtTime(0, at).linearRampToValueAtTime(0.3, at + 0.12).setValueAtTime(0.3, at + long * 0.6).linearRampToValueAtTime(0, at + long);
      shut.connect(all).connect(effects);
      for (const o of [voice, beat, breathy]) {
        o.start(at);
        o.stop(at + long + 0.05);
      }
    },
    /** Another horse, a long way off, calling to him: high at first, then shaking its way down. Or `his` own answer: deeper, and right here. */
    whinny(at: number, near: number, his = false) {
      const long = his ? 2 : some(1.5, 2.1), own = his ? some(0.74, 0.8) : some(0.9, 1.08);
      const voice = new OscillatorNode(ctx, { type: "sawtooth", frequency: 700 }), all = new GainNode(ctx, { gain: 0 });
      voice.frequency.setValueAtTime(620 * own, at).linearRampToValueAtTime(1020 * own, at + long * 0.16).linearRampToValueAtTime(880 * own, at + long * 0.4).exponentialRampToValueAtTime(330 * own, at + long);
      const beat = new OscillatorNode(ctx, { type: "sine", frequency: 9 }), wave = new GainNode(ctx, { gain: 10 }), deep = new GainNode(ctx, { gain: 0.12 }), shake = new GainNode(ctx, { gain: 0.6 });
      beat.frequency.setValueAtTime(8, at).linearRampToValueAtTime(12.5, at + long);
      wave.gain.setValueAtTime(10, at).linearRampToValueAtTime(70, at + long * 0.55).linearRampToValueAtTime(30, at + long);
      deep.gain.setValueAtTime(0.05, at).linearRampToValueAtTime(0.4, at + long * 0.6);
      beat.connect(wave).connect(voice.frequency);
      beat.connect(deep).connect(shake.gain);
      for (const [hz, q, loud] of [[900, 2.2, 1], [1750, 3, 0.55], [2900, 4, 0.2]]) voice.connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: hz * own, Q: q })).connect(new GainNode(ctx, { gain: loud })).connect(shake);
      // The cold air between them takes the edge off it.
      shake.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: his ? 5200 : 2400 })).connect(all).connect(his ? effects : yard);
      all.gain.setValueAtTime(0, at).linearRampToValueAtTime(0.2 * near, at + 0.09).setValueAtTime(0.2 * near, at + long * 0.55).linearRampToValueAtTime(0, at + long);
      for (const o of [voice, beat]) {
        o.start(at);
        o.stop(at + long + 0.05);
      }
    },
    /** The pole of the martins' house rings, and the birds go off scolding. */
    martins(at: number, hard: number) {
      tone(effects, at, 410, 0.16 * hard, 0.7, "sine", 402);
      tone(effects, at, 1130, 0.08 * hard, 0.4, "sine", 1120);
      let t = at + 0.12;
      for (let i = 0; i < 13; i++) {
        const hz = some(2300, 3600);
        tone(yard, t, hz, some(0.03, 0.055) * (1 - i * 0.055), some(0.05, 0.12), "triangle", hz * some(0.62, 1.35));
        t += some(0.07, 0.22);
      }
      for (let i = 0; i < 8; i++) puff(yard, at + 0.1 + i * 0.075, "bandpass", some(900, 1500), 1, 0.07 * (1 - i * 0.1), 0.05, 0.01); // wings
    },
    /** One of them has had enough: a harsh chatter in bursts, right in his face, for as long as it stays there. */
    scold(at: number) {
      for (let burst = 0, t = at + 0.7; burst < 6; burst++, t += some(0.35, 0.6)) for (let i = 0, many = 4 + Math.floor(some(0, 4)); i < many; i++) {
        const hz = some(2500, 3100) - i * 60;
        tone(yard, t, hz, 0.05, 0.06, "sawtooth", hz * 0.6);
        puff(yard, t, "bandpass", 3400, 2, 0.05, 0.05);
        t += some(0.075, 0.1);
      }
    },
    /** One martin takes off as he goes by: a chirp or two, and wings. */
    flit(at: number) {
      for (let i = 0; i < 6; i++) puff(yard, at + i * 0.07, "bandpass", some(900, 1500), 1, 0.05 * (1 - i * 0.12), 0.05, 0.01);
      for (let i = 0, t = at + 0.1; i < 4; i++, t += some(0.09, 0.2)) {
        const hz = some(2300, 3300);
        tone(yard, t, hz, some(0.02, 0.034), some(0.06, 0.12), "triangle", hz * some(0.7, 1.25));
      }
    },
    /** Snow sliding off a tree's branches: a soft rush, then it lands in lumps. */
    slide(at: number, hard: number) {
      puff(effects, at, "bandpass", 2600, 0.5, 0.09 * hard, 0.7, 0.12);
      for (let i = 0; i < 7; i++) puff(effects, at + some(0.25, 0.8), "lowpass", some(380, 700), 0.7, some(0.1, 0.22) * hard, 0.09, 0.008);
    },
    /** The outhouse door on its dry hinges, on its way open. */
    creak(at: number, hard: number) {
      const long = some(0.5, 0.65), own = some(0.9, 1.1);
      const o = new OscillatorNode(ctx, { type: "sawtooth", frequency: 60 }), all = new GainNode(ctx, { gain: 0 });
      o.frequency.setValueAtTime(38 * own, at).linearRampToValueAtTime(72 * own, at + long * 0.6).linearRampToValueAtTime(46 * own, at + long);
      for (const [hz, loud] of [[780, 1], [1430, 0.7], [2350, 0.35]]) o.connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: hz * own, Q: 11 })).connect(new GainNode(ctx, { gain: loud })).connect(all);
      all.connect(yard);
      all.gain.setValueAtTime(0, at).linearRampToValueAtTime(0.32 * hard, at + 0.08).setValueAtTime(0.32 * hard, at + long * 0.6).linearRampToValueAtTime(0, at + long);
      o.start(at);
      o.stop(at + long + 0.05);
    },
    /** And clapping shut: wood on wood, and the latch. */
    clap(at: number, hard: number) {
      tone(yard, at, 190, 0.26 * hard, 0.1, "sine", 95);
      puff(yard, at, "bandpass", 1100, 1.6, 0.24 * hard, 0.05);
      puff(yard, at + 0.05, "bandpass", 2700, 4, 0.1 * hard, 0.025);
    },
    /** A bush under his feet: twigs, leaves, and the snow coming off. */
    bush(at: number, hard: number) {
      puff(effects, at, "bandpass", 1500, 0.6, 0.26 * hard, 0.25, 0.03);
      for (let i = 0; i < 9; i++) puff(effects, at + i * 0.035 + some(0, 0.04), "bandpass", some(2200, 5200), 2.5, some(0.08, 0.2) * hard, some(0.015, 0.05));
      puff(effects, at + 0.2, "lowpass", 1100, 0.6, 0.1 * hard, 0.3, 0.06);
    },
    /** All four feet down again after the hop. */
    land(at: number, hard: number) {
      for (const [late, loud] of [[0, 1], [0.07, 0.7], [0.17, 0.85], [0.23, 0.6]]) {
        tone(effects, at + late, some(85, 100), 0.34 * hard * loud, 0.14, "sine", 42);
        puff(effects, at + late, "bandpass", some(900, 1500), 0.7, 0.17 * hard * loud, 0.1, 0.01);
      }
    },
    /** An icicle breaking on the ground. */
    tinkle(at: number, hard: number) {
      puff(effects, at, "highpass", 4200, 0.7, 0.06 * hard, 0.04);
      for (let i = 0; i < 7; i++) tone(effects, at + some(0, 0.02) + i * i * 0.007, some(2600, 6400), (0.045 * hard) / (1 + i * 0.3), some(0.05, 0.16));
    },
    /** Hens talking among themselves: book, book, and now and then a long questioning one. */
    mutter(at: number, near: number) {
      const own = some(0.85, 1.15);
      if (Math.random() < 0.25) {
        hen(at, [330 * own, 390 * own, 470 * own], some(0.45, 0.7), 0.07 * near, 0.5);
        return;
      }
      let t = at;
      for (let i = 0; i < 1 + Math.floor(some(0, 3.9)); i++) {
        hen(t, [some(300, 340) * own, some(370, 430) * own, 270 * own], some(0.06, 0.11), some(0.06, 0.11) * near);
        t += some(0.17, 0.42);
      }
    },
    /** A hoof in the snow, on the road's packed dirt, or on the barn's floor. */
    step(at: number, hard: number, on: "snow" | "road" | "barn" | "metal") {
      // Now and then a buckle on his blanket.
      if (hard > 0.45 && Math.random() < 0.3) for (const hz of [some(3100, 3600), some(4700, 5400)]) tone(effects, at + some(0, 0.03), hz, 0.011 * hard, some(0.05, 0.12));
      if (on === "road") {
        const own = some(0.9, 1.12);
        tone(effects, at, 112 * own, 0.24 * hard, 0.09, "sine", 58);
        puff(effects, at, "bandpass", 620 * own, 1.6, 0.17 * hard, 0.045);
        puff(effects, at + 0.012, "highpass", 3000, 0.6, 0.028 * hard, 0.06, 0.01); // grit
        return;
      }
      if (on === "barn") {
        tone(effects, at, some(210, 260), 0.16 * hard, 0.07, "sine", 120);
        puff(effects, at, "bandpass", 1500, 2, 0.05 * hard, 0.03);
        return;
      }
      if (on === "metal") {
        // The trailer: the knock, the hollow boom of the bed under it, and the steel ringing on, never quite in tune.
        const own = some(0.93, 1.08), loud = 0.6 + 0.4 * hard;
        puff(effects, at, "bandpass", 1900 * own, 1.4, 0.09 * loud, 0.025);
        tone(effects, at, 128 * own, 0.3 * loud, 0.24, "sine", 84);
        tone(effects, at, 196 * own, 0.12 * loud, 0.3, "triangle", 178);
        for (const [hz, much, long] of [[431, 0.055, 0.42], [687, 0.036, 0.34], [1163, 0.02, 0.26], [1874, 0.009, 0.18]]) tone(effects, at + 0.004, hz * own, much * loud, long * some(0.8, 1.15), "sine", hz * own * 0.985);
        return;
      }
      // The crunch: many small breaks, not one, and duller the deeper it goes.
      puff(effects, at, "bandpass", some(1300, 2000), 0.8, 0.11 * hard, some(0.05, 0.08), 0.012);
      for (let i = 0; i < 4; i++) puff(effects, at + 0.008 + i * some(0.012, 0.022), "bandpass", some(1800, 3800) - i * 260, 2.2, (some(0.04, 0.1) * hard) / (1 + i * 0.35), some(0.01, 0.025), 0.002);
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
    /** A startled hen: buk, buk, buk, ba-GAWK. */
    cluck(at: number, hard: number) {
      const own = some(0.9, 1.14);
      let t = at;
      for (let i = 0; i < 2 + Math.floor(some(0, 2.9)); i++) {
        hen(t, [400 * own, 520 * own, 330 * own], 0.055, 0.16 * hard);
        t += some(0.1, 0.15);
      }
      hen(t, [430 * own, 560 * own, 470 * own], 0.09, 0.17 * hard);
      hen(t + 0.1, [620 * own, 1050 * own, 640 * own], some(0.3, 0.42), 0.3 * hard, 0.35);
    },
    /** He found the treat: a quick run up, like an old game. */
    treat(at: number) {
      [67, 71, 74, 79, 83, 86].forEach((midi, i) => tone(effects, at + i * 0.07, pitch(midi), 0.13, i === 5 ? 0.5 : 0.12, "square"));
    },
    /** An old game's beeps: what to play, when, and how long, in sixteenths of a second. */
    beep(at: number, notes: [midi: number, start: number, long: number][]) {
      for (const [midi, start, long] of notes) tone(effects, at + start / 16, pitch(midi), 0.09, long / 16 + 0.04, "square");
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
const LOUD = [0.55, 0.65]; // each recording, so they sound about as loud
let playing = false; // the music is on
let hearing = false; // his hooves, the hay and the rest are on
let next = 0; // when the next line starts
let which = 0;
let song = 0; // 0 the card's, 1 Explore's
let timer = 0;
let hush = 0;
let over: (() => void) | undefined; // told when the tune has played through

// The songs are recordings made by tools/music.py with a small orchestra: Jingle Bells as a sleigh ride for the card,
// and a galloping Joy to the World for Explore. Each is fetched the first time it is wanted. If one won't come, the
// tune is made here instead.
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
    document.addEventListener("pointerup", awake); // an iPhone may keep it asleep after a call, until the next touch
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
    if (!on && band && ctx) band.calm(ctx.currentTime);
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
  step: (hard: number, on: "snow" | "road" | "barn" | "metal") => play("step", (b, t) => b.step(t, hard, on), 0.05),
  air: (blow: number, indoors: boolean) => play("air", (b, t) => b.air(t, blow, indoors), 0.2),
  breath: (hard: number) => play("breath", (b, t) => b.breath(t, hard), 0.3),
  snort: (hard: number) => play("snort", (b, t) => b.snort(t, hard), 2),
  nicker: () => play("nicker", (b, t) => b.nicker(t), 3),
  whinny: (near: number) => play("whinny", (b, t) => b.whinny(t, near), 1),
  answer: () => play("answer", (b, t) => b.whinny(t, 1.5, true), 1.5),
  martins: (hard: number) => play("martins", (b, t) => b.martins(t, hard), 1),
  scold: () => play("scold", (b, t) => b.scold(t), 5),
  creak: (hard: number) => play("creak", (b, t) => b.creak(t, hard), 0.8),
  clap: (hard: number) => play("clap", (b, t) => b.clap(t, hard), 0.12),
  flit: () => play("flit", (b, t) => b.flit(t), 2),
  slide: (hard: number) => play("slide", (b, t) => b.slide(t, hard), 0.8),
  bush: (hard: number) => play("bush", (b, t) => b.bush(t, hard), 0.3),
  land: (hard: number) => play("land", (b, t) => b.land(t, hard), 0.4),
  tinkle: (hard: number) => play("tinkle", (b, t) => b.tinkle(t, hard), 0.06),
  mutter: (near: number) => play("mutter", (b, t) => b.mutter(t, near), 1.2),
  hay: (hard: number) => play("hay", (b, t) => b.hay(t, hard), 0.12),
  thud: (hard: number) => play("thud", (b, t) => b.thud(t, hard), 0.3),
  ball: (hard: number) => play("ball", (b, t) => b.ball(t, hard), 0.12),
  cluck: (hard: number) => play("cluck", (b, t) => b.cluck(t, hard), 0.35),
  treat: () => play("treat", (b, t) => b.treat(t), 1),
  spill: (hard: number) => play("spill", (b, t) => b.spill(t, hard), 1),
  ice: (hard: number) => play("ice", (b, t) => b.ice(t, hard), 0.3),
  /** The game on the barn's TV. */
  beep: (notes: [midi: number, start: number, long: number][]) => play("beep", (b, t) => b.beep(t, notes), 0),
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
