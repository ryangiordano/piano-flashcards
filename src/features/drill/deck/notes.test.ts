import { describe, expect, it } from "vitest";
import { cardName, isBlackKey, makeCard, midiLabel } from "./notes";

describe("midiLabel", () => {
  it.each([
    [60, "C4"],
    [61, "C#4"],
    [69, "A4"],
    [36, "C2"],
    [96, "C7"],
  ])("labels MIDI %i as %s", (midi, label) => {
    expect(midiLabel(midi)).toBe(label);
  });
});

describe("isBlackKey", () => {
  it("identifies the five black pitch classes", () => {
    const blacks = [61, 63, 66, 68, 70].every(isBlackKey);
    const whites = [60, 62, 64, 65, 67, 69, 71].every((m) => !isBlackKey(m));
    expect(blacks && whites).toBe(true);
  });
});

describe("makeCard", () => {
  it("spells white keys without an accidental", () => {
    expect(makeCard(60, "treble")).toEqual({ midi: 60, key: "c/4", accidental: null, clef: "treble" });
  });

  it("spells a black key as a flat when the roll is low", () => {
    expect(makeCard(63, "treble", () => 0.1)).toMatchObject({ key: "eb/4", accidental: "b" });
  });

  it("spells a black key as a sharp when the roll is high", () => {
    expect(makeCard(63, "treble", () => 0.9)).toMatchObject({ key: "d#/4", accidental: "#" });
  });

  it("uses the single active clef when only one is on", () => {
    expect(makeCard(80, "bass").clef).toBe("bass");
    expect(makeCard(40, "treble").clef).toBe("treble");
  });

  it("splits at middle C when both clefs are on", () => {
    expect(makeCard(60, "both").clef).toBe("treble");
    expect(makeCard(59, "both").clef).toBe("bass");
  });
});

describe("cardName", () => {
  it("writes natural, sharp and flat names with the octave", () => {
    expect(cardName(makeCard(60, "treble"))).toBe("C4");
    expect(cardName(makeCard(61, "treble", () => 0.9))).toBe("C♯4");
    expect(cardName(makeCard(61, "treble", () => 0.1))).toBe("D♭4");
  });
});
