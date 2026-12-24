import { describe, expect, it } from "vitest";
import { buildTimeline } from "../timeline";
import type { RawStep } from "../timeline/types";
import { wholeScore } from "../playback";
import { FALL_SECONDS, fallingNotes, isHeld, keyAt, layoutStage, noteRect, parkedFrame } from "./scene";

/** At 60 bpm a quarter is one second. Two 4/4 bars: a whole note under four quarters, then one note. */
const step = (quarter: number, notes: RawStep["notes"]): RawStep => ({
  quarter,
  inMeasure: quarter % 4,
  measureQuarters: 4,
  measure: Math.floor(quarter / 4),
  measureNumber: Math.floor(quarter / 4) + 1,
  bpm: 60,
  notes,
  spot: { x: 0, y: 0, height: 0 },
});
const q = (midi: number, quarters = 1, staff = 0) => ({ midi, quarters, staff });
const timeline = buildTimeline([step(0, [q(60), q(48, 4, 1)]), step(1, [q(62)]), step(2, [q(64)]), step(3, [q(65)]), step(4, [q(67, 4)])], 2);
const span = wholeScore(timeline, true);
const midis = (ns: { midi: number }[]) => ns.map((n) => n.midi).sort();

describe("fallingNotes", () => {
  it("keeps a long note held from an earlier step and drops finished ones", () => {
    const notes = fallingNotes(timeline, span, 1, { now: 12.5, current: { step: 2, time: 12 }, upcoming: [{ step: 3, time: 13 }] });
    expect(midis(notes)).toEqual([48, 64, 65]);
    expect(notes.find((n) => n.midi === 48)).toEqual({ midi: 48, staff: 1, start: -2.5, length: 4 });
    expect(midis(notes.filter(isHeld))).toEqual([48, 64]);
  });

  it("stretches lengths and past starts at a slower speed", () => {
    const [n] = fallingNotes(timeline, span, 0.5, { now: 4, current: { step: 2, time: 4 }, upcoming: [] }).filter((x) => x.midi === 48);
    expect(n.start).toBe(-4);
    expect(n.length).toBe(8);
  });

  it("shows only what is coming during a count-in", () => {
    const notes = fallingNotes(timeline, span, 1, { now: 0, current: null, upcoming: [{ step: 0, time: 2 }] });
    expect(midis(notes)).toEqual([48, 60]);
    expect(notes.every((n) => n.start === 2 && !isHeld(n))).toBe(true);
  });

  it("ignores notes from before the loop, which never played", () => {
    const loop = { fromBar: 1, toBar: 1, loop: true };
    expect(midis(fallingNotes(timeline, loop, 1, { now: 0, current: { step: 4, time: 0 }, upcoming: [] }))).toEqual([67]);
  });
});

describe("parkedFrame", () => {
  it("puts the step at the keys with the following ones above it", () => {
    const frame = parkedFrame(timeline, span, 1, 1);
    expect(frame.current).toEqual({ step: 1, time: 0 });
    expect(frame.upcoming.map((d) => d.time)).toEqual([1, 2]);
    expect(frame.upcoming.every((d) => d.time < FALL_SECONDS)).toBe(true);
  });

  it("wraps around a loop", () => {
    expect(parkedFrame(timeline, span, 1, 4).upcoming).toEqual([]);
    expect(parkedFrame(timeline, span, 2, 4).upcoming[0]).toEqual({ step: 0, time: 2 });
  });

  it("is empty for a score with no steps", () => {
    const empty = buildTimeline([], 2);
    expect(parkedFrame(empty, wholeScore(empty, true), 1, 0)).toEqual({ now: 0, current: null, upcoming: [] });
  });
});

describe("stage", () => {
  const stage = layoutStage(1040, 700);
  const note = (start: number, length: number, midi = 60) => ({ midi, staff: 0, start, length });

  it("has all 88 keys across the full width", () => {
    expect(stage.keys).toHaveLength(88);
    expect(stage.whiteWidth).toBe(20);
  });

  it("draws black-key notes thinner than white-key notes", () => {
    expect(noteRect(stage, note(1, 1, 61))!.width).toBeLessThan(noteRect(stage, note(1, 1, 60))!.width);
  });

  it("lands a note's leading edge on the keys when it starts, and cuts it off there", () => {
    const r = noteRect(stage, note(-0.5, 1))!;
    expect(r.y + r.height).toBeCloseTo(stage.lineY);
    const early = noteRect(stage, note(1, 0.5))!;
    expect(early.y + early.height).toBeCloseTo(stage.lineY * (1 - 1 / FALL_SECONDS));
  });

  it("draws nothing for notes above the screen, finished, or off the keyboard", () => {
    expect(noteRect(stage, note(FALL_SECONDS + 1, 1))).toBeNull();
    expect(noteRect(stage, note(-2, 1))).toBeNull();
    expect(noteRect(stage, note(0, 1, 20))).toBeNull();
  });

  it("finds the black key over the white keys, and nothing above the keyboard", () => {
    const black = stage.byMidi.get(61)!;
    expect(keyAt(stage, black.x + 1, black.y + 1)).toBe(61);
    expect(keyAt(stage, black.x + 1, stage.height - 1)).toBe(60);
    expect(keyAt(stage, black.x + 1, stage.lineY - 1)).toBeNull();
  });
});
