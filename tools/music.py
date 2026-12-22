"""Makes the card's songs with real sampled instruments:  python3 music.py <folder>

Needs: apt install fluidsynth fluid-soundfont-gm ffmpeg, pip install mido.
The tunes are long out of copyright: Jingle Bells (Pierpont, 1857) and Joy to the World (Watts 1719, tune
1839). The arrangements are our own, and the sounds are FluidR3 GM by Frank Wen, under the MIT license.
"""
import random
import subprocess
import sys
from pathlib import Path

import mido

FONT = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
TICKS = 480
KICK, SNARE, CLAP, HAT, OPEN, CRASH, RIDE, TAMB, STICK, TOM1, TOM2, TOM3 = 36, 40, 39, 42, 46, 49, 51, 54, 37, 50, 47, 43
random.seed(1857)


class Band:
    """Notes by instrument. Times are in beats; `swing` makes the second half of a beat come late."""

    def __init__(self, bpm, swing):
        self.bpm, self.swing, self.parts = bpm, swing, {}

    def add(self, name, program, loud=100, pan=64, room=40):
        channel = 9 if name == "drums" else [c for c in range(16) if c != 9][len([n for n in self.parts if n != "drums"])]
        self.parts[name] = dict(channel=channel, program=program, loud=loud, pan=pan, room=room, notes=[])

    def time(self, beat):
        whole, part = divmod(beat, 1)
        if self.swing:
            part = part * 4 / 3 if part <= 0.5 else 2 / 3 + (part - 0.5) * 2 / 3
        return whole + part

    def play(self, name, at, midi, long, loud=90):
        """People are never exactly on time or equally loud, so neither is this."""
        start = max(0, self.time(at) + random.uniform(-0.012, 0.012))
        end = max(start + 0.06, self.time(at + long) - 0.03)
        self.parts[name]["notes"].append((start, end, midi, max(1, min(127, int(loud + random.uniform(-5, 5))))))

    def save(self, path):
        song = mido.MidiFile(ticks_per_beat=TICKS)
        head = mido.MidiTrack([mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(self.bpm))])
        song.tracks.append(head)
        for part in self.parts.values():
            c, track, events = part["channel"], mido.MidiTrack(), []
            track.append(mido.Message("program_change", channel=c, program=part["program"]))
            for control, value in ((7, part["loud"]), (10, part["pan"]), (91, part["room"])):
                track.append(mido.Message("control_change", channel=c, control=control, value=value))
            for start, end, midi, loud in part["notes"]:
                events += [(int(start * TICKS), 1, midi, loud), (int(end * TICKS), 0, midi, 0)]
            now = 0
            for at, on, midi, loud in sorted(events):
                track.append(mido.Message("note_on" if on else "note_off", channel=c, note=midi, velocity=loud, time=at - now))
                now = at
            song.tracks.append(track)
        song.save(path)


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

CHORDS = {"G": (43, "major"), "C": (48, "major"), "D": (50, "major"), "a": (45, "minor"), "A": (45, "major")}
THREE = {"major": (0, 4, 7), "minor": (0, 3, 7)}


def closest(name, around=62):
    """The chord's three notes, moved to sit near one pitch, so the piano's hand hardly moves."""
    root, kind = CHORDS[name]
    return sorted(min((root + s + 12 * o for o in range(-2, 5)), key=lambda n: abs(n - around)) for s in THREE[kind])


def third_below(midi, name):
    """A second voice: the nearest chord note at least a minor third under the tune."""
    root, kind = CHORDS[name]
    return next(n for n in range(midi - 3, midi - 11, -1) if (n - root) % 12 in THREE[kind])


# ---------------------------------------------------------------- rock 'n' roll


def rock_band(bpm):
    b = Band(bpm, True)
    b.add("sax", 66, 112, 58, 45)
    b.add("guitar", 29, 74, 88, 35)
    b.add("twang", 27, 82, 98, 35)
    b.add("piano", 0, 92, 34, 35)
    b.add("bass", 32, 120, 64, 12)
    b.add("brass", 61, 84, 48, 50)
    b.add("drums", 0, 112, 64, 30)
    return b


