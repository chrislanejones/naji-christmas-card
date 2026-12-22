"""Makes the card's two songs with a small sampled orchestra:  python3 music.py <folder> [font.sf2] [song]

Needs: apt install fluidsynth musescore-general-soundfont-lossless ffmpeg, pip install mido numpy scipy.
The tunes are long out of copyright: Jingle Bells (Pierpont, 1857) and Joy to the World (Watts 1719, tune
1839). The arrangements are our own. The sounds are MuseScore General by S. Christian Collins, under the MIT
license, with strings from the VSCO 2 Community Edition (CC0).

Every section is recorded on its own, sits in its own place on the stage, swells and fades like players do,
and shares one concert hall.
"""
import random
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import mido
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

FONT = sys.argv[2] if len(sys.argv) > 2 else "/usr/share/sounds/sf2/MuseScore_General_Full.sf2"
STEMS = "stems" in sys.argv  # keep every section by itself too, to look into
RATE, TICKS = 44100, 480
random.seed(1857)

# Who plays: bank, program, how loud next to the others (dB), left to right (-1 to 1), how far back in the hall
# (0 to 1), how late they speak (seconds: slow strings are played a little early). `long` ones hold a note and shape it.
PLAYERS = {
    "violins": (21, 48, 0, -0.55, 0.3, 0.02, True),
    "violins2": (26, 48, -3, -0.25, 0.32, 0.02, True),
    "violas": (31, 48, -4, 0.2, 0.32, 0.02, True),
    "celli": (41, 48, -2.5, 0.45, 0.3, 0.02, True),
    "basses": (51, 48, -4, 0.6, 0.3, 0.02, True),
    "pizz1": (20, 45, -6, -0.45, 0.35, 0, False),
    "pizz2": (30, 45, -6.5, 0.15, 0.35, 0, False),
    "pizz3": (40, 45, -5.5, 0.45, 0.35, 0, False),
    "pizzbass": (50, 45, -4, 0.55, 0.3, 0, False),
    "flute": (17, 73, -5, -0.12, 0.42, 0.01, True),
    "piccolo": (17, 72, -14, -0.2, 0.5, 0.01, True),
    "oboe": (17, 68, -8, 0.08, 0.42, 0.01, True),
    "clarinet": (17, 71, -4.5, -0.05, 0.42, 0.01, True),
    "bassoon": (17, 70, -7, 0.15, 0.42, 0.01, True),
    "horns": (17, 60, -4, -0.4, 0.6, 0.015, True),
    "trumpets": (17, 56, -5.5, 0.3, 0.55, 0.01, True),
    "trombones": (17, 57, -7, 0.45, 0.55, 0.01, True),
    "harp": (0, 46, -8, -0.65, 0.4, 0, False),
    "glock": (0, 9, -17, -0.35, 0.6, 0, False),
    "celesta": (0, 8, -13, -0.4, 0.5, 0, False),
    "timpani": (0, 47, -6, 0.1, 0.6, 0, False),
    "bells": (128, 48, -19, 0.35, 0.5, 0, False),  # sleigh bells
    "cymbals": (128, 48, -14, 0.2, 0.6, 0, False),
    "snare": (128, 48, -15, 0.12, 0.55, 0, False),
}
SLEIGH_BELL, TRIANGLE, CRASH, SNARE, TAMBOURINE = 83, 81, 49, 38, 54


