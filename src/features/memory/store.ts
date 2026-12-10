import { defaultStore, readJson, writeJson, type Store } from "../storage";
import { WINDOW, type History } from "./history";

export const MEMORY_KEY = "piano-flashcards:note-memory";
const VERSION = 1;

/** Keeps every note whose saved outcomes are a list of booleans, so one bad entry does not discard the rest. */
export function loadHistory(store: Store | null = defaultStore()): History {
  const saved = readJson(MEMORY_KEY, store);
  const notes = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>).notes : null;
  const history: History = {};
  if (typeof notes !== "object" || notes === null || Array.isArray(notes)) return history;
  for (const [key, value] of Object.entries(notes)) {
    const midi = Number(key);
    if (!Number.isInteger(midi) || midi < 0 || midi > 127) continue;
    if (!Array.isArray(value)) continue;
    const outcomes = value.filter((v): v is boolean => typeof v === "boolean").slice(-WINDOW);
    if (outcomes.length > 0) history[midi] = outcomes;
  }
  return history;
}

export function saveHistory(history: History, store: Store | null = defaultStore()): void {
  writeJson(MEMORY_KEY, { version: VERSION, notes: history }, store);
}
