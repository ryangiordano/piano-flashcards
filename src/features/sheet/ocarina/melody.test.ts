import { describe, expect, it } from "vitest";
import { buildTimeline, type RawStep } from "../timeline";
import { melodyAt, nextMelody, octaveShift } from "./melody";

type N = [midi: number, quarters: number, staff?: number];
const timeline = (...steps: N[][]) =>
  buildTimeline(
    steps.map((notes, i): RawStep => ({
      quarter: i,
      inMeasure: i,
      measureQuarters: steps.length,
      measure: 0,
      measureNumber: 1,
      bpm: 60,
      notes: notes.map(([midi, quarters, staff = 0]) => ({ midi, quarters, staff })),
      spot: { x: 0, y: 0, height: 0 },
    })),
    2,
  );
const once = { fromBar: 0, toBar: 0, loop: false };
const loop = { ...once, loop: true };

describe("melodyAt", () => {
  it("takes the top note of the top staff and ignores the other hand", () => {
    expect(melodyAt(timeline([[72, 1], [76, 1], [90, 1, 1]]), 0)).toBe(76);
  });

  it("keeps a held note while only the other hand moves", () => {
    expect(melodyAt(timeline([[72, 2]], [[48, 1, 1]]), 1)).toBe(72);
  });

  it("is null in a rest and past the end", () => {
    expect(melodyAt(timeline([[48, 1, 1]]), 0)).toBeNull();
    expect(melodyAt(timeline([[72, 1]]), 5)).toBeNull();
  });
});

describe("nextMelody", () => {
  it("skips steps where only the other hand plays", () => {
    expect(nextMelody(timeline([[72, 2]], [[48, 1, 1]], [[74, 1]]), once, 0)).toBe(74);
  });

  it("skips a lower voice starting under a held note", () => {
    expect(nextMelody(timeline([[76, 2]], [[60, 1]], [[74, 1]]), once, 0)).toBe(74);
  });

  it("stops at the end, or wraps when looping", () => {
    const t = timeline([[72, 1]], [[74, 1]]);
    expect(nextMelody(t, once, 1)).toBeNull();
    expect(nextMelody(t, loop, 1)).toBe(72);
  });

  it("is null when there is no melody at all", () => {
    expect(nextMelody(timeline([[48, 1, 1]]), loop, 0)).toBeNull();
  });
});

describe("octaveShift", () => {
  it("leaves a melody that already fits", () => {
    expect(octaveShift(timeline([[72, 1]], [[84, 1]]))).toBe(0);
  });

  it("raises a low melody by the smallest number of octaves", () => {
    expect(octaveShift(timeline([[60, 1]], [[67, 1]]))).toBe(12);
  });

  it("lowers a high one", () => {
    expect(octaveShift(timeline([[96, 1]]))).toBe(-12);
  });

  it("fits as many as it can when the melody is wider than the ocarina", () => {
    expect(octaveShift(timeline([[57, 1]], [[60, 1]], [[62, 1]], [[88, 1]]))).toBe(12);
  });

  it("does not move for an empty melody", () => {
    expect(octaveShift(timeline([[48, 1, 1]]))).toBe(0);
  });
});
