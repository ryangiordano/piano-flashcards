import { describe, expect, it } from "vitest";
import { BLACK_W, KEY_W, keyCenter, layoutKeys } from "./layout";

describe("layoutKeys", () => {
  const layout = layoutKeys();

  it("lays out a full 88-key piano", () => {
    expect(layout.whites).toHaveLength(52);
    expect(layout.blacks).toHaveLength(36);
  });

  it("starts at A0 and ends at C8", () => {
    expect(layout.whites[0].midi).toBe(21);
    expect(layout.whites.at(-1)?.midi).toBe(108);
  });

  it("spaces white keys evenly across the full width", () => {
    expect(layout.width).toBe(52 * KEY_W);
    layout.whites.forEach((k, i) => expect(k.x).toBe(i * KEY_W));
  });

  it("centers each black key on the boundary between its neighboring white keys", () => {
    const aSharp0 = layout.blacks.find((k) => k.midi === 22)!;
    expect(aSharp0.x).toBe(KEY_W - BLACK_W / 2);
  });

  it("has no key position shared between white and black keys", () => {
    const all = new Set([...layout.whites, ...layout.blacks].map((k) => k.midi));
    expect(all.size).toBe(88);
  });
});

describe("keyCenter", () => {
  const layout = layoutKeys();

  it("centers a white key within its width", () => {
    expect(keyCenter(layout, 21)).toBe(KEY_W / 2);
  });

  it("centers a black key on its own width", () => {
    const x = layout.blacks.find((k) => k.midi === 22)!.x;
    expect(keyCenter(layout, 22)).toBe(x + BLACK_W / 2);
  });

  it("returns null for notes off the keyboard", () => {
    expect(keyCenter(layout, 20)).toBeNull();
    expect(keyCenter(layout, 109)).toBeNull();
  });
});
