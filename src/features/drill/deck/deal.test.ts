import { describe, expect, it } from "vitest";
import { candidates, nextCard, playableRange } from "./deal";
import { isBlackKey } from "./notes";

const PIANO = { lo: 36, hi: 96 };

function sample<T>(n: number, fn: (i: number) => T) {
  return Array.from({ length: n }, (_, i) => fn(i));
}

describe("playableRange", () => {
  it("gives each clef its own span on a full-range instrument", () => {
    expect(playableRange("treble", PIANO)).toEqual({ lo: 60, hi: 96 });
    expect(playableRange("bass", PIANO)).toEqual({ lo: 36, hi: 60 });
    expect(playableRange("both", PIANO)).toEqual({ lo: 36, hi: 96 });
  });

  it("clamps to what the instrument can play", () => {
    expect(playableRange("treble", { lo: 69, hi: 89 })).toEqual({ lo: 69, hi: 89 });
    expect(playableRange("both", { lo: 69, hi: 89 })).toEqual({ lo: 69, hi: 89 });
  });
});

describe("candidates", () => {
  it("excludes black keys unless accidentals are on", () => {
    expect(candidates({ lo: 60, hi: 71 }, false)).toEqual([60, 62, 64, 65, 67, 69, 71]);
    expect(candidates({ lo: 60, hi: 71 }, true)).toHaveLength(12);
  });

  it("excludes the previous note", () => {
    expect(candidates({ lo: 60, hi: 64 }, true, 62)).toEqual([60, 61, 63, 64]);
  });
});

describe("nextCard", () => {
  it("never repeats the previous note", () => {
    const cards = sample(200, () => nextCard("treble", true, 72, PIANO));
    expect(cards.every((c) => c.midi !== 72)).toBe(true);
  });

  it("stays in the clef's range", () => {
    const treble = sample(200, () => nextCard("treble", true, undefined, PIANO));
    const bass = sample(200, () => nextCard("bass", true, undefined, PIANO));
    expect(treble.every((c) => c.midi >= 60 && c.midi <= 96)).toBe(true);
    expect(bass.every((c) => c.midi >= 36 && c.midi <= 60)).toBe(true);
  });

  it("avoids black keys when accidentals are off", () => {
    const cards = sample(300, () => nextCard("both", false, undefined, PIANO));
    expect(cards.some((c) => isBlackKey(c.midi))).toBe(false);
  });

  it("can reach both ends of the range", () => {
    const low = nextCard("bass", false, undefined, PIANO, () => 0);
    const high = nextCard("treble", false, undefined, PIANO, () => 0.999999);
    expect(low.midi).toBe(36);
    expect(high.midi).toBe(96);
  });

  it("respects a narrower instrument range", () => {
    const range = { lo: 69, hi: 89 };
    const cards = sample(200, () => nextCard("both", true, undefined, range));
    expect(cards.every((c) => c.midi >= 69 && c.midi <= 89)).toBe(true);
  });

  it("falls back to the instrument's range when it cannot play the chosen clef", () => {
    const range = { lo: 69, hi: 89 };
    const cards = sample(100, () => nextCard("bass", true, undefined, range));
    expect(cards.every((c) => c.midi >= 69 && c.midi <= 89)).toBe(true);
  });
});
