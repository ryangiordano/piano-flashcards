import { describe, expect, it } from "vitest";
import { nextDeal } from "./dealer";

const PIANO = { lo: 36, hi: 96 };

describe("nextDeal", () => {
  it("deals a single note in notes practice, keyed by its MIDI number", () => {
    const deal = nextDeal("notes", "treble", false, undefined, PIANO);
    expect(deal.cards).toHaveLength(1);
    expect(deal.id).toBe(String(deal.cards[0].midi));
    expect(deal.quality).toBeUndefined();
  });

  it("deals a chord in arpeggio practice, with a title and quality", () => {
    const deal = nextDeal("arpeggios", "treble", true, undefined, PIANO);
    expect(deal.cards).toHaveLength(3);
    expect(deal.id).toMatch(/^c:\d+:(maj|min)$/);
    expect(deal.title).toMatch(/ (major|minor)$/);
    expect(["maj", "min"]).toContain(deal.quality);
  });

  it("never repeats the previous deal in either practice", () => {
    let chord = nextDeal("arpeggios", "both", false, undefined, PIANO);
    let note = nextDeal("notes", "both", false, undefined, PIANO);
    for (let i = 0; i < 100; i++) {
      const nextChordDeal = nextDeal("arpeggios", "both", false, chord, PIANO);
      const nextNote = nextDeal("notes", "both", false, note, PIANO);
      expect(nextChordDeal.id).not.toBe(chord.id);
      expect(nextNote.id).not.toBe(note.id);
      chord = nextChordDeal;
      note = nextNote;
    }
  });

  it("does not exclude a note just because the previous deal was a chord", () => {
    const chord = nextDeal("arpeggios", "treble", false, undefined, PIANO);
    const seen = new Set(Array.from({ length: 300 }, () => nextDeal("notes", "treble", false, chord, PIANO).cards[0].midi));
    expect(seen.has(chord.cards[0].midi)).toBe(true);
  });

  it("passes weights by id to both kinds of deal", () => {
    const seenNote = new Set(Array.from({ length: 100 }, () => nextDeal("notes", "treble", false, undefined, PIANO, Math.random, (id) => (id === "72" ? 1e6 : 1e-6)).id));
    expect(seenNote.has("72")).toBe(true);
    const chordIds = Array.from({ length: 50 }, () => nextDeal("arpeggios", "treble", false, undefined, PIANO, Math.random, (id) => (id === "c:7:maj" ? 1e6 : 1e-6)).id);
    expect(chordIds.filter((id) => id === "c:7:maj").length).toBeGreaterThan(40);
  });

  it("falls back to a note when the instrument cannot fit any chord", () => {
    const deal = nextDeal("arpeggios", "both", true, undefined, { lo: 60, hi: 64 });
    expect(deal.cards).toHaveLength(1);
  });
});
