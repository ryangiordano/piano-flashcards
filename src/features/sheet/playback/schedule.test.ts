import { describe, expect, it } from "vitest";
import { buildTimeline } from "../timeline";
import type { RawStep } from "../timeline";
import { advance, countIn, currentStep, startCursor, wholeScore } from "./schedule";

const spot = { x: 0, y: 0, height: 0 };
/** Two 4/4 bars of quarter notes at 60 bpm: one step per second. */
const raw: RawStep[] = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => ({
  quarter: q,
  inMeasure: q % 4,
  measureQuarters: 4,
  measure: Math.floor(q / 4),
  measureNumber: Math.floor(q / 4) + 1,
  bpm: 60,
  notes: [{ midi: 60 + q, quarters: 1, staff: 0 }],
  spot,
}));
const t = buildTimeline(raw, 1);

describe("advance", () => {
  it("schedules steps due before the horizon", () => {
    const span = wholeScore(t, false);
    const r = advance(t, span, 1, startCursor(t, span, 0, 10), 12.5);
    expect(r.due).toEqual([
      { step: 0, time: 10 },
      { step: 1, time: 11 },
      { step: 2, time: 12 },
    ]);
    expect(r.cursor).toEqual({ step: 3, time: 13 });
    expect(r.endsAt).toBeNull();
  });

  it("scales times by the playback rate", () => {
    const span = wholeScore(t, false);
    const r = advance(t, span, 0.5, startCursor(t, span, 0, 0), 4.5);
    expect(r.due.map((d) => d.time)).toEqual([0, 2, 4]);
  });

  it("wraps a loop back to its first bar, keeping the bar's length", () => {
    const span = { fromBar: 1, toBar: 1, loop: true };
    const r = advance(t, span, 1, startCursor(t, span, 0, 0), 5.5);
    expect(r.due.map((d) => d.step)).toEqual([4, 5, 6, 7, 4, 5]);
    expect(r.due.map((d) => d.time)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("reports the end when not looping", () => {
    const span = wholeScore(t, false);
    const r = advance(t, span, 1, startCursor(t, span, 6, 0), 100);
    expect(r.due.map((d) => d.step)).toEqual([6, 7]);
    expect(r.endsAt).toBe(2);
  });

  it("carries on across calls without gaps", () => {
    const span = wholeScore(t, true);
    let cursor = startCursor(t, span, 0, 0);
    const steps: number[] = [];
    for (let h = 1; h <= 10; h++) {
      const r = advance(t, span, 1, cursor, h);
      cursor = r.cursor;
      steps.push(...r.due.map((d) => d.step));
    }
    expect(steps).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
  });
});

describe("startCursor", () => {
  it("moves a step outside the span to the span's start", () => {
    expect(startCursor(t, { fromBar: 1, toBar: 1, loop: true }, 2, 5)).toEqual({ step: 4, time: 5 });
    expect(startCursor(t, { fromBar: 0, toBar: 1, loop: true }, 2, 5)).toEqual({ step: 2, time: 5 });
  });
});

describe("countIn", () => {
  it("clicks four quarter beats at the scaled tempo before starting", () => {
    expect(countIn(t, 0.5, 10)).toEqual({ clicks: [10, 12, 14, 16], start: 18 });
  });
});

describe("currentStep", () => {
  it("picks the latest step already due", () => {
    const played = [
      { step: 3, time: 1 },
      { step: 4, time: 2 },
    ];
    expect(currentStep(played, 0.5)).toBeNull();
    expect(currentStep(played, 1.5)).toBe(3);
    expect(currentStep(played, 9)).toBe(4);
  });
});
