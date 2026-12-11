import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { UNSEEN_WEIGHT } from "./history";
import { loadHistory } from "./store";
import { useNoteMemory } from "./useNoteMemory";

beforeEach(() => localStorage.clear());

const setup = () => renderHook(() => useNoteMemory());

describe("useNoteMemory", () => {
  it("records a note played right first time as clean", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    expect(result.current.history["60"]).toEqual([true]);
  });

  it("records a note as missed when a wrong note came first, once however many wrong notes", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    expect(result.current.history["60"]).toEqual([false]);
  });

  it("does not carry a miss over to the next card", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    expect(result.current.history["60"]).toEqual([false, true]);
  });

  it("forgets a pending miss when the card is skipped, and records nothing for the skip", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "skip" }));
    expect(result.current.history).toEqual({});
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    expect(result.current.history["60"]).toEqual([true]);
  });

  it("persists across a remount", () => {
    const first = setup();
    act(() => first.result.current.onEvent({ type: "correct", id: "64" }));
    first.unmount();
    expect(setup().result.current.history["64"]).toEqual([true]);
  });

  it("makes a missed note likelier to be dealt than a clean one or an unseen one", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "62" }));
    expect(result.current.weightOf("60")).toBeGreaterThan(UNSEEN_WEIGHT);
    expect(result.current.weightOf("62")).toBeLessThan(UNSEEN_WEIGHT);
    expect(result.current.weightOf("64")).toBe(UNSEEN_WEIGHT);
  });

  it("tracks a whole chord as one card, missed if any wrong note came first", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "c:0:maj" }));
    act(() => result.current.onEvent({ type: "correct", id: "c:0:maj" }));
    expect(result.current.history["c:0:maj"]).toEqual([false]);
    expect(result.current.weightOf("c:0:maj")).toBeGreaterThan(result.current.weightOf("c:7:maj"));
  });

  it("clears memory, including what was saved, for a fresh deal", () => {
    const { result } = setup();
    act(() => result.current.onEvent({ type: "miss", id: "60" }));
    act(() => result.current.onEvent({ type: "correct", id: "60" }));
    act(() => result.current.clear());
    expect(result.current.history).toEqual({});
    expect(loadHistory()).toEqual({});
    expect(result.current.weightOf("60")).toBe(UNSEEN_WEIGHT);
  });
});
