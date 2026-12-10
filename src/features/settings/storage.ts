export type ClefSetting = "treble" | "bass" | "both";

export interface Settings {
  mode: ClefSetting;
  accidentals: boolean;
  hints: boolean;
}

export const STORAGE_KEY = "piano-flashcards:settings";

export const DEFAULT_SETTINGS: Settings = { mode: "treble", accidentals: false, hints: true };

const MODES: readonly string[] = ["treble", "bass", "both"];

type Store = Pick<Storage, "getItem" | "setItem">;

/** Storage can be missing or throw (private browsing, blocked cookies), so every access is guarded. */
function defaultStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads each saved field on its own, so one bad value does not discard the others. */
export function loadSettings(store: Store | null = defaultStore()): Settings {
  let saved: unknown;
  try {
    const raw = store?.getItem(STORAGE_KEY);
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  const s = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>) : {};
  return {
    mode: typeof s.mode === "string" && MODES.includes(s.mode) ? (s.mode as ClefSetting) : DEFAULT_SETTINGS.mode,
    accidentals: typeof s.accidentals === "boolean" ? s.accidentals : DEFAULT_SETTINGS.accidentals,
    hints: typeof s.hints === "boolean" ? s.hints : DEFAULT_SETTINGS.hints,
  };
}

export function saveSettings(settings: Settings, store: Store | null = defaultStore()): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Settings simply will not persist.
  }
}