class Orchestra:
    def __init__(self, bpm):
        self.tempo, self.parts = [(0, bpm)], {}

    def slow(self, beat, bpm):
        self.tempo.append((beat, bpm))

    def play(self, who, at, midi, long, loud=80, shape="flat"):
        """One note. `shape`: flat, swell (up and back), grow, fade or push (a firm start that eases off)."""
        self.parts.setdefault(who, []).append((at, midi, long, loud, shape))

    def chord(self, who, at, notes, long, loud=80, shape="flat", roll=0):
        for i, n in enumerate(notes):
            self.play(who, at + i * roll, n, long - i * roll, loud, shape)

    def seconds(self, beat):
        now = 0
        for (a, bpm), (b, _) in zip(self.tempo, [*self.tempo[1:], (1e9, 0)]):
            if beat <= a:
                break
            now += (min(beat, b) - a) * 60 / bpm
        return now

    def score(self, who, path):
        """One section's notes as a MIDI file, in plain seconds (120 beats a minute, so a beat is half a second)."""
        bank, program, *_, late, holds = PLAYERS[who]
        events, tick = [], lambda s: max(0, int(s * 2 * TICKS))
        channel = 9 if bank == 128 else 0
        notes = sorted(self.parts[who])
        lag = 0
        for i, (at, midi, long, loud, shape) in enumerate(notes):
            # Players drift a little, together, and never land all at once.
            lag = 0.7 * lag + random.gauss(0, 0.0035)
            start = self.seconds(at) + lag + random.gauss(0, 0.003) - late + 0.1
            again = any(n[1] == midi and abs(n[0] - at - long) < 0.02 for n in notes[i + 1 : i + 12])
            end = self.seconds(at + long) + 0.1 - late + (-0.05 if again or not holds else 0.035 if long >= 1 else -0.01)
            end = max(end, start + 0.07)
            hit = int(np.clip(loud + random.gauss(0, 3), 12, 124))
            events += [(tick(start), 2, mido.Message("note_on", channel=channel, note=midi, velocity=hit)), (tick(end), 0, mido.Message("note_off", channel=channel, note=midi))]
            if holds:
                span = end - start
                for k in range(max(1, int(span / 0.04))):
                    t = k * 0.04 / span
                    arch = {"flat": 1, "swell": 0.8 + 0.26 * np.sin(np.pi * min(1, t * 1.05)), "grow": 0.55 + 0.5 * t, "fade": 1.02 - 0.75 * t, "push": 0.8 + 0.25 * np.exp(-t * 5)}[shape]
                    level = int(np.clip(loud * arch, 8, 122))
                    for control in (2, 11):  # 2 is how hard they play, 11 how loud it comes out
                        value = level if control == 2 else int(np.clip(70 + 50 * arch, 20, 127))
                        events.append((tick(start + k * 0.04), 1, mido.Message("control_change", channel=channel, control=control, value=value)))
        song, track = mido.MidiFile(ticks_per_beat=TICKS), mido.MidiTrack()
        if bank != 128:
            track.append(mido.Message("control_change", channel=channel, control=0, value=bank))
        track.append(mido.Message("program_change", channel=channel, program=program))
        now = 0
        for at, _, message in sorted(events, key=lambda e: e[:2]):
            track.append(message.copy(time=at - now))
            now = at
        song.tracks.append(track)
        song.save(path)

    def record(self, name, out):
        """Every section by itself, then all of them in the hall."""
        def one(who):
            midi, wav = out / f"{name}-{who}.mid", out / f"{name}-{who}.wav"
            self.score(who, midi)
            subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-r", str(RATE), "-o", "synth.reverb.active=0", "-o", "synth.chorus.active=0", "-o", "synth.polyphony=512", "-O", "s24", "-T", "wav", "-F", wav, FONT, midi], check=True, stderr=subprocess.DEVNULL)
            rate, sound = wavfile.read(wav)
            midi.unlink()
            wav.unlink()
            return who, sound.astype(np.float64) / 2**31

        with ThreadPoolExecutor(4) as pool:
            stems = dict(pool.map(one, self.parts))
        length = max(len(s) for s in stems.values()) + int(2.4 * RATE)
        if STEMS:
            np.savez(out / f"{name}-stems.npz", **{w: s.astype(np.float32) for w, s in stems.items()})
        dry, wet = np.zeros((length, 2)), np.zeros((length, 2))
        for who, sound in stems.items():
            _, _, level, pan, back, *_ = PLAYERS[who]
            # The same loudness for all while they play, then each one's own place in the balance.
            power = np.diff(np.concatenate([[0], (sound**2).sum(1).cumsum()])[::8820]) / 8820
            busy = power[power > power.max() * 0.03]
            sound = sound * (0.07 / np.sqrt(busy.mean())) * 10 ** (level / 20)
            mid, side = sound.mean(1), (sound[:, 0] - sound[:, 1]) * 0.35
            angle = (pan * 0.75 + 1) * np.pi / 4
            placed = np.stack([mid * np.cos(angle) + side * 0.5, mid * np.sin(angle) - side * 0.5], 1) * 1.414
            dry[: len(placed)] += placed * (1 - back * 0.45)
            wet[: len(placed)] += placed * (0.35 + back)
        room = hall()
        wet = np.stack([fftconvolve(wet[:, c], room[:, c])[:length] for c in (0, 1)], 1)
        mix = sosfilt(butter(2, 38, "high", fs=RATE, output="sos"), dry + wet, axis=0)
        # No long quiet before or after.
        loud = np.flatnonzero(np.abs(mix).max(1) > np.abs(mix).max() * 0.004)
        mix = mix[max(0, loud[0] - 900) : loud[-1]]
        mix[-22050:] *= np.linspace(1, 0, 22050)[:, None] ** 1.5
        return mix / np.abs(mix).max() * 0.9


