import { useCallback, useRef, useState } from "react";
import { recordOutcome, weightFor, type History } from "./history";
import { loadHistory, saveHistory } from "./store";

export type MemoryEvent =
  | { type: "correct"; midi: number }
  | { type: "miss"; target: number }
  | { type: "skip" };

export function useNoteMemory() {
  const [history, setHistory] = useState<History>(loadHistory);
  const latest = useRef(history);
  /** The card currently being answered, once a wrong note has been played on it. */
  const missedTarget = useRef<number | null>(null);

  const commit = (next: History) => {
    latest.current = next;
    saveHistory(next);
    setHistory(next);
  };

  const onEvent = useCallback((event: MemoryEvent) => {
    if (event.type === "miss") {
      missedTarget.current = event.target;
    } else if (event.type === "skip") {
      missedTarget.current = null;
    } else {
      const clean = missedTarget.current !== event.midi;
      missedTarget.current = null;
      commit(recordOutcome(latest.current, event.midi, clean));
    }
  }, []);

  const weightOf = useCallback((midi: number) => weightFor(latest.current, midi), []);

  const clear = useCallback(() => {
    missedTarget.current = null;
    commit({});
  }, []);

  return { history, onEvent, weightOf, clear };
}
