import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, STORAGE_KEY } from "./storage";

function fakeStore(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: vi.fn(() => value),
    setItem: vi.fn((_key: string, v: string) => {
      value = v;
    }),
  };
}

describe("loadSettings", () => {
  it("uses the defaults when nothing is saved, with hints on", () => {
    expect(loadSettings(fakeStore())).toEqual({ mode: "treble", accidentals: false, hints: true });
    expect(DEFAULT_SETTINGS.hints).toBe(true);
  });

  it("restores everything that was saved", () => {
    const saved = JSON.stringify({ mode: "both", accidentals: true, hints: false });
    expect(loadSettings(fakeStore(saved))).toEqual({ mode: "both", accidentals: true, hints: false });
  });

  it("fills in missing fields with defaults", () => {
    expect(loadSettings(fakeStore(JSON.stringify({ hints: false })))).toEqual({ mode: "treble", accidentals: false, hints: false });
  });

  it("replaces an invalid field without discarding the valid ones", () => {
    const saved = JSON.stringify({ mode: "alto", accidentals: "yes", hints: false });
    expect(loadSettings(fakeStore(saved))).toEqual({ mode: "treble", accidentals: false, hints: false });
  });

  it.each(["not json", "null", "42", '"treble"', "[]"])("falls back to defaults for saved value %s", (raw) => {
    expect(loadSettings(fakeStore(raw))).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back to defaults when storage throws or is missing", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it("never carries a combo or other unknown fields", () => {
    const saved = JSON.stringify({ mode: "bass", combo: 12 });
    expect(loadSettings(fakeStore(saved))).not.toHaveProperty("combo");
  });
});

describe("saveSettings", () => {
  it("writes the settings under the app's key", () => {
    const store = fakeStore();
    saveSettings({ mode: "bass", accidentals: true, hints: false }, store);
    expect(store.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify({ mode: "bass", accidentals: true, hints: false }));
  });

  it("round-trips through load", () => {
    const store = fakeStore();
    const settings = { mode: "both", accidentals: true, hints: false } as const;
    saveSettings(settings, store);
    expect(loadSettings(store)).toEqual(settings);
  });

  it("does not throw when storage is full or blocked", () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(() => saveSettings(DEFAULT_SETTINGS, broken)).not.toThrow();
    expect(() => saveSettings(DEFAULT_SETTINGS, null)).not.toThrow();
  });
});