def hall():
    """A warm hall, two seconds long: a few clear first echoes, then a tail whose highs die sooner."""
    rng, n = np.random.default_rng(7), int(2.3 * RATE)
    t = np.arange(n) / RATE
    tail = np.zeros((n, 2))
    for low, high, last, amount in ((60, 350, 2.0, 0.9), (350, 1400, 1.8, 1), (1400, 4200, 1.35, 0.75), (4200, 9500, 0.8, 0.42)):
        band = sosfilt(butter(2, (low, high), "band", fs=RATE, output="sos"), rng.standard_normal((n, 2)), axis=0)
        tail += band / band.std() * amount * np.exp(-6.9 * t / last)[:, None]
    tail *= np.clip((t - 0.018) / 0.05, 0, 1)[:, None]
    tail /= np.sqrt((tail**2).sum(0))
    for ms, left, right in ((17, 0.2, 0.09), (23, 0.08, 0.19), (31, 0.15, 0.07), (41, 0.06, 0.13), (53, 0.09, 0.07), (67, 0.05, 0.08)):
        tail[int(ms * RATE / 1000)] += (left, right)
    return tail * 0.62


# ---------------------------------------------------------------- the tunes: (note, beats)

JINGLE = [(71, 1), (71, 1), (71, 2), (71, 1), (71, 1), (71, 2), (71, 1), (74, 1), (67, 1.5), (69, 0.5), (71, 4)]
SLEIGH = [(72, 1), (72, 1), (72, 1.5), (72, 0.5), (72, 1), (71, 1), (71, 1), (71, 0.5), (71, 0.5)]
CHORUS = [*JINGLE, *SLEIGH, (71, 1), (69, 1), (69, 1), (71, 1), (69, 2), (74, 2),
          *JINGLE, *SLEIGH, (74, 1), (74, 1), (72, 1), (69, 1), (67, 4)]
VERSE = [(62, 1), (71, 1), (69, 1), (67, 1), (62, 3), (62, 0.5), (62, 0.5), (62, 1), (71, 1), (69, 1), (67, 1), (64, 4),
         (64, 1), (72, 1), (71, 1), (69, 1), (66, 4), (74, 1), (74, 1), (72, 1), (69, 1), (71, 4),
         (62, 1), (71, 1), (69, 1), (67, 1), (62, 4), (62, 1), (71, 1), (69, 1), (67, 1), (64, 3), (64, 1),
         (64, 1), (72, 1), (71, 1), (69, 1), (74, 1), (74, 1), (74, 1), (74, 1), (76, 1), (74, 1), (72, 1), (69, 1), (67, 2), (74, 2)]
VERSE_BARS, CHORUS_BARS = "GGGCaDDGGGGCaDDG", "GGGGCGaDGGGGCGDG"

JOY = [(74, 2), (73, 1.5), (71, 0.5), (69, 3), (67, 1), (66, 2), (64, 2), (62, 3), (69, 1), (71, 3), (71, 1), (73, 3), (73, 1), (74, 3), (74, 1),
       (74, 1), (73, 1), (71, 1), (69, 1), (69, 1.5), (67, 0.5), (66, 1), (74, 1),
       (74, 1), (73, 1), (71, 1), (69, 1), (69, 1.5), (67, 0.5), (66, 1), (66, 1),
       (66, 1), (66, 1), (66, 1), (66, 0.5), (67, 0.5), (69, 3), (67, 0.5), (66, 0.5),
       (64, 1), (64, 1), (64, 1), (64, 0.5), (66, 0.5), (67, 3), (66, 0.5), (64, 0.5),
       (62, 1), (74, 2), (71, 1), (69, 1.5), (67, 0.5), (66, 1), (67, 1), (66, 2), (64, 2), (62, 4)]
