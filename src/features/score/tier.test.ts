import { describe, expect, it } from "vitest";
import { comboTier } from "./tier";

describe("comboTier", () => {
  it.each([
    [0, "none"],
    [4, "none"],
    [5, "warm"],
    [9, "warm"],
    [10, "hot"],
    [19, "hot"],
    [20, "max"],
    [45, "max"],
  ])("a combo of %i is %s", (combo, tier) => {
    expect(comboTier(combo)).toBe(tier);
  });
});
