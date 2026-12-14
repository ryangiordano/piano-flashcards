import { describe, expect, it } from "vitest";
import { barRange, buildTimeline, soundingAt, soundingNotes, stepNear } from "./timeline";
import type { RawStep } from "./types";

const spot = { x: 0, y: 0, height: 0 };

/** A 4/4 bar of quarter notes in measure `m`, starting at quarter `q`. */
function bar(m: number, q: number, bpm = 60, midi = 60): RawStep[] {
  return [0, 1, 2, 3].map((i) => ({
    quarter: q + i,
    inMeasure: i,
    measureQuarters: 4,
    measure: m,
    measureNumber: m + 1,
    bpm,
    notes: [{ midi: midi + i, quarters: 1, staff: 0 }],
    spot,
  }));
}

describe("buildTimeline", () => {
  it("times steps at the tempo and groups them into bars", () => {
    const t = buildTimeline([...bar(0, 0), ...bar(1, 4)], 1);
    expect(t.steps.map((s) => s.at)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(t.bars).toHaveLength(2);
    expect(t.bars[1]).toMatchObject({ measure: 1, number: 2, start: 4, end: 8, firstStep: 4, lastStep: 7 });
    expect(t.duration).toBe(8);
  });

  it("honours tempo changes between steps", () => {
    const t = buildTimeline([...bar(0, 0, 60), ...bar(1, 4, 120)], 1);
    expect(t.steps[4].at).toBe(4);
    expect(t.steps[5].at).toBe(4.5);
    expect(t.duration).toBe(6);
    expect(t.steps[5].notes[0].duration).toBe(0.5);
  });

  it("starts a new bar when a written measure repeats", () => {
    const t = buildTimeline([...bar(0, 0), ...bar(0, 4)], 1);
    expect(t.bars.map((b) => b.measure)).toEqual([0, 0]);
    expect(t.bars[1].start).toBe(4);
  });

  it("lets a pickup bar end where the next begins", () => {
    const pickup: RawStep = { quarter: 0, inMeasure: 3, measureQuarters: 4, measure: 0, measureNumber: 0, bpm: 60, notes: [], spot };
    const t = buildTimeline([pickup, ...bar(1, 1)], 1);
    expect(t.bars[0].end).toBe(t.bars[1].start);
    expect(t.bars[1].start).toBe(1);
  });
});

describe("soundingAt", () => {
  it("includes notes still held from earlier steps", () => {
    const raw = bar(0, 0);
    raw[0].notes.push({ midi: 48, quarters: 4, staff: 1 });
    const t = buildTimeline(raw, 2);
    expect(soundingAt(t, 2).map((n) => n.midi).sort()).toEqual([48, 62]);
    expect(soundingAt(t, 0).map((n) => n.midi).sort()).toEqual([48, 60]);
  });

  it("drops a note once it has ended", () => {
    const t = buildTimeline(bar(0, 0), 1);
    expect(soundingAt(t, 1).map((n) => n.midi)).toEqual([61]);
  });
});

describe("barRange", () => {
  const t = buildTimeline([...bar(0, 0), ...bar(1, 4), ...bar(2, 8), ...bar(1, 12)], 1);

  it("finds the first pass of the measures, in either order", () => {
    expect(barRange(t, 1, 2)).toEqual({ from: 1, to: 2 });
    expect(barRange(t, 2, 1)).toEqual({ from: 1, to: 2 });
  });

  it("stops at a repeat that jumps back", () => {
    expect(barRange(t, 1, 1)).toEqual({ from: 1, to: 1 });
  });

  it("returns null for a measure that never plays", () => {
    expect(barRange(t, 9, 9)).toBeNull();
  });
});

describe("stepNear", () => {
  // Two lines of three notes.
  const spots = [10, 50, 90, 10, 50, 90].map((x, i) => ({ x, y: i < 3 ? 100 : 300, height: 80 }));

  it("picks the closest note across on the tapped line", () => {
    expect(stepNear(spots, 55, 140)).toBe(1);
    expect(stepNear(spots, 85, 320)).toBe(5);
  });

  it("allows some slack above and below the staff", () => {
    expect(stepNear(spots, 12, 90)).toBe(0);
  });

  it("falls back to the nearest note anywhere between lines", () => {
    expect(stepNear(spots, 12, 260)).toBe(3);
  });

  it("returns null with nothing drawn", () => {
    expect(stepNear([], 0, 0)).toBeNull();
  });
});

describe("soundingNotes", () => {
  it("includes only the earlier notes still held, not their whole step", () => {
    const raw = bar(0, 0);
    raw[0].notes.push({ midi: 48, quarters: 4, staff: 1 });
    const t = buildTimeline(raw, 2);
    expect(soundingNotes(t, 2)).toEqual([[0, 1], [2, 0]]);
    expect(soundingNotes(t, 0)).toEqual([[0, 0], [0, 1]]);
  });
});
