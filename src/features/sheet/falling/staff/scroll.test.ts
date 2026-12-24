import { describe, expect, it } from "vitest";
import { staffPosition } from "./scroll";

const spots = [100, 160, 300, 120].map((x) => ({ x, y: 0, height: 0 }));

describe("staffPosition", () => {
  it("glides between steps in proportion to time", () => {
    expect(staffPosition(spots, { now: 1.5, current: { step: 1, time: 1 }, upcoming: [{ step: 2, time: 2 }] })).toBe(230);
  });

  it("waits on the first step during the count-in", () => {
    expect(staffPosition(spots, { now: 0, current: null, upcoming: [{ step: 0, time: 2 }] })).toBe(100);
  });

  it("holds instead of sweeping backwards at a repeat", () => {
    expect(staffPosition(spots, { now: 1.5, current: { step: 2, time: 1 }, upcoming: [{ step: 3, time: 2 }] })).toBe(300);
  });

  it("stays on the last step with nothing coming", () => {
    expect(staffPosition(spots, { now: 5, current: { step: 2, time: 1 }, upcoming: [] })).toBe(300);
  });

  it("has no position before layout", () => {
    expect(staffPosition([], { now: 0, current: { step: 0, time: 0 }, upcoming: [] })).toBeNull();
  });
});
