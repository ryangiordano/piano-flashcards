import { describe, expect, it } from "vitest";
import { comboTier } from "./tier";

describe("comboTier", () => {
  it.each([
    [0, "none"],
    [2, "none"],
    [3, "warm"],
    [5, "warm"],
    [6, "hot"],
    [9, "hot"],
    [10, "max"],
    [45, "max"],
  ])("a combo of %i is %s", (combo, tier) => {
    expect(comboTier(combo)).toBe(tier);
  });
});
