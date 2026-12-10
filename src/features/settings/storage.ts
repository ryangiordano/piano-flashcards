import { defaultStore, readJson, writeJson, type Store } from "../storage";

export type ClefSetting = "treble" | "bass" | "both";

export interface Settings {
  mode: ClefSetting;
  accidentals: boolean;
  hints: boolean;
}

export const STORAGE_KEY = "piano-flashcards:settings";

export const DEFAULT_SETTINGS: Settings = { mode: "treble", accidentals: false, hints: true };

const MODES: readonly string[] = ["treble", "bass", "both"];

/** Reads each saved field on its own, so one bad value does not discard the others. */
export function loadSettings(store: Store | null = defaultStore()): Settings {
  const saved = readJson(STORAGE_KEY, store);
  const s = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>) : {};
  return {
    mode: typeof s.mode === "string" && MODES.includes(s.mode) ? (s.mode as ClefSetting) : DEFAULT_SETTINGS.mode,
    accidentals: typeof s.accidentals === "boolean" ? s.accidentals : DEFAULT_SETTINGS.accidentals,
    hints: typeof s.hints === "boolean" ? s.hints : DEFAULT_SETTINGS.hints,
  };
}

export function saveSettings(settings: Settings, store: Store | null = defaultStore()): void {
  writeJson(STORAGE_KEY, settings, store);
}