# One letter a bar, or two for half a bar each. E is E minor, A is A7.
JOY_BARS = ["D", "D", "DA", "D", "G", "A", "D", "D", "D", "D", "D", "D", "D", "A", "A", "DG", "D", "DA", "D", "A"]
JOY_BARS[-1] = "D"

CHORDS = {"G": (7, (0, 4, 7)), "C": (0, (0, 4, 7)), "D": (2, (0, 4, 7)), "a": (9, (0, 3, 7)), "A": (9, (0, 4, 7)), "e": (4, (0, 3, 7))}


def near(name, around, up=0, count=3):
    """The chord's notes closest to one pitch, low to high, so nobody has to jump."""
    root, steps = CHORDS[name]
    every = [n for n in range(24, 108) if (n - root - up) % 12 in steps]
    return sorted(sorted(every, key=lambda n: (abs(n - around), n))[:count])


def root(name, lowest, up=0, step=0):
    """The chord's root (or its fifth) as the first one at or above a pitch."""
    want = (CHORDS[name][0] + up + step) % 12
    return next(n for n in range(lowest, lowest + 12) if n % 12 == want)


def under(midi, name, up=0):
    """A second voice: the nearest chord note at least a minor third under the tune."""
    r, steps = CHORDS[name]
    return next(n for n in range(midi - 3, midi - 12, -1) if (n - r - up) % 12 in steps)


