export type Store = Pick<Storage, "getItem" | "setItem">;

/** Storage can be missing or throw (private browsing, blocked cookies), so every access is guarded. */
export function defaultStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Parsed JSON saved under `key`, or null when absent, unparsable or storage is unavailable. */
export function readJson(key: string, store: Store | null): unknown {
  try {
    const raw = store?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown, store: Store | null): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // The value simply will not persist.
  }
}
