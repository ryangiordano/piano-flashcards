import { defaultStore, readJson, writeJson, type Store } from "../../storage";

/** What you're playing along on. Saved once for the whole library: it doesn't change from piece to piece. */
export const PLAY_ALONG = [
  { id: "piano", name: "Piano" },
  { id: "ocarina", name: "Ocarina" },
] as const;
export type PlayAlong = (typeof PLAY_ALONG)[number]["id"];

export const INSTRUMENT_KEY = "piano-flashcards:sheet-instrument";

export function loadInstrument(store: Store | null = defaultStore()): PlayAlong {
  const saved = readJson(INSTRUMENT_KEY, store);
  return PLAY_ALONG.find((i) => i.id === saved)?.id ?? "piano";
}

export const saveInstrument = (id: PlayAlong, store: Store | null = defaultStore()) => writeJson(INSTRUMENT_KEY, id, store);
