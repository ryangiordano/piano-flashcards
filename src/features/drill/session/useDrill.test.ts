import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { piano } from "../../instruments/piano";
import { cardName } from "../deck";
import { loadSettings, STORAGE_KEY } from "../../settings";
import { STABLE_FRAMES } from "../matching/matcher";
import { ADVANCE_DELAY_MS, FLASH_MS, GOT_MS, HINT_MS, MIC_MUTE_MS, useDrill, type DrillEvent } from "./useDrill";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

function setup(options: { preview?: boolean; onCorrect?: () => void; onEvent?: (e: DrillEvent) => void; weightOf?: (id: string) => number } = {}) {
  return renderHook(() => useDrill({ instrument: piano, ...options }));
}

type Hook = ReturnType<typeof setup>;

const hear = (hook: Hook, midi: number, stableFrames = STABLE_FRAMES) =>
  act(() => hook.result.current.onHeard({ midi, stableFrames }));
const silence = (hook: Hook) => act(() => hook.result.current.onHeard(null));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const wrongNoteFor = (hook: Hook) => (hook.result.current.card.midi === 62 ? 64 : 62);

describe("starting state", () => {
  it("opens on the treble clef with hints on and a card in range", () => {
    const { result } = setup();
    expect(result.current.mode).toBe("treble");
    expect(result.current.hints).toBe(true);
    expect(result.current.combo).toBe(0);
    expect(result.current.card.midi).toBeGreaterThanOrEqual(60);
    expect(result.current.card.midi).toBeLessThanOrEqual(96);
    expect(result.current.ghost).toBeNull();
    expect(result.current.hintShown).toBe(false);
  });

  it("starts with the miss hints showing in preview mode", () => {
    const { result } = setup({ preview: true });
    expect(result.current.hintShown).toBe(true);
    expect(result.current.ghost).not.toBeNull();
  });
});

describe("playing the right note", () => {
  it("starts a combo, celebrates and flashes green", () => {
    const onCorrect = vi.fn();
    const hook = setup({ onCorrect });
    const card = hook.result.current.card;
    hear(hook, card.midi);
    expect(hook.result.current.combo).toBe(1);
    expect(hook.result.current.flash).toBe("ok");
    expect(hook.result.current.popped).toBe(true);
    expect(hook.result.current.got).toBe(cardName(card));
    expect(onCorrect).toHaveBeenCalledWith(1);
  });

  it("ignores notes that have not held steady yet", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi, STABLE_FRAMES - 1);
    expect(hook.result.current.combo).toBe(0);
  });

  it("waits before dealing the next card, and ignores input meanwhile", () => {
    const hook = setup();
    const first = hook.result.current.card;
    hear(hook, first.midi);
    wait(ADVANCE_DELAY_MS - 1);
    expect(hook.result.current.card).toBe(first);
    silence(hook);
    hear(hook, first.midi);
    expect(hook.result.current.combo).toBe(1);

    wait(1);
    expect(hook.result.current.card.midi).not.toBe(first.midi);
    expect(hook.result.current.popped).toBe(false);
  });

  it("clears the green flash and the name toast on their own timers", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi);
    wait(FLASH_MS);
    expect(hook.result.current.flash).toBeNull();
    expect(hook.result.current.got).not.toBeNull();
    wait(GOT_MS - FLASH_MS);
    expect(hook.result.current.got).toBeNull();
  });
});

describe("playing the wrong note", () => {
  it("flashes red and shows the played note as a ghost", () => {
    const hook = setup();
    const wrong = wrongNoteFor(hook);
    hear(hook, wrong);
    expect(hook.result.current.flash).toBe("bad");
    expect(hook.result.current.ghost?.midi).toBe(wrong);
    expect(hook.result.current.hintShown).toBe(true);
  });

  it("hides the hint after a while but keeps the ghost until the next card", () => {
    const hook = setup();
    hear(hook, wrongNoteFor(hook));
    wait(HINT_MS);
    expect(hook.result.current.hintShown).toBe(false);
    expect(hook.result.current.ghost).not.toBeNull();
    act(() => hook.result.current.skip());
    expect(hook.result.current.ghost).toBeNull();
  });

  it("flags a held wrong note only once", () => {
    const hook = setup();
    const wrong = wrongNoteFor(hook);
    hear(hook, wrong);
    wait(FLASH_MS);
    hear(hook, wrong);
    expect(hook.result.current.flash).toBeNull();
  });

  it("flashes red but shows no hints when hints are off", () => {
    const hook = setup();
    act(() => hook.result.current.toggleHints());
    hear(hook, wrongNoteFor(hook));
    expect(hook.result.current.flash).toBe("bad");
    expect(hook.result.current.ghost).toBeNull();
    expect(hook.result.current.hintShown).toBe(false);
  });

  it("clears the previous name toast", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi);
    wait(ADVANCE_DELAY_MS);
    silence(hook);
    hear(hook, wrongNoteFor(hook));
    expect(hook.result.current.got).toBeNull();
  });
});

