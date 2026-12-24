/** Saved sheet music lives in IndexedDB: scores can be megabytes, too big for localStorage. */

export const MAX_BYTES = 10 * 1024 * 1024;
/** Score file extensions we read. Not used as the picker's `accept`: iPad Safari doesn't know `.mxl` and greys those files out. */
export const SCORE_EXTENSIONS = [".mxl", ".musicxml", ".xml"];

export const isScoreFile = (name: string) => SCORE_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext));

export interface SheetSettings {
  /** Playback speed, 0.25-1.5 of the written tempo. */
  rate: number;
  /** Written measures (0-based, inclusive) to repeat, or null for the whole piece. */
  loop: { from: number; to: number } | null;
  /** Staves (0 = top) that are lit but not played, so you can play that hand yourself. */
  muted: number[];
  countIn: boolean;
  /** Keys fill from the top as their next note approaches. */
  guide: boolean;
  /** The written score, or notes falling onto a keyboard. */
  view: "score" | "falling";
  /** A scrolling staff above the falling notes. */
  staff: boolean;
}

export interface SheetMeta {
  id: string;
  name: string;
  bytes: number;
  addedAt: number;
  openedAt: number;
  settings: SheetSettings;
}

export const DEFAULT_SETTINGS: SheetSettings = { rate: 1, loop: null, muted: [], countIn: true, guide: false, view: "score", staff: false };

const DB = "piano-flashcards";
const META = "sheets";
const FILES = "sheetFiles";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("This browser can't save files."));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Saving was cancelled."));
  });
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const isInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

/** Each field is checked on its own: a bad one falls back to its default without losing the rest. */
export function validSettings(raw: unknown): SheetSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const loop = r.loop as { from?: unknown; to?: unknown } | null | undefined;
  return {
    rate: typeof r.rate === "number" && Number.isFinite(r.rate) ? clamp(r.rate, 0.25, 1.5) : DEFAULT_SETTINGS.rate,
    loop: loop && isInt(loop.from) && isInt(loop.to) ? { from: Math.min(loop.from, loop.to), to: Math.max(loop.from, loop.to) } : null,
    muted: Array.isArray(r.muted) ? r.muted.filter(isInt) : [],
    countIn: typeof r.countIn === "boolean" ? r.countIn : DEFAULT_SETTINGS.countIn,
    guide: typeof r.guide === "boolean" ? r.guide : DEFAULT_SETTINGS.guide,
    view: r.view === "falling" ? "falling" : DEFAULT_SETTINGS.view,
    staff: typeof r.staff === "boolean" ? r.staff : DEFAULT_SETTINGS.staff,
  };
}

function validMeta(raw: unknown): SheetMeta | null {
  const r = raw as Partial<SheetMeta> | null;
  if (!r || typeof r.id !== "string" || typeof r.name !== "string") return null;
  return {
    id: r.id,
    name: r.name,
    bytes: typeof r.bytes === "number" ? r.bytes : 0,
    addedAt: typeof r.addedAt === "number" ? r.addedAt : 0,
    openedAt: typeof r.openedAt === "number" ? r.openedAt : 0,
    settings: validSettings(r.settings),
  };
}

/** The file name without its extension, for a first title. */
export function nameOf(fileName: string): string {
  return fileName.replace(/\.(mxl|musicxml|xml)$/i, "").trim() || "Untitled";
}

/** Most recently opened first. */
export async function listSheets(): Promise<SheetMeta[]> {
  const db = await open();
  try {
    const all = await done(db.transaction(META).objectStore(META).getAll());
    return all.map(validMeta).filter((m): m is SheetMeta => m !== null).sort((a, b) => b.openedAt - a.openedAt);
  } finally {
    db.close();
  }
}

export async function addSheet(file: Blob & { name: string }, now = Date.now()): Promise<SheetMeta> {
  if (!isScoreFile(file.name)) throw new Error(`"${file.name}" isn't a MusicXML file. Export it from MuseScore as .mxl or .musicxml.`);
  if (file.size > MAX_BYTES) throw new Error(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${MAX_BYTES / 1024 / 1024} MB.`);
  const data = await file.arrayBuffer();
  const meta: SheetMeta = {
    id: crypto.randomUUID(),
    name: nameOf(file.name),
    bytes: file.size,
    addedAt: now,
    openedAt: now,
    settings: { ...DEFAULT_SETTINGS },
  };
  const db = await open();
  try {
    const tx = db.transaction([META, FILES], "readwrite");
    tx.objectStore(META).put(meta);
    tx.objectStore(FILES).put(data, meta.id);
    await finished(tx);
    return meta;
  } finally {
    db.close();
  }
}

export async function getSheet(id: string): Promise<{ meta: SheetMeta; data: ArrayBuffer } | null> {
  const db = await open();
  try {
    const tx = db.transaction([META, FILES]);
    const [meta, data] = await Promise.all([done(tx.objectStore(META).get(id)), done(tx.objectStore(FILES).get(id))]);
    const valid = validMeta(meta);
    return valid && data instanceof ArrayBuffer ? { meta: valid, data } : null;
  } finally {
    db.close();
  }
}

export async function updateSheet(id: string, patch: Partial<Pick<SheetMeta, "name" | "openedAt" | "settings">>): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction(META, "readwrite");
    const store = tx.objectStore(META);
    const current = validMeta(await done(store.get(id)));
    if (current) store.put({ ...current, ...patch });
    await finished(tx);
  } finally {
    db.close();
  }
}

export async function deleteSheet(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([META, FILES], "readwrite");
    tx.objectStore(META).delete(id);
    tx.objectStore(FILES).delete(id);
    await finished(tx);
  } finally {
    db.close();
  }
}
