import { describe, expect, it } from "vitest";
import { keyLabels } from "./keyLabels";

const marks = (target: number, played: number | null) => ({
  target,
  targetLabel: "T",
  played,
  playedLabel: played === null ? null : "P",
});

describe("keyLabels", () => {
  it("labels the target above its key", () => {
    const [label] = keyLabels(marks(60, null));
    expect(label).toMatchObject({ kind: "target", text: "T", tier: 0 });
    expect(label.leftPct).toBeGreaterThan(0);
    expect(label.leftPct).toBeLessThan(100);
  });

  it("puts labels further right for higher notes", () => {
    const low = keyLabels(marks(48, null))[0].leftPct;
    const high = keyLabels(marks(84, null))[0].leftPct;
    expect(high).toBeGreaterThan(low);
  });

  it("keeps both labels on the bottom row when the notes are far apart", () => {
    const labels = keyLabels(marks(60, 80));
    expect(labels.map((l) => l.tier)).toEqual([0, 0]);
  });

  it("raises the played label when it would collide with the target label", () => {
    const labels = keyLabels(marks(60, 62));
    expect(labels.find((l) => l.kind === "played")?.tier).toBe(1);
    expect(labels.find((l) => l.kind === "target")?.tier).toBe(0);
  });

  it("skips a note that is not on the keyboard", () => {
    expect(keyLabels(marks(60, 120)).map((l) => l.kind)).toEqual(["target"]);
  });
});
