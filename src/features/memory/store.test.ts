import { describe, expect, it, vi } from "vitest";
import { WINDOW } from "./history";
import { loadHistory, MEMORY_KEY, saveHistory } from "./store";

function fakeStore(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: vi.fn(() => value),
    setItem: vi.fn((_k: string, v: string) => {
      value = v;
    }),
  };
}

describe("note memory store", () => {
  it("starts empty", () => {
    expect(loadHistory(fakeStore())).toEqual({});
  });

  it("round-trips through save and load", () => {
    const store = fakeStore();
    saveHistory({ "60": [true, false], "72": [true], "c:3:min": [false] }, store);
    expect(loadHistory(store)).toEqual({ "60": [true, false], "72": [true], "c:3:min": [false] });
    expect(store.setItem).toHaveBeenCalledWith(MEMORY_KEY, expect.any(String));
  });

  it("drops bad entries but keeps good ones", () => {
    const raw = JSON.stringify({ notes: { 60: [true, "x", false], 61: "nope", abc: [true], 999: [true], 62: [] } });
    expect(loadHistory(fakeStore(raw))).toEqual({ "60": [true, false] });
  });

  it("accepts chord ids and rejects malformed ones", () => {
    const raw = JSON.stringify({ notes: { "c:0:maj": [true], "c:11:min": [false], "c:12:maj": [true], "c:x:maj": [true], "c:3:": [true], "chord": [true] } });
    expect(Object.keys(loadHistory(fakeStore(raw))).sort()).toEqual(["c:0:maj", "c:11:min"]);
  });

  it("trims saved outcomes to the window, keeping the newest", () => {
    const outcomes = [...Array(WINDOW).fill(true), false];
    expect(loadHistory(fakeStore(JSON.stringify({ notes: { 60: outcomes } })))["60"]).toHaveLength(WINDOW);
    expect(loadHistory(fakeStore(JSON.stringify({ notes: { 60: outcomes } })))["60"].at(-1)).toBe(false);
  });

  it.each(["not json", "null", "42", "[]", '{"notes":[1,2]}', '{"notes":null}'])("treats saved value %s as empty", (raw) => {
    expect(loadHistory(fakeStore(raw))).toEqual({});
  });

  it("copes with blocked or missing storage", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadHistory(broken)).toEqual({});
    expect(() => saveHistory({ "60": [true] }, broken)).not.toThrow();
    expect(loadHistory(null)).toEqual({});
    expect(() => saveHistory({}, null)).not.toThrow();
  });
});
