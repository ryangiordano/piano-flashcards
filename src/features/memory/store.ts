import { defaultStore, readJson, writeJson, type Store } from "../storage";
import { WINDOW, type History } from "./history";

export const MEMORY_KEY = "piano-flashcards:note-memory";
const VERSION = 1;

/** A note is its MIDI number; a chord is `c:<pitch class>:<quality>`. */
function validId(id: string): boolean {
  if (/^\d{1,3}$/.test(id)) return Number(id) <= 127;
  return /^c:(?:\d|1[01]):[a-z]{1,8}$/.test(id);
}

/** Keeps every note whose saved outcomes are a list of booleans, so one bad entry does not discard the rest. */
export function loadHistory(store: Store | null = defaultStore()): History {
  const saved = readJson(MEMORY_KEY, store);
  const notes = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>).notes : null;
  const history: History = {};
  if (typeof notes !== "object" || notes === null || Array.isArray(notes)) return history;
  for (const [id, value] of Object.entries(notes)) {
    if (!validId(id) || !Array.isArray(value)) continue;
    const outcomes = value.filter((v): v is boolean => typeof v === "boolean").slice(-WINDOW);
    if (outcomes.length > 0) history[id] = outcomes;
  }
  return history;
}

export function saveHistory(history: History, store: Store | null = defaultStore()): void {
  writeJson(MEMORY_KEY, { version: VERSION, notes: history }, store);
}