def chord_at(bars, beat):
    name = bars[min(len(bars) - 1, int(beat // 4))]
    return name[0] if len(name) == 1 or beat % 4 < 2 else name[1]


def sing(o, who, start, tune, bars, first=0, last=99, up=0, loud=80, second=False, short=False, climb=0):
    """The tune from one bar to another: strong beats lean, long notes swell, and each four bars rise and fall."""
    beat = 0
    for midi, long in tune:
        bar = beat / 4
        if first <= bar < last:
            place = (bar % 4) / 4
            level = loud * (0.92 + 0.12 * np.sin(np.pi * place)) + (5 if beat % 4 == 0 else 1 if beat % 2 == 0 else -4) + climb * (bar - first)
            note = under(midi, chord_at(bars, beat)) if second else midi
            o.play(who, start + beat, note + up, long * (0.55 if short and long <= 1 else 1), level, "swell" if long >= 2 else "push" if long >= 1 else "flat")
        beat += long


def halves(bars, first, last):
    return [(b * 4 + h, chord_at(bars, b * 4 + h)) for b in range(first, min(last, len(bars))) for h in (0, 2)]


def pluck(o, start, bars, first, last, up=0, loud=66):
    """Oom-pah on plucked strings: basses and cellos on the beat, the rest after it."""
    for at, name in halves(bars, first, last):
        low = root(name, 40, up, 0 if at % 4 == 0 else 7)
        o.play("pizzbass", start + at, low - 12 if low >= 40 else low, 0.9, loud + 8)
        o.play("pizz3", start + at, low, 0.8, loud)
        o.chord("pizz2", start + at + 1, near(name, 60, up)[:2], 0.6, loud - 8)
        o.chord("pizz1", start + at + 1, near(name, 67, up)[1:], 0.6, loud - 10)


def pad(o, who, start, bars, first, last, around, up=0, loud=50, count=2, shape="swell"):
    """Held chords. The same one twice is held on."""
    held = []
    for at, name in halves(bars, first, last):
        if held and held[-1][1] == name and at % 8:
            held[-1][2] += 2
        else:
            held.append([at, name, 2])
    for at, name, long in held:
        o.chord(who, start + at, near(name, around, up, count), long, loud, shape)


def sleigh(o, start, beats, loud=70):
    for b in range(int(beats)):
        o.play("bells", start + b, SLEIGH_BELL, 0.4, loud if b % 2 == 0 else loud - 16)
        o.play("bells", start + b + 0.5, SLEIGH_BELL, 0.3, loud - 28)


def ripple(o, start, notes, long, loud=60, who="harp", rise=0):
    for i, n in enumerate(notes):
        o.play(who, start + i * long / len(notes), n, 1.5, loud + rise * i / len(notes))


def roll(o, start, long, note, low, high):
    """The timpani, faster than you can count, getting louder."""
    count = int(long * 6)
    for i in range(count):
        o.play("timpani", start + i / 6, note, 0.3, low + (high - low) * (i / count) ** 1.5)


SCALE = {"G": (0, 2, 4, 6, 7, 9, 11), "D": (1, 2, 4, 6, 7, 9, 11)}


def run(o, who, start, top, count, key, up=0, loud=60, step=0.25, down=False):
    """A quick scale that lands just before `start + count * step`."""
    notes = [n for n in range(top - 24, top + 1) if (n - up) % 12 in SCALE[key]][-count:]
    for i, n in enumerate(reversed(notes) if down else notes):
        o.play(who, start + i * step, n, step * 0.95, loud + (0 if down else 14 * i / count))


# ---------------------------------------------------------------- the card: a sleigh ride


def jingle_bells():
    o = Orchestra(166)
    # The sleigh comes nearer: horns far away, then the woodwinds.
    sleigh(o, 0, 16, 48)
    for at in (0, 4):
        for b, long in ((0, 1), (1, 1), (2, 2)):
            o.chord("horns", at + b, (59, 62), long, 44 + at, "swell" if long > 1 else "push")
        ripple(o, at, (43, 50, 55, 59, 62, 67, 71, 74), 4, 46)
    for (n, long), at in zip([(71, 1), (74, 1), (67, 1.5), (69, 0.5), (69, 4)], (8, 9, 10, 11.5, 12)):
        o.play("clarinet", at, n, long, 64, "swell" if long > 1 else "flat")
        o.play("flute", at, n + 12, long, 58, "swell" if long > 1 else "flat")
    ripple(o, 8, (43, 50, 55, 59, 62, 67, 71, 74), 4, 46)
    for who, notes in (("violins", (74,)), ("violins2", (69,)), ("violas", (60, 66)), ("celli", (50,))):
        o.chord(who, 12, notes, 3.8, 62, "grow")
    ripple(o, 14, [n for n in range(50, 87) if n % 12 in SCALE["G"]], 2, 38, rise=24)

    # The verse. First the clarinet over plucked strings, with the flute an octave up on the way out.
    v = 16
    sing(o, "clarinet", v, VERSE, VERSE_BARS, 0, 8, loud=78)
    sing(o, "flute", v, VERSE, VERSE_BARS, 4, 8, up=12, loud=62)
    pluck(o, v, VERSE_BARS, 0, 8, loud=62)
    pad(o, "horns", v, VERSE_BARS, 4, 8, 57, loud=40)
    pad(o, "violas", v, VERSE_BARS, 2, 8, 62, loud=36)
    for bar, notes in ((1, (74, 79, 83)), (3, (76, 79, 84)), (5, (74, 78, 81)), (7, (79, 83, 86))):
        ripple(o, v + bar * 4 + 1.5, notes, 1.5, 58)
        o.play("celesta", v + bar * 4 + 2, notes[-1], 1.5, 56)
    # Then the violins take it, a second voice under them, and the cellos sing against it.
    sing(o, "violins", v, VERSE, VERSE_BARS, 8, 16, loud=76, climb=1.6)
    sing(o, "violins2", v, VERSE, VERSE_BARS, 8, 16, loud=62, second=True, climb=1.6)
    sing(o, "oboe", v, VERSE, VERSE_BARS, 12, 16, loud=62)
    pad(o, "violas", v, VERSE_BARS, 8, 16, 59, loud=50)
    for bar, line in enumerate(((55, 59), (62, 59), (55, 59), (60, 64), (57, 60), (62, 57), (54, 60), (59, 62))):
        for h, n in enumerate(line):
            o.play("celli", v + 32 + bar * 4 + h * 2, n, 2, 66 + bar, "swell")
    for at, name in halves(VERSE_BARS, 8, 16):
        o.play("pizzbass", v + at, root(name, 31, 0, 0 if at % 4 == 0 else 7), 1, 72)
    for bar in range(8, 14):
        ripple(o, v + bar * 4, near(VERSE_BARS[bar], 64, 0, 4) + near(VERSE_BARS[bar], 72, 0, 4)[1:], 4, 46)
    pad(o, "horns", v, VERSE_BARS, 12, 16, 57, loud=56)
    sleigh(o, v + 32, 32, 42)
    roll(o, v + 61, 3, 50, 26, 74)
    run(o, "flute", v + 62, 86, 8, "G", loud=58)
    run(o, "violins2", v + 62, 74, 8, "G", loud=58)

    # The chorus everybody knows. Strings in octaves, horns below, and the sleigh bells right here.
    c = v + 64
    sing(o, "violins", c, CHORUS, CHORUS_BARS, 0, 16, up=12, loud=84)
    sing(o, "violins2", c, CHORUS, CHORUS_BARS, 0, 16, loud=82)
    sing(o, "horns", c, CHORUS, CHORUS_BARS, 0, 8, loud=68, second=True)
    sing(o, "clarinet", c, CHORUS, CHORUS_BARS, 0, 8, loud=66, second=True)
    sing(o, "glock", c, CHORUS, CHORUS_BARS, 0, 16, up=12, loud=52)
    pluck(o, c, CHORUS_BARS, 0, 16, loud=74)
    pad(o, "violas", c, CHORUS_BARS, 0, 16, 62, loud=60)
    pad(o, "celli", c, CHORUS_BARS, 0, 16, 52, loud=62, count=1)
    pad(o, "bassoon", c, CHORUS_BARS, 0, 16, 50, loud=58, count=1)
    sleigh(o, c, 64, 72)
    for at, name in halves(CHORUS_BARS, 0, 16):
        if name in "GD" and at % 4 == 0:
            o.play("timpani", c + at, 43 if name == "G" else 50, 1.5, 58 if at < 32 else 78)
    # The woodwinds laugh in the gaps.
    for bar in (3, 11):
        for i, n in enumerate((83, 86, 91, 86, 83, 86)):
            o.play("flute", c + bar * 4 + 1 + i * 0.5, n, 0.4, 66)
            o.play("clarinet", c + bar * 4 + 1 + i * 0.5, n - 12, 0.4, 62)
    run(o, "flute", c + 30, 93, 8, "G", loud=62)
    run(o, "clarinet", c + 30, 81, 8, "G", loud=62)
    # The second time, with the brass.
    o.play("cymbals", c + 32, CRASH, 4, 70)
    sing(o, "trumpets", c, CHORUS, CHORUS_BARS, 8, 16, loud=74)
    sing(o, "horns", c, CHORUS, CHORUS_BARS, 8, 16, loud=78, second=True)
    pad(o, "trombones", c, CHORUS_BARS, 8, 16, 53, loud=62)
    sing(o, "flute", c, CHORUS, CHORUS_BARS, 12, 16, up=24, loud=60)
    pad(o, "basses", c, CHORUS_BARS, 8, 16, 38, loud=64, count=1)

    # Slowing down, a big warm chord, and the sleigh is gone.
    e = c + 64
    o.slow(e - 6, 150)
    o.slow(e - 3, 126)
    o.slow(e, 112)
    roll(o, e - 2, 2, 50, 40, 82)
    o.play("cymbals", e, CRASH, 5, 60)
    o.play("timpani", e, 43, 2, 84)
    for who, notes, loud in (("violins", (83, 79), 80), ("violins2", (74,), 74), ("violas", (67, 62), 70), ("celli", (55,), 72), ("basses", (43,), 70), ("horns", (59, 62), 62), ("trumpets", (71,), 54), ("trombones", (50, 55), 54), ("flute", (91,), 56), ("clarinet", (74,), 56)):
        o.chord(who, e, notes, 6.5 if who[:2] in ("vi", "ce", "ba") else 4, loud, "fade")
    ripple(o, e + 0.5, [n for n in range(55, 104) if n % 12 in (7, 11, 2)], 3, 48, rise=8)
    for i, n in enumerate((83, 86, 91)):
        o.play("celesta", e + 4 + i * 0.5, n, 2, 54)
        o.play("glock", e + 4 + i * 0.5, n, 2, 40)
    for b in range(5):
        o.play("bells", e + b, SLEIGH_BELL, 0.4, 56 - b * 8)
    o.chord("pizz1", e + 6.5, (67, 71), 0.8, 60)
    o.play("pizz3", e + 6.5, 43, 0.8, 64)
    o.play("pizzbass", e + 6.5, 31, 0.8, 66)
    return o


# ---------------------------------------------------------------- Explore: a bright, galloping Joy to the World


def gallop(o, start, bars, first, last, up=0, loud=66):
    """The strings trot: a bow on every half beat, hardest on the beat."""
    for at, name in halves(bars, first, last):
        low = root(name, 40, up)
        for i in range(4):
            hard = loud + (12 if i == 0 else 4 if i == 2 else -8)
            o.play("celli", start + at + i / 2, low + (12 if i == 3 and low < 46 else 0), 0.34, hard)
            o.chord("violas", start + at + i / 2, near(name, 62, up, 2), 0.32, hard - 8)
        o.play("pizzbass", start + at, root(name, 28, up), 0.9, loud + 10)
        o.play("pizzbass", start + at + 1, root(name, 28, up, 7), 0.8, loud - 2)


def march(o, start, beats, loud=60):
    for b in range(int(beats)):
        o.play("snare", start + b, SNARE, 0.2, loud + (8 if b % 2 else -10))
        for k in (0.5, 0.75) if b % 4 != 3 else (0.25, 0.5, 0.75):
            o.play("snare", start + b + k, SNARE, 0.15, loud - 22 + 8 * k)
        o.play("bells", start + b, SLEIGH_BELL, 0.4, loud + 6 if b % 2 == 0 else loud - 10)
        o.play("bells", start + b + 0.5, SLEIGH_BELL, 0.3, loud - 20)


def joy_to_the_world():
    o = Orchestra(178)
    # Drums and brass call everyone out.
    for bar in (0, 1):
        for b, n in ((0, 50), (1.5, 45), (2, 50), (3, 45)):
            o.play("timpani", bar * 4 + b, n, 0.8, 74 + bar * 6)
    for at, notes in ((0, (62, 66, 69)), (1.5, (62, 66, 69)), (2, (66, 69, 74)), (4, (64, 69, 73)), (5.5, (64, 69, 73)), (6, (67, 73, 76))):
        long = 0.6 if at % 2 else 1.3 if at % 4 == 0 else 1.9
        o.chord("trumpets", at, notes[1:], long, 78, "push")
        o.chord("horns", at, [n - 12 for n in notes], long, 78, "push")
    run(o, "violins", 6, 85, 8, "D", loud=70)
    run(o, "flute", 6, 97, 8, "D", loud=62)
    march(o, 0, 8, 52)

    a = 8
    # Trumpets and violins together, over trotting strings.
    o.play("cymbals", a, CRASH, 3, 66)
    sing(o, "violins", a, JOY, JOY_BARS, 0, 4, loud=86)
    sing(o, "trumpets", a, JOY, JOY_BARS, 0, 4, loud=76)
    sing(o, "horns", a, JOY, JOY_BARS, 0, 8, loud=70, second=True)
    gallop(o, a, JOY_BARS, 0, 8)
    sing(o, "violins", a, JOY, JOY_BARS, 4, 8, loud=84, climb=2)
    sing(o, "violins2", a, JOY, JOY_BARS, 0, 8, loud=74, second=True)
    sing(o, "oboe", a, JOY, JOY_BARS, 4, 8, loud=70)
    march(o, a, 32, 50)
    # Hushed: the woodwinds pass it round on tiptoe.
    sing(o, "flute", a, JOY, JOY_BARS, 8, 10, up=12, loud=68, short=True)
    sing(o, "clarinet", a, JOY, JOY_BARS, 8, 10, loud=68, short=True)
    sing(o, "oboe", a, JOY, JOY_BARS, 10, 12, loud=70, short=True)
    sing(o, "bassoon", a, JOY, JOY_BARS, 10, 12, up=-12, loud=68, short=True)
    pluck(o, a, JOY_BARS, 8, 12, loud=62)
    sing(o, "celesta", a, JOY, JOY_BARS, 8, 12, up=12, loud=48)
    sleigh(o, a + 32, 16, 50)
    # Building: the violins sing and the horns and cellos answer.
    sing(o, "violins", a, JOY, JOY_BARS, 12, 20, loud=76, climb=2)
    sing(o, "clarinet", a, JOY, JOY_BARS, 12, 20, loud=66, climb=1)
    sing(o, "violins2", a, JOY, JOY_BARS, 12, 20, loud=66, second=True, climb=2)
    gallop(o, a, JOY_BARS, 12, 20, loud=62)
    for bar, notes in ((13, (57, 57, 57, 57, 59, 61)), (15, (62, 62, 59, 59, 57, 55))):
        for i, (n, at) in enumerate(zip(notes, (0, 0.5, 1, 1.5, 2, 3))):
            o.play("horns", a + bar * 4 + at, n, 0.45 if at < 2 else 1, 72, "push")
    pad(o, "horns", a, JOY_BARS, 16, 20, 57, loud=66)
    march(o, a + 48, 32, 52)
    roll(o, a + 76, 4, 45, 34, 88)

    # Up a step, and now everybody.
    up, b = 2, a + 80
    run(o, "violins2", b - 2, 76, 8, "D", up, loud=72)
    run(o, "flute", b - 2, 100, 8, "D", up, loud=66)
    o.play("cymbals", b, CRASH, 4, 84)
    sing(o, "violins", b, JOY, JOY_BARS, up=12 + up, loud=90)
    sing(o, "violins2", b, JOY, JOY_BARS, up=up, loud=86)
    sing(o, "trumpets", b, JOY, JOY_BARS, 0, 8, up=up, loud=84)
    sing(o, "trumpets", b, JOY, JOY_BARS, 12, 20, up=up, loud=82, climb=1)
    sing(o, "clarinet", b, JOY, JOY_BARS, up=up, loud=70)
    sing(o, "glock", b, JOY, JOY_BARS, up=12 + up, loud=56)
    gallop(o, b, JOY_BARS, 0, 20, up, loud=74)
    pad(o, "horns", b, JOY_BARS, 0, 20, 59, up, loud=76)
    pad(o, "trombones", b, JOY_BARS, 0, 8, 52, up, loud=72)
    pad(o, "trombones", b, JOY_BARS, 12, 20, 52, up, loud=74)
    pad(o, "basses", b, JOY_BARS, 0, 20, 36, up, loud=70, count=1)
    march(o, b, 78, 62)
    for at, name in halves(JOY_BARS, 0, 20):
        if name in "DA" and at % 4 == 0:
            o.play("timpani", b + at, 52 if name == "D" else 47, 1.4, 82)
    for bar in (3, 7, 13, 15):
        run(o, "piccolo", b + bar * 4 + 1, 98, 8, "D", up, loud=66)
        run(o, "flute", b + bar * 4 + 1, 88, 8, "D", up, loud=70)
    o.play("cymbals", b + 48, CRASH, 4, 78)

    # Bam, ba-bam!
    e = b + 80
    o.slow(e - 4, 160)
    roll(o, e - 2, 2, 52, 50, 92)
    for at, long in ((0, 0.45), (1.5, 0.45), (2, 4)):
        shape = "push" if long < 1 else "fade"
        for who, notes, loud in (("violins", (88, 80), 92), ("violins2", (76, 71), 88), ("violas", (68, 64), 84), ("celli", (52,), 88), ("basses", (40,), 84), ("horns", (59, 64), 86), ("trumpets", (71, 76), 86), ("trombones", (52, 56), 80), ("flute", (92,), 70), ("piccolo", (88,), 56), ("clarinet", (80,), 70)):
            o.chord(who, e + at, notes, long, loud, shape)
        o.play("timpani", e + at, 52 if at != 1.5 else 47, long, 92)
        o.play("snare", e + at, SNARE, 0.3, 74)
    o.play("cymbals", e + 2, CRASH, 5, 88)
    ripple(o, e + 2.2, [n for n in range(52, 101) if n % 12 in (4, 8, 11)], 2, 56, rise=14)
    for k in range(8):
        o.play("bells", e + 2 + k / 2, SLEIGH_BELL, 0.3, 70 - k * 6)
    return o


SONGS = {"jingle-bells": (jingle_bells, -17), "joy-to-the-world": (joy_to_the_world, -16)}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    asked = [n for n in SONGS if n in sys.argv] or SONGS
    for name in asked:
        make, loud = SONGS[name]
        wav = out / f"{name}.wav"
        wavfile.write(wav, RATE, (make().record(name, out) * 32767).astype(np.int16))
        # A light touch: an orchestra should breathe, so one gain for the whole song and only the peaks held down.
        tone = "highshelf=f=5500:g=2,acompressor=threshold=-14dB:ratio=1.5:attack=40:release=300"
        heard = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", wav, "-af", f"{tone},ebur128=framelog=quiet", "-f", "null", "-"], check=True, capture_output=True, text=True).stderr
        gain = loud - float(heard.split("I:")[-1].split("LUFS")[0])
        polish = f"{tone},volume={gain:.2f}dB,alimiter=limit=0.84:attack=4:release=80:level=false"
        # Then small, for phones.
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", polish, "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "80k", "-abr", "1", "-joint_stereo", "1", "-map_metadata", "-1", out / f"{name}.mp3"], check=True)
        print(name, (out / f"{name}.mp3").stat().st_size, f"gain {gain:.1f} dB")
