import { describe, expect, it } from "vitest";
import { decaySeconds, noteHz } from "./synth";

describe("synth", () => {
  it("tunes A4 to 440 Hz and doubles per octave", () => {
    expect(noteHz(69)).toBeCloseTo(440);
    expect(noteHz(81)).toBeCloseTo(880);
  });

  it("lets low notes ring longer than high ones, with a floor", () => {
    expect(decaySeconds(36)).toBeGreaterThan(decaySeconds(84));
    expect(decaySeconds(108)).toBe(0.6);
  });
});
