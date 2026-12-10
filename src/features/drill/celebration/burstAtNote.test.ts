import { describe, expect, it, vi } from "vitest";
import { burstAtNote } from "./burstAtNote";

function rootWithNote(rect: { left: number; top: number; width: number; height: number }) {
  const el = { getBoundingClientRect: () => rect };
  return { querySelector: vi.fn(() => el) } as unknown as ParentNode;
}

describe("burstAtNote", () => {
  it("bursts from the center of the note", () => {
    const burst = vi.fn();
    burstAtNote({ burst }, rootWithNote({ left: 100, top: 200, width: 40, height: 80 }));
    expect(burst).toHaveBeenCalledWith(120, 240);
  });

  it("does nothing when there is no note on screen", () => {
    const burst = vi.fn();
    burstAtNote({ burst }, { querySelector: () => null } as unknown as ParentNode);
    expect(burst).not.toHaveBeenCalled();
  });

  it("does nothing without a particle layer", () => {
    expect(() => burstAtNote(null, rootWithNote({ left: 0, top: 0, width: 1, height: 1 }))).not.toThrow();
  });
});
