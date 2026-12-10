import { STABLE_FRAMES, type Heard } from "../../listening";

export { STABLE_FRAMES };

export type MatchEvent = { type: "correct" } | { type: "miss"; midi: number };

/**
 * Turns a stream of heard-note frames into correct / miss events.
 * A note counts only after it holds steady, a held correct note is not re-counted
 * once the next card is dealt, and one held wrong note is reported once.
 */
export function createMatcher(stableFrames = STABLE_FRAMES) {
  let ignore: number | null = null;
  let flagged: number | null = null;

  return {
    frame(heard: Heard | null, target: number, busy: boolean): MatchEvent | null {
      if (!heard) {
        ignore = null;
        flagged = null;
        return null;
      }
      if (busy) return null;
      if (heard.stableFrames < stableFrames) return null;
      if (heard.midi === ignore) return null;
      ignore = null;
      if (heard.midi === target) {
        ignore = heard.midi;
        flagged = null;
        return { type: "correct" };
      }
      if (heard.midi !== flagged) {
        flagged = heard.midi;
        return { type: "miss", midi: heard.midi };
      }
      return null;
    },
  };
}

export type Matcher = ReturnType<typeof createMatcher>;
