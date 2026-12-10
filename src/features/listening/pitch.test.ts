import { describe, expect, it } from "vitest";
import { piano } from "../instruments/piano";
import { acceptPitch, clarityNeeded, createStabilizer, hzToMidi, isLoudEnough, rmsOf } from "./pitch";

const cfg = piano.detector;

describe("hzToMidi", () => {
  it.each([
    [440, 69],
    [261.63, 60],
    [65.41, 36],
    [2093, 96],
    [27.5, 21],
  ])("maps %f Hz to MIDI %i", (hz, midi) => {
    expect(hzToMidi(hz)).toBe(midi);
  });

  it("rounds to the nearest semitone", () => {
    expect(hzToMidi(440 * 2 ** (40 / 1200))).toBe(69);
    expect(hzToMidi(440 * 2 ** (60 / 1200))).toBe(70);
  });
});

describe("clarity and loudness gates", () => {
  it("requires cleaner pitch below the high-frequency cutoff", () => {
    expect(clarityNeeded(400, cfg)).toBe(cfg.clarityLow);
    expect(clarityNeeded(900, cfg)).toBe(cfg.clarityHigh);
  });

  it("treats quiet windows as silence", () => {
    expect(isLoudEnough(0.003, cfg)).toBe(false);
    expect(isLoudEnough(0.005, cfg)).toBe(true);
  });
});

describe("acceptPitch", () => {
  it("accepts a clear in-range pitch", () => {
    expect(acceptPitch(440, 0.95, cfg)).toBe(69);
  });

  it("rejects a fuzzy low note but accepts the same clarity on a high note", () => {
    expect(acceptPitch(400, 0.85, cfg)).toBeNull();
    expect(acceptPitch(1000, 0.85, cfg)).toBe(hzToMidi(1000));
  });

  it("rejects frequencies outside the instrument's range", () => {
    expect(acceptPitch(40, 0.99, cfg)).toBeNull();
    expect(acceptPitch(2400, 0.99, cfg)).toBeNull();
  });

  it("rejects clarity exactly at the threshold", () => {
    expect(acceptPitch(440, cfg.clarityLow, cfg)).toBeNull();
  });
});

describe("rmsOf", () => {
  it("measures signal level", () => {
    expect(rmsOf(new Float32Array([0, 0, 0, 0]))).toBe(0);
    expect(rmsOf(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5);
  });
});

describe("createStabilizer", () => {
  it("counts consecutive agreeing frames", () => {
    const s = createStabilizer();
    expect([s.push(60), s.push(60), s.push(60)]).toEqual([1, 2, 3]);
  });

  it("restarts at 1 when the note changes", () => {
    const s = createStabilizer();
    s.push(60);
    s.push(60);
    expect(s.push(62)).toBe(1);
  });

  it("resets to 0 on silence", () => {
    const s = createStabilizer();
    s.push(60);
    expect(s.push(null)).toBe(0);
    expect(s.push(60)).toBe(1);
  });
});