describe("saved settings", () => {
  it("restores clefs, sharps/flats and hints from the last visit", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "bass", accidentals: true, hints: false }));
    const { result } = setup();
    expect(result.current.mode).toBe("bass");
    expect(result.current.accidentals).toBe(true);
    expect(result.current.hints).toBe(false);
  });

  it("deals the first card from the saved clef", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "bass" }));
    const { result } = setup();
    expect(result.current.card.midi).toBeLessThanOrEqual(60);
  });

  it("turns hints on by default for a first visit", () => {
    expect(setup().result.current.hints).toBe(true);
  });

  it("saves each change as it happens", () => {
    const hook = setup();
    act(() => hook.result.current.toggleClef("bass"));
    expect(loadSettings().mode).toBe("both");
    act(() => hook.result.current.toggleAccidentals());
    expect(loadSettings().accidentals).toBe(true);
    act(() => hook.result.current.toggleHints());
    expect(loadSettings().hints).toBe(false);
  });

  it("does not save or restore the combo", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi);
    expect(hook.result.current.combo).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).not.toMatch(/combo/);
    hook.unmount();
    expect(setup().result.current.combo).toBe(0);
  });

  it("survives a reload with the settings from the previous visit", () => {
    const first = setup();
    act(() => first.result.current.toggleClef("bass"));
    act(() => first.result.current.toggleClef("treble"));
    expect(first.result.current.mode).toBe("bass");
    first.unmount();
    expect(setup().result.current.mode).toBe("bass");
  });
});

describe("combo", () => {
  function playRight(hook: Hook) {
    hear(hook, hook.result.current.card.midi);
    wait(ADVANCE_DELAY_MS);
    silence(hook);
  }

  it("grows with each correct note in a row and reports it", () => {
    const onCorrect = vi.fn();
    const hook = setup({ onCorrect });
    playRight(hook);
    playRight(hook);
    playRight(hook);
    expect(hook.result.current.combo).toBe(3);
    expect(onCorrect.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
  });

  it("resets to zero on a wrong note", () => {
    const hook = setup();
    playRight(hook);
    playRight(hook);
    hear(hook, wrongNoteFor(hook));
    expect(hook.result.current.combo).toBe(0);
  });

  it("starts over after a reset", () => {
    const onCorrect = vi.fn();
    const hook = setup({ onCorrect });
    playRight(hook);
    hear(hook, wrongNoteFor(hook));
    silence(hook);
    playRight(hook);
    expect(onCorrect.mock.calls.map((c) => c[0])).toEqual([1, 1]);
  });

  it("is kept when you skip a note or change clefs", () => {
    const hook = setup();
    playRight(hook);
    playRight(hook);
    act(() => hook.result.current.skip());
    act(() => hook.result.current.toggleClef("bass"));
    expect(hook.result.current.combo).toBe(2);
  });
});

describe("clef toggles", () => {
  it("turns both clefs on, then back to one", () => {
    const hook = setup();
    act(() => hook.result.current.toggleClef("bass"));
    expect(hook.result.current.mode).toBe("both");
    expect(hook.result.current.clefsOn).toEqual({ treble: true, bass: true });
    act(() => hook.result.current.toggleClef("treble"));
    expect(hook.result.current.mode).toBe("bass");
  });

  it("never lets both clefs be turned off", () => {
    const hook = setup();
    act(() => hook.result.current.toggleClef("treble"));
    expect(hook.result.current.mode).toBe("treble");
  });

  it("deals a card in the new clef's range", () => {
    const hook = setup();
    act(() => hook.result.current.toggleClef("treble"));
    act(() => hook.result.current.toggleClef("bass"));
    act(() => hook.result.current.toggleClef("treble"));
    expect(hook.result.current.mode).toBe("bass");
    expect(hook.result.current.card.midi).toBeLessThanOrEqual(60);
  });

  it("cancels a pending advance when the clef changes", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi);
    act(() => hook.result.current.toggleClef("bass"));
    const dealt = hook.result.current.card;
    wait(ADVANCE_DELAY_MS);
    expect(hook.result.current.card).toBe(dealt);
  });
});

