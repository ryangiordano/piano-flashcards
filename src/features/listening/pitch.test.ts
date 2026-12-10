import { describe, expect, it } from "vitest";
import { piano } from "../instruments/piano";
import { acceptPitch, clarityNeeded, createStabilizer, hzToMidi, isLoudEnough, rmsOf, STABLE_FRAMES } from "./pitch";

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
    expect([s.push(60).stable, s.push(60).stable, s.push(60).stable]).toEqual([1, 2, 3]);
  });

  it("restarts at 1 when the note changes", () => {
    const s = createStabilizer();
    s.push(60);
    s.push(60);
    expect(s.push(62)).toEqual({ note: 62, stable: 1 });
  });

  it("starts at nothing", () => {
    expect(createStabilizer().push(null)).toEqual({ note: null, stable: 0 });
  });

  it("bridges a short dropout without losing the count", () => {
    const s = createStabilizer();
    s.push(60);
    s.push(60);
    expect(s.push(null)).toEqual({ note: 60, stable: 2 });
    expect(s.push(null)).toEqual({ note: 60, stable: 2 });
    expect(s.push(60)).toEqual({ note: 60, stable: 3 });
  });

  it("lets go of the note after a long silence", () => {
    const s = createStabilizer();
    s.push(60);
    s.push(null);
    s.push(null);
    expect(s.push(null)).toEqual({ note: null, stable: 0 });
    expect(s.push(60)).toEqual({ note: 60, stable: 1 });
  });

  it("restores the full gap allowance after every good frame", () => {
    const s = createStabilizer();
    s.push(60);
    s.push(null);
    s.push(null);
    s.push(60);
    s.push(null);
    expect(s.push(null).note).toBe(60);
  });

  it("can be made strict", () => {
    const s = createStabilizer(0);
    s.push(60);
    expect(s.push(null)).toEqual({ note: null, stable: 0 });
  });

  it("uses the same hold length for hearing and answering", () => {
    expect(STABLE_FRAMES).toBeGreaterThan(1);
  });
});