def count_in(b):
    for beat in range(4):
        b.play("drums", beat, STICK, 0.3, 112)
    for i, tom in enumerate((TOM1, TOM2, TOM3)):
        b.play("drums", 3 + i * 0.33, tom, 0.2, 84 + i * 8)


def rock(b, start, tune, bars, up=0, lead="sax", full=False, tail=True):
    """One time through: a tune over a boogie bass, off-beat piano, guitar shuffle, drums and claps."""
    halves = [(bar * 4 + h * 2, name[h % len(name)]) for bar, name in enumerate(bars) for h in range(2)]
    chord_at = lambda beat: halves[min(len(halves) - 1, int(beat // 2))][1]
    beat = 0
    for midi, long in tune:
        name, at = chord_at(beat), start + beat
        held = long if long < 2 else long * 0.82
        b.play(lead, at, midi + up, held, 104 if beat % 4 == 0 else 96)
        if full:
            b.play("guitar", at, midi + up, held, 88)
            if long >= 1:
                b.play("brass", at, third_below(midi, name) + up, min(held, 1.4), 84)
        if long >= 3:  # room for an answer
            root = CHORDS[chord_at(beat + 2)][0] + 24 + up
            third = 3 if CHORDS[chord_at(beat + 2)][1] == "minor" else 4
            for b2, step, l in ((1.5, 3, 0.2), (1.75, third, 0.3), (2, 7, 0.5), (2.5, 9, 0.5)):
                b.play("twang", at + b2, root + step, l, 98)
        beat += long
    for at, name in halves:
        root, kind = CHORDS[name]
        third = 3 if kind == "minor" else 4
        run = (0, third, 7, 9) if at % 4 == 0 else ((10, 9, 7, third) if name == chord_at(at - 1) and at % 4 else (0, third, 7, third))
        low = root - 12 if root > 47 else root
        for i, step in enumerate(run):
            b.play("bass", start + at + i / 2, low + step + up, 0.46, 108 if i % 2 == 0 else 92)
        for beat in (0, 1):
            for n in closest(name, 64):
                b.play("piano", start + at + beat + 0.5, n + up, 0.28, 88)
            for step in ((0, 7) if beat == 0 else (0, 9)):  # the old rock 'n' roll guitar shuffle
                b.play("twang", start + at + beat, root + step + up, 0.4, 62)
                b.play("twang", start + at + beat + 0.5, root + step + up, 0.25, 52)
        if full and at % 4 == 0:
            for n in closest(name, 68):
                b.play("brass", start + at + 3.5, n + up, 0.3, 80)
    count = len(bars)
    for bar in range(count):
        at = start + bar * 4
        if bar % 8 == 0:
            b.play("drums", at, CRASH, 2, 96)
        for beat in range(4):
            b.play("drums", at + beat, RIDE if full else HAT, 0.3, 82)
            b.play("drums", at + beat + 0.5, RIDE if full else HAT, 0.2, 58)
            b.play("drums", at + beat, TAMB, 0.2, 60 if beat % 2 else 40)
            b.play("drums", at + beat, SNARE if beat % 2 else KICK, 0.3, 108)
            if beat % 2:
                b.play("drums", at + beat, CLAP, 0.3, 92)
        b.play("drums", at + 2.5, KICK, 0.2, 84)
        if tail and bar % 8 == 7 or bar == count - 1:
            for i, tom in enumerate((SNARE, SNARE, TOM1, TOM2, TOM3)):
                b.play("drums", at + 2 + i * 0.4, tom, 0.2, 84 + i * 6)
    return start + count * 4


def big_end(b, at, name, up):
    """Bam, ba-bam!"""
    root = CHORDS[name][0]
    for t, long in ((0, 0.4), (1.5, 0.4), (2, 3.5)):
        for n in closest(name, 62) + closest(name, 74):
            b.play("piano", at + t, n + up, long, 104)
            b.play("brass", at + t, n + up, long, 96)
        for n in (0, 7, 12):
            b.play("guitar", at + t, root + n + up, long, 92)
        b.play("bass", at + t, (root - 12 if root > 47 else root) + up, long, 116)
        b.play("sax", at + t, root + 24 + up, long, 104)
        for d in (KICK, SNARE, CRASH):
            b.play("drums", at + t, d, long, 108)


def jingle_rock():
    b = rock_band(182)
    count_in(b)
    at = rock(b, 4, CHORUS, CHORUS_BARS)
    at = rock(b, at, VERSE, VERSE_BARS, lead="guitar")
    at = rock(b, at, CHORUS, CHORUS_BARS, up=2, full=True)
    big_end(b, at, "G", 2)
    return b


def joy_rock():
    b = rock_band(176)
    count_in(b)
    at = rock(b, 4, JOY, JOY_BARS)
    at = rock(b, at, JOY, JOY_BARS, up=2, full=True)
    big_end(b, at, "D", 2)
    return b


# ---------------------------------------------------------------- the opening: soft and snowy


def jingle_soft():
    b = Band(160, False)
    b.add("celesta", 8, 118, 60, 80)
    b.add("bells", 9, 62, 78, 90)
    b.add("piano", 0, 78, 50, 60)
    b.add("strings", 48, 58, 74, 80)
    b.add("bass", 32, 92, 64, 25)
    b.add("drums", 0, 84, 64, 50)
    for part, (tune, bars, start) in enumerate(((VERSE, VERSE_BARS, 0), (CHORUS, CHORUS_BARS, 64))):
        beat = 0
        for midi, long in tune:
            name = bars[int(beat // 4)]
            b.play("celesta", start + beat, midi + 12, max(long, 0.9), 98 if beat % 4 == 0 else 86)
            if part:
                b.play("bells", start + beat, midi + 12, long, 78)
                if long >= 1:
                    b.play("celesta", start + beat, third_below(midi, name) + 12, long, 62)
            beat += long
        for bar, name in enumerate(bars):
            at, root = start + bar * 4, CHORDS[name][0]
            low = root - 12 if root > 47 else root
            b.play("bass", at, low, 1.6, 92)
            b.play("bass", at + 2, low + 7, 1.4, 78)
            for beat in (1, 3):
                for n in closest(name, 62):
                    b.play("piano", at + beat, n, 0.6, 62)
            for n in closest(name, 67):
                b.play("strings", at, n, 3.95, 66 if part else 50)
            if part:
                for beat in range(4):
                    b.play("drums", at + beat, 83, 0.4, 92 if beat % 2 == 0 else 70)  # sleigh bells
                    b.play("drums", at + beat + 0.5, 83, 0.3, 52)
    for i, n in enumerate((55, 59, 62, 67, 71, 74, 79, 83)):
        b.play("celesta", 128 + i * 0.25, n + 12, 3, 74)
    for n in (43, 50, 55, 59, 62):
        b.play("strings", 128, n, 4.5, 58)
    return b


SONGS = {"jingle-bells": jingle_soft, "jingle-bells-rock-n-roll": jingle_rock, "joy-to-the-world": joy_rock}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name, make in SONGS.items():
        midi, wav = out / f"{name}.mid", out / f"{name}.wav"
        make().save(midi)
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", "44100", "-o", "synth.reverb.active=1", "-F", wav, FONT, midi], check=True)
        polish = "highpass=f=35,acompressor=threshold=-18dB:ratio=2.5:attack=12:release=160,loudnorm=I=-15:TP=-1.5:LRA=9,silenceremove=stop_periods=-1:stop_duration=1:stop_threshold=-55dB"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", polish, "-ar", "44100", "-b:a", "128k", out / f"{name}.mp3"], check=True)