describe("accidentals and skipping", () => {
  it("only deals white keys until accidentals are turned on", () => {
    const hook = setup();
    const black = new Set([1, 3, 6, 8, 10]);
    for (let i = 0; i < 60; i++) {
      act(() => hook.result.current.skip());
      expect(black.has(hook.result.current.card.midi % 12)).toBe(false);
    }
    act(() => hook.result.current.toggleAccidentals());
    expect(hook.result.current.accidentals).toBe(true);
  });

  it("skip deals a different card and resets the pop", () => {
    const hook = setup();
    const before = hook.result.current.card.midi;
    hear(hook, before);
    act(() => hook.result.current.skip());
    expect(hook.result.current.card.midi).not.toBe(before);
    expect(hook.result.current.popped).toBe(false);
  });
});

describe("celebrate", () => {
  it("fires the callback with the new combo and pops the note", () => {
    const onCorrect = vi.fn();
    const hook = setup({ onCorrect });
    act(() => hook.result.current.celebrate());
    act(() => hook.result.current.celebrate());
    expect(onCorrect.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    expect(hook.result.current.popped).toBe(true);
  });
});

describe("cleanup", () => {
  it("does not touch state after unmount", () => {
    const hook = setup();
    hear(hook, hook.result.current.card.midi);
    hook.unmount();
    expect(() => vi.advanceTimersByTime(ADVANCE_DELAY_MS * 2)).not.toThrow();
  });
});

describe("pressing on-screen keys", () => {
  const press = (hook: Hook, midi: number) => act(() => hook.result.current.onKey(midi));

  it("counts the right key immediately, with no settling", () => {
    const hook = setup();
    press(hook, hook.result.current.card.midi);
    expect(hook.result.current.combo).toBe(1);
    expect(hook.result.current.flash).toBe("ok");
  });

  it("treats a wrong key as a miss and resets the combo", () => {
    const hook = setup();
    press(hook, hook.result.current.card.midi);
    wait(ADVANCE_DELAY_MS);
    press(hook, wrongNoteFor(hook));
    expect(hook.result.current.combo).toBe(0);
    expect(hook.result.current.flash).toBe("bad");
    expect(hook.result.current.hintShown).toBe(true);
  });

  it("flags the same wrong key every time it is pressed", () => {
    const hook = setup();
    const wrong = wrongNoteFor(hook);
    press(hook, wrong);
    wait(FLASH_MS);
    expect(hook.result.current.flash).toBeNull();
    press(hook, wrong);
    expect(hook.result.current.flash).toBe("bad");
  });

  it("ignores keys while the next card is pending", () => {
    const hook = setup();
    press(hook, hook.result.current.card.midi);
    press(hook, hook.result.current.card.midi);
    expect(hook.result.current.combo).toBe(1);
  });

  it("ignores the mic while the speaker is sounding, then listens again", () => {
    const hook = setup();
    press(hook, wrongNoteFor(hook));
    wait(MIC_MUTE_MS - 100);
    hear(hook, hook.result.current.card.midi);
    expect(hook.result.current.combo).toBe(0);
    wait(200);
    hear(hook, hook.result.current.card.midi);
    expect(hook.result.current.combo).toBe(1);
  });
});

describe("events and weighting", () => {
  it("emits correct with the target note and combo", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    const target = hook.result.current.card.midi;
    hear(hook, target);
    expect(events).toEqual([{ type: "correct", id: String(target), combo: 1 }]);
  });

  it("emits a miss naming the target and the note played", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    const target = hook.result.current.card.midi;
    const wrong = wrongNoteFor(hook);
    hear(hook, wrong);
    expect(events).toEqual([{ type: "miss", id: String(target), played: wrong }]);
  });

  it("emits skip when a card is skipped or abandoned by a clef change", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    act(() => hook.result.current.skip());
    act(() => hook.result.current.toggleClef("bass"));
    expect(events.map((e) => e.type)).toEqual(["skip", "skip"]);
  });

  it("does not emit skip when the card advances on its own after a correct note", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    hear(hook, hook.result.current.card.midi);
    wait(ADVANCE_DELAY_MS);
    expect(events.map((e) => e.type)).toEqual(["correct"]);
  });

  it("deals using the weights it is given", () => {
    const seq: number[] = [];
    const hook = setup({ weightOf: (id) => (id === "72" ? 1e6 : 0.000001) });
    for (let i = 0; i < 12; i++) {
      seq.push(hook.result.current.card.midi);
      act(() => hook.result.current.skip());
    }
    seq.slice(1).forEach((midi, i) => {
      if (seq[i] === 72) expect(midi).not.toBe(72);
      else expect(midi).toBe(72);
    });
  });
});

