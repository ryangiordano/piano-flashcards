import { describe, expect, it } from "vitest";
import { decaySeconds, flourishNotes, noteHz } from "./synth";

describe("synth", () => {
  it("tunes A4 to 440 Hz and doubles per octave", () => {
    expect(noteHz(69)).toBeCloseTo(440);
    expect(noteHz(81)).toBeCloseTo(880);
  });

  it("lets low notes ring longer than high ones, with a floor", () => {
    expect(decaySeconds(36)).toBeGreaterThan(decaySeconds(84));
    expect(decaySeconds(108)).toBe(0.6);
  });

  describe("flourishNotes", () => {
    it("starts on the played note and rises through its major chord", () => {
      const notes = flourishNotes(60);
      expect(notes.map((n) => n.midi)).toEqual([60, 64, 67, 72, 76]);
      expect(notes[0].at).toBe(0);
      expect(notes.map((n) => n.at)).toEqual([...notes.map((n) => n.at)].sort((a, b) => a - b));
    });

    it("plays a minor third for minor chords", () => {
      expect(flourishNotes(60, "min").map((n) => n.midi)).toEqual([60, 63, 67, 72, 75]);
    });

    it("drops notes above the top of the keyboard", () => {
      expect(flourishNotes(100, "maj", 108).map((n) => n.midi)).toEqual([100, 104, 107]);
    });
  });
});
