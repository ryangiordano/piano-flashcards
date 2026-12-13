import { describe, expect, it } from "vitest";
import { buildTimeline, type RawStep } from "../timeline";
import { guideFills, guideLead } from "./guide";

const spot = { x: 0, y: 0, height: 0 };
const step = (q: number, midis: number[], staff = 0): RawStep => ({
  quarter: q,
  inMeasure: q % 4,
  measureQuarters: 4,
  measure: Math.floor(q / 4),
  measureNumber: 1,
  bpm: 60,
  notes: midis.map((midi) => ({ midi, quarters: 1, staff })),
  spot,
});
const t = buildTimeline([step(0, [60]), step(1, [62, 65]), step(2, [60])], 1);

describe("guideFills", () => {
  it("fills keys by how close their note is", () => {
    const f = guideFills(t, [{ step: 1, time: 10.25 }], 10, 1);
    expect(f.get(62)?.frac).toBeCloseTo(0.75);
    expect(f.get(65)?.frac).toBeCloseTo(0.75);
  });

  it("ignores notes outside the window or already past", () => {
    expect(guideFills(t, [{ step: 1, time: 11.5 }, { step: 0, time: 9.9 }], 10, 1).size).toBe(0);
  });

  it("keeps the nearest note when a key repeats", () => {
    const f = guideFills(t, [{ step: 2, time: 10.9 }, { step: 0, time: 10.2 }], 10, 1);
    expect(f.get(60)?.frac).toBeCloseTo(0.8);
  });
});

describe("guideLead", () => {
  it("is one beat at the playing speed, with a floor", () => {
    expect(guideLead(t, 1)).toBe(1);
    expect(guideLead(t, 0.5)).toBe(2);
    expect(guideLead(t, 4)).toBe(0.35);
  });
});
