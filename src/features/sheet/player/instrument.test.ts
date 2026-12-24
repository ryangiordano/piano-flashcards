import { describe, expect, it } from "vitest";
import { INSTRUMENT_KEY, loadInstrument, saveInstrument } from "./instrument";

const memory = (initial?: string) => {
  const data = new Map(initial === undefined ? [] : [[INSTRUMENT_KEY, initial]]);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

describe("play-along instrument", () => {
  it("starts on piano", () => {
    expect(loadInstrument(memory())).toBe("piano");
    expect(loadInstrument(null)).toBe("piano");
  });

  it("falls back to piano for junk or an unknown instrument", () => {
    expect(loadInstrument(memory("{nope"))).toBe("piano");
    expect(loadInstrument(memory('"kazoo"'))).toBe("piano");
  });

  it("remembers the choice", () => {
    const store = memory();
    saveInstrument("ocarina", store);
    expect(loadInstrument(store)).toBe("ocarina");
  });
});
