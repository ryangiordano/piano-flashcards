import { describe, expect, it } from "vitest";
import { changedHoles, fingering, HOLES, OCARINA_RANGE } from "./fingerings";

const range = Array.from({ length: OCARINA_RANGE.hi - OCARINA_RANGE.lo + 1 }, (_, i) => OCARINA_RANGE.lo + i);
const open = (midi: number) => HOLES.filter((h) => fingering(midi)![h] === "open");

describe("fingering", () => {
  it("covers every note in the range, each differently", () => {
    const all = range.map((m) => JSON.stringify(fingering(m)));
    expect(all).not.toContain("null");
    expect(new Set(all).size).toBe(range.length);
  });

  it("has nothing just outside the range", () => {
    expect(fingering(OCARINA_RANGE.lo - 1)).toBeNull();
    expect(fingering(OCARINA_RANGE.hi + 1)).toBeNull();
  });

  it("covers all twelve holes at the bottom and none at the top", () => {
    expect(open(69)).toEqual([]);
    expect(open(89)).toHaveLength(HOLES.length);
  });

  it("covers the ten main holes for C5", () => {
    expect(open(72)).toEqual(["LS", "RS"]);
  });

  it("half covers the right pinky for C#5", () => {
    expect(fingering(73)!.R4).toBe("half");
  });
});

describe("changedHoles", () => {
  it("is empty for a repeated note", () => {
    expect(changedHoles(fingering(72)!, fingering(72)!)).toEqual([]);
  });

  it("names only the finger that moves between neighbouring naturals", () => {
    expect(changedHoles(fingering(72)!, fingering(74)!)).toEqual(["R4"]);
    expect(changedHoles(fingering(81)!, fingering(83)!)).toEqual(["L2"]);
  });
});
