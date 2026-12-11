import { describe, expect, it } from "vitest";
import { noteStats, recordOutcome, trickiest, UNSEEN_WEIGHT, weightFor, WINDOW } from "./history";

describe("recordOutcome", () => {
  it("does not mutate the previous history", () => {
    const before = {};
    recordOutcome(before, "60", true);
    expect(before).toEqual({});
  });

  it("keeps only the most recent WINDOW outcomes", () => {
    let h = recordOutcome({}, "60", false);
    for (let i = 0; i < WINDOW; i++) h = recordOutcome(h, "60", true);
    expect(h["60"]).toHaveLength(WINDOW);
    expect(noteStats(h, "60").misses).toBe(0);
  });
});

describe("noteStats", () => {
  it("reports an unseen note as having no miss rate", () => {
    expect(noteStats({}, "60")).toEqual({ attempts: 0, misses: 0, missRate: null });
  });

  it("computes the miss rate over recent attempts", () => {
    expect(noteStats({ 60: [true, false, false, true] }, "60")).toEqual({ attempts: 4, misses: 2, missRate: 0.5 });
  });
});

describe("weightFor", () => {
  it("deals unseen notes a bit more often than mastered ones", () => {
    expect(weightFor({}, "60")).toBe(UNSEEN_WEIGHT);
    expect(weightFor({ 60: [true, true] }, "60")).toBe(1);
    expect(UNSEEN_WEIGHT).toBeGreaterThan(1);
  });

  it("deals a note that is always missed the most", () => {
    const h = { 60: [false, false], 62: [true, false], 64: [true, true] };
    expect(weightFor(h, "60")).toBeGreaterThan(weightFor(h, "62"));
    expect(weightFor(h, "62")).toBeGreaterThan(weightFor(h, "64"));
  });

  it("forgets old misses as the note is played cleanly", () => {
    let h = recordOutcome({}, "60", false);
    const missed = weightFor(h, "60");
    for (let i = 0; i < WINDOW; i++) h = recordOutcome(h, "60", true);
    expect(weightFor(h, "60")).toBeLessThan(missed);
    expect(weightFor(h, "60")).toBe(1);
  });
});

describe("trickiest", () => {
  it("lists only notes with a recent miss, worst first", () => {
    const h = { 60: [true, true], 62: [false, true], 64: [false, false] };
    expect(trickiest(h).map((n) => n.id)).toEqual(["64", "62"]);
  });

  it("breaks ties by evidence, then pitch", () => {
    const h = { 65: [false, true], 60: [false, true, false, true], 62: [false, true] };
    expect(trickiest(h).map((n) => n.id)).toEqual(["60", "62", "65"]);
  });

  it("respects the limit and handles empty history", () => {
    expect(trickiest({})).toEqual([]);
    expect(trickiest({ 60: [false], 61: [false], 62: [false] }, 2)).toHaveLength(2);
  });
});

describe("chord ids", () => {
  it("tracks a chord like any other card", () => {
    let h = recordOutcome({}, "c:0:maj", false);
    h = recordOutcome(h, "c:0:maj", true);
    expect(noteStats(h, "c:0:maj")).toEqual({ attempts: 2, misses: 1, missRate: 0.5 });
    expect(trickiest(h).map((n) => n.id)).toEqual(["c:0:maj"]);
  });
});
