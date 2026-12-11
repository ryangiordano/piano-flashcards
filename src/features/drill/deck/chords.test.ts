import { describe, expect, it } from "vitest";
import { CHORD_QUALITIES, chordId, chordPlacements, chordTitle, makeChord, nextChord } from "./chords";

const PIANO = { lo: 36, hi: 96 };
const keys = (rootMidi: number, quality: "maj" | "min") => makeChord(rootMidi, quality, "both").cards.map((c) => c.key);

describe("makeChord", () => {
  it("builds a major triad in playing order", () => {
    const chord = makeChord(60, "maj", "treble");
    expect(chord.cards.map((c) => c.midi)).toEqual([60, 64, 67]);
    expect(keys(60, "maj")).toEqual(["c/4", "e/4", "g/4"]);
    expect(chord.title).toBe("C major");
    expect(chord.id).toBe("c:0:maj");
  });

  it("builds a minor triad", () => {
    expect(makeChord(57, "min", "bass").cards.map((c) => c.midi)).toEqual([57, 60, 64]);
    expect(makeChord(57, "min", "bass").title).toBe("A minor");
  });

  it("spells flat chords with flats, never a sharp or double accidental", () => {
    expect(keys(61, "maj")).toEqual(["db/4", "f/4", "ab/4"]);
    expect(keys(63, "min")).toEqual(["eb/4", "gb/4", "bb/4"]);
    expect(makeChord(61, "maj", "both").cards.map((c) => c.accidental)).toEqual(["b", null, "b"]);
  });

  it("spells sharp chords with sharps", () => {
    expect(keys(68, "min")).toEqual(["g#/4", "b/4", "d#/5"]);
    expect(keys(66, "maj")).toEqual(["f#/4", "a#/4", "c#/5"]);
    expect(makeChord(66, "maj", "both").cards.map((c) => c.accidental)).toEqual(["#", "#", "#"]);
  });

  it("puts each note's octave on the right side of C", () => {
    expect(keys(71, "maj")).toEqual(["b/4", "d#/5", "f#/5"]);
    expect(keys(59, "maj")).toEqual(["b/3", "d#/4", "f#/4"]);
  });

  it("names every pitch class and quality without a double accidental", () => {
    for (const quality of CHORD_QUALITIES) {
      for (let pc = 0; pc < 12; pc++) {
        const chord = makeChord(48 + pc, quality, "both");
        expect(chord.id).toBe(chordId(pc, quality));
        expect(chord.cards.every((c) => /^[a-g][#b]?\/\d$/.test(c.key))).toBe(true);
        expect(chord.cards.map((c) => c.midi)).toEqual(chord.cards.map((c) => c.midi).sort((a, b) => a - b));
      }
    }
  });

  it("assigns each note its own clef in both-clef mode and one clef otherwise", () => {
    expect(makeChord(57, "maj", "both").cards.map((c) => c.clef)).toEqual(["bass", "treble", "treble"]);
    expect(makeChord(72, "maj", "treble").cards.every((c) => c.clef === "treble")).toBe(true);
    expect(makeChord(40, "min", "bass").cards.every((c) => c.clef === "bass")).toBe(true);
  });
});

describe("chordTitle", () => {
  it("names a chord id", () => {
    expect(chordTitle("c:1:maj")).toBe("D♭ major");
    expect(chordTitle("c:8:min")).toBe("G♯ minor");
  });

  it.each(["60", "c:12:maj", "c:0:dim", "c:x:maj", "", "chord"])("returns null for %s", (id) => {
    expect(chordTitle(id)).toBeNull();
  });
});

describe("chordPlacements", () => {
  it("only offers all-natural chords when accidentals are off", () => {
    const ids = new Set(chordPlacements(PIANO, false).map((p) => p.id));
    expect([...ids].sort()).toEqual(["c:0:maj", "c:2:min", "c:4:min", "c:5:maj", "c:7:maj", "c:9:min"].sort());
  });

  it("offers every pitch class and quality when accidentals are on", () => {
    expect(new Set(chordPlacements(PIANO, true).map((p) => p.id)).size).toBe(24);
  });

  it("keeps every note inside the range", () => {
    const range = { lo: 60, hi: 72 };
    for (const p of chordPlacements(range, true)) {
      const notes = makeChord(p.rootMidi, p.quality, "both").cards.map((c) => c.midi);
      expect(Math.min(...notes)).toBeGreaterThanOrEqual(range.lo);
      expect(Math.max(...notes)).toBeLessThanOrEqual(range.hi);
    }
  });

  it("offers nothing when the range is too narrow for a chord", () => {
    expect(chordPlacements({ lo: 60, hi: 66 }, true)).toEqual([]);
  });
});

describe("nextChord", () => {
  it("never repeats the previous chord", () => {
    for (let i = 0; i < 100; i++) expect(nextChord("treble", true, "c:0:maj", PIANO)?.id).not.toBe("c:0:maj");
  });

  it("stays inside the clef", () => {
    for (let i = 0; i < 100; i++) {
      const treble = nextChord("treble", true, undefined, PIANO)!;
      const bass = nextChord("bass", true, undefined, PIANO)!;
      expect(treble.cards.every((c) => c.midi >= 60 && c.midi <= 96)).toBe(true);
      expect(bass.cards.every((c) => c.midi >= 36 && c.midi <= 60)).toBe(true);
    }
  });

  it("deals the heavier chord far more often and still varies the octave", () => {
    const weight = (id: string) => (id === "c:7:min" ? 30 : 1);
    const dealt = Array.from({ length: 600 }, () => nextChord("both", true, undefined, PIANO, Math.random, weight)!);
    const heavy = dealt.filter((c) => c.id === "c:7:min");
    expect(heavy.length / dealt.length).toBeGreaterThan(0.4);
    expect(new Set(heavy.map((c) => c.cards[0].midi)).size).toBeGreaterThan(1);
  });

  it("is not biased toward chords that fit in more octaves", () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 2400; i++) {
      const c = nextChord("both", true, undefined, PIANO)!;
      counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    }
    const values = [...counts.values()];
    expect(Math.max(...values) / Math.min(...values)).toBeLessThan(2);
  });

  it("falls back to the whole instrument when the clef holds no chord, and returns null when none fits", () => {
    const high = { lo: 72, hi: 89 };
    expect(nextChord("bass", true, undefined, high)).not.toBeNull();
    expect(nextChord("both", true, undefined, { lo: 60, hi: 64 })).toBeNull();
  });

  it("can still deal the previous chord when it is the only one that fits", () => {
    const naturalOnly = { lo: 60, hi: 67 };
    expect(nextChord("treble", false, "c:0:maj", naturalOnly)?.id).toBe("c:0:maj");
  });
});
