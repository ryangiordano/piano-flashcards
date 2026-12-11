/** How many recent outcomes are kept per note; older ones fade out. */
export const WINDOW = 10;
/** A note never seen yet is dealt a little more often so coverage grows. */
export const UNSEEN_WEIGHT = 2;
const MISS_BOOST = 4;

/**
 * Recent outcomes per card id, oldest first: the MIDI number for a note, or a chord id.
 * `true` means the card was played right with no wrong notes before it.
 */
export type History = Record<string, boolean[]>;

export interface NoteStats {
  attempts: number;
  misses: number;
  /** Share of recent attempts that were missed, or null when the note has not been seen. */
  missRate: number | null;
}

export function recordOutcome(history: History, id: string, clean: boolean): History {
  const recent = [...(history[id] ?? []), clean].slice(-WINDOW);
  return { ...history, [id]: recent };
}

export function noteStats(history: History, id: string): NoteStats {
  const recent = history[id] ?? [];
  const misses = recent.filter((clean) => !clean).length;
  return { attempts: recent.length, misses, missRate: recent.length === 0 ? null : misses / recent.length };
}

export function weightFor(history: History, id: string): number {
  const { missRate } = noteStats(history, id);
  return missRate === null ? UNSEEN_WEIGHT : 1 + MISS_BOOST * missRate;
}

export interface TrickyNote extends NoteStats {
  id: string;
}

/** Cards with at least one recent miss, worst first; ties go to the note with more evidence. */
export function trickiest(history: History, limit = 5): TrickyNote[] {
  return Object.keys(history)
    .map((id) => ({ id, ...noteStats(history, id) }))
    .filter((n) => n.misses > 0)
    .sort((a, b) => (b.missRate ?? 0) - (a.missRate ?? 0) || b.attempts - a.attempts || a.id.localeCompare(b.id, undefined, { numeric: true }))
    .slice(0, limit);
}
