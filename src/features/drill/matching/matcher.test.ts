import { describe, expect, it } from "vitest";
import { createMatcher, STABLE_FRAMES } from "./matcher";

const steady = (midi: number) => ({ midi, stableFrames: STABLE_FRAMES });

describe("createMatcher", () => {
  it("ignores silence", () => {
    expect(createMatcher().frame(null, 60, false)).toBeNull();
  });

  it("waits for the note to hold steady", () => {
    const m = createMatcher();
    expect(m.frame({ midi: 60, stableFrames: STABLE_FRAMES - 1 }, 60, false)).toBeNull();
    expect(m.frame(steady(60), 60, false)).toEqual({ type: "correct" });
  });

  it("reports a wrong held note", () => {
    expect(createMatcher().frame(steady(62), 60, false)).toEqual({ type: "miss", midi: 62 });
  });

  it("reports the same wrong note only once while it is held", () => {
    const m = createMatcher();
    expect(m.frame(steady(62), 60, false)).not.toBeNull();
    expect(m.frame(steady(62), 60, false)).toBeNull();
  });

  it("reports a different wrong note after the first", () => {
    const m = createMatcher();
    m.frame(steady(62), 60, false);
    expect(m.frame(steady(64), 60, false)).toEqual({ type: "miss", midi: 64 });
  });

  it("reports the same wrong note again after silence", () => {
    const m = createMatcher();
    m.frame(steady(62), 60, false);
    m.frame(null, 60, false);
    expect(m.frame(steady(62), 60, false)).toEqual({ type: "miss", midi: 62 });
  });

  it("does not count a held correct note again against the next card", () => {
    const m = createMatcher();
    expect(m.frame(steady(60), 60, false)).toEqual({ type: "correct" });
    expect(m.frame(steady(60), 62, false)).toBeNull();
  });

  it("counts the held note again once it has gone quiet", () => {
    const m = createMatcher();
    m.frame(steady(60), 60, false);
    m.frame(null, 62, false);
    expect(m.frame(steady(60), 60, false)).toEqual({ type: "correct" });
  });

  it("stops ignoring the held note as soon as a different note is played", () => {
    const m = createMatcher();
    m.frame(steady(60), 60, false);
    expect(m.frame(steady(62), 64, false)).toEqual({ type: "miss", midi: 62 });
    expect(m.frame(steady(60), 60, false)).toEqual({ type: "correct" });
  });

  it("says nothing while busy", () => {
    expect(createMatcher().frame(steady(60), 60, true)).toBeNull();
  });

  it("still resets on silence while busy", () => {
    const m = createMatcher();
    m.frame(steady(60), 60, false);
    m.frame(null, 60, true);
    expect(m.frame(steady(60), 60, false)).toEqual({ type: "correct" });
  });
});