describe("arpeggio practice", () => {
  const arpeggios = { mode: "treble", practice: "arpeggios", accidentals: false, hints: true };
  beforeEach(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(arpeggios)));

  const midis = (hook: Hook) => hook.result.current.deal.cards.map((c) => c.midi);

  it("opens on a chord and waits for its first note", () => {
    const hook = setup();
    expect(hook.result.current.practice).toBe("arpeggios");
    expect(hook.result.current.deal.cards).toHaveLength(3);
    expect(hook.result.current.step).toBe(0);
    expect(hook.result.current.card.midi).toBe(midis(hook)[0]);
  });

  it("moves to the next note on a correct one, without celebrating", () => {
    const onCorrect = vi.fn();
    const events: DrillEvent[] = [];
    const hook = setup({ onCorrect, onEvent: (e) => events.push(e) });
    const notes = midis(hook);
    hear(hook, notes[0]);
    expect(hook.result.current.step).toBe(1);
    expect(hook.result.current.card.midi).toBe(notes[1]);
    expect(hook.result.current.flash).toBe("ok");
    expect(hook.result.current.combo).toBe(0);
    expect(hook.result.current.got).toBeNull();
    expect(hook.result.current.popped).toBe(false);
    expect(onCorrect).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it("celebrates once, names the chord and reports it by id after the last note", () => {
    const onCorrect = vi.fn();
    const events: DrillEvent[] = [];
    const hook = setup({ onCorrect, onEvent: (e) => events.push(e) });
    const { id, title } = hook.result.current.deal;
    midis(hook).forEach((m) => hear(hook, m));
    expect(onCorrect).toHaveBeenCalledTimes(1);
    expect(hook.result.current.combo).toBe(1);
    expect(hook.result.current.got).toBe(title);
    expect(hook.result.current.popped).toBe(true);
    expect(events).toEqual([{ type: "correct", id, combo: 1 }]);
  });

  it("ignores further notes while the finished chord is celebrated, then deals a different chord", () => {
    const hook = setup();
    const first = hook.result.current.deal;
    midis(hook).forEach((m) => hear(hook, m));
    silence(hook);
    hear(hook, midis(hook)[0]);
    expect(hook.result.current.combo).toBe(1);
    wait(ADVANCE_DELAY_MS);
    expect(hook.result.current.deal.id).not.toBe(first.id);
    expect(hook.result.current.step).toBe(0);
    expect(hook.result.current.popped).toBe(false);
  });

  it("counts a wrong note mid-chord as a miss on that chord and starts the chord over", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    const { id } = hook.result.current.deal;
    const notes = midis(hook);
    hear(hook, notes[0]);
    hear(hook, notes[1] + 1);
    expect(hook.result.current.step).toBe(0);
    expect(hook.result.current.card.midi).toBe(notes[0]);
    expect(hook.result.current.missStep).toBe(1);
    expect(hook.result.current.flash).toBe("bad");
    expect(hook.result.current.hintShown).toBe(true);
    expect(hook.result.current.ghost?.midi).toBe(notes[1] + 1);
    expect(events).toEqual([{ type: "miss", id, played: notes[1] + 1 }]);
  });

  it("needs the whole chord again after a restart", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    const notes = midis(hook);
    hear(hook, notes[0]);
    hear(hook, notes[1] + 1);
    silence(hook);
    notes.forEach((m) => hear(hook, m));
    expect(hook.result.current.combo).toBe(1);
    expect(events.map((e) => e.type)).toEqual(["miss", "correct"]);
  });

  it("points the hint at the note that was missed, not at the restarted first note", () => {
    const hook = setup();
    const notes = midis(hook);
    hear(hook, notes[0]);
    hear(hook, notes[1] + 1);
    expect(hook.result.current.missStep).toBe(1);
    expect(hook.result.current.deal.cards[hook.result.current.missStep].midi).toBe(notes[1]);
  });

  it("restarts from the first note even when hints are off", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...arpeggios, hints: false }));
    const hook = setup();
    const notes = midis(hook);
    hear(hook, notes[0]);
    hear(hook, notes[1] + 1);
    expect(hook.result.current.step).toBe(0);
    expect(hook.result.current.hintShown).toBe(false);
  });

  it("misses on the first note leave the position unchanged", () => {
    const hook = setup();
    hear(hook, midis(hook)[0] + 1);
    expect(hook.result.current.step).toBe(0);
    expect(hook.result.current.missStep).toBe(0);
  });

  it("resets the combo on a mid-chord miss", () => {
    const hook = setup();
    const notes = midis(hook);
    act(() => hook.result.current.celebrate());
    hear(hook, notes[0] + 1);
    expect(hook.result.current.combo).toBe(0);
  });

  it("clears the hint once the next note is played right", () => {
    const hook = setup();
    const notes = midis(hook);
    hear(hook, notes[0] + 1);
    expect(hook.result.current.hintShown).toBe(true);
    silence(hook);
    hear(hook, notes[0]);
    expect(hook.result.current.hintShown).toBe(false);
    expect(hook.result.current.ghost).toBeNull();
  });

  it("works with tapped keys, one per note", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    const notes = midis(hook);
    act(() => hook.result.current.onKey(notes[0]));
    act(() => hook.result.current.onKey(notes[1]));
    expect(hook.result.current.step).toBe(2);
    act(() => hook.result.current.onKey(notes[2]));
    expect(events.map((e) => e.type)).toEqual(["correct"]);
  });

  it("plays the instrument's flourish once, on the chord's root and quality", () => {
    const celebrate = vi.fn();
    const hook = renderHook(() => useDrill({ instrument: { ...piano, celebrate } }));
    const { cards, quality } = hook.result.current.deal;
    cards.forEach((c) => act(() => hook.result.current.onKey(c.midi)));
    expect(celebrate).toHaveBeenCalledTimes(1);
    expect(celebrate).toHaveBeenCalledWith(cards[0].midi, quality);
  });

  it("starts the chord over when skipped, and says the card was abandoned", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    hear(hook, midis(hook)[0]);
    act(() => hook.result.current.skip());
    expect(hook.result.current.step).toBe(0);
    expect(events.map((e) => e.type)).toEqual(["skip"]);
  });

  it("switches to single notes and back, saving the choice", () => {
    const events: DrillEvent[] = [];
    const hook = setup({ onEvent: (e) => events.push(e) });
    hear(hook, midis(hook)[0]);
    act(() => hook.result.current.togglePractice());
    expect(hook.result.current.practice).toBe("notes");
    expect(hook.result.current.deal.cards).toHaveLength(1);
    expect(hook.result.current.step).toBe(0);
    expect(loadSettings().practice).toBe("notes");
    expect(events.map((e) => e.type)).toEqual(["skip"]);
    act(() => hook.result.current.togglePractice());
    expect(hook.result.current.deal.cards).toHaveLength(3);
    expect(loadSettings().practice).toBe("arpeggios");
  });

  it("clears a showing hint when the practice changes", () => {
    const hook = setup();
    hear(hook, midis(hook)[0] + 1);
    act(() => hook.result.current.togglePractice());
    expect(hook.result.current.hintShown).toBe(false);
    expect(hook.result.current.ghost).toBeNull();
  });

  it("asks for weights by chord id", () => {
    const asked = new Set<string>();
    setup({ weightOf: (id) => (asked.add(id), 1) });
    expect([...asked].some((id) => id.startsWith("c:"))).toBe(true);
  });
});
