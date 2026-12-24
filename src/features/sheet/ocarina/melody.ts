import { OCARINA_RANGE } from "../../instruments/ocarina";
import type { Span } from "../playback";
import { soundingAt, type Timeline, type TimedNote } from "../timeline";

/** An ocarina plays one note: the highest on the top staff. */
function top(notes: TimedNote[]): number | null {
  const mine = notes.filter((n) => n.staff === 0).map((n) => n.midi);
  return mine.length ? Math.max(...mine) : null;
}

/** The melody note sounding as `steps[i]` starts, held ones included; null in a rest. */
export const melodyAt = (timeline: Timeline, i: number) => top(soundingAt(timeline, i));

/** The next melody note to start after `steps[i]`, wrapping round a looping span. */
export function nextMelody(timeline: Timeline, span: Span, i: number): number | null {
  const first = timeline.bars[span.fromBar]?.firstStep;
  const last = timeline.bars[span.toBar]?.lastStep;
  if (first === undefined || last === undefined) return null;
  const count = last - first + 1;
  for (let k = 1; k <= count; k++) {
    let j = i + k;
    if (j > last) {
      if (!span.loop) return null;
      j -= count;
    }
    const starting = top(timeline.steps[j]?.notes ?? []);
    if (starting !== null && starting === melodyAt(timeline, j)) return starting;
  }
  return null;
}

/** The whole-octave shift, in semitones, that puts most of the melody in range; the smallest such move. */
export function octaveShift(timeline: Timeline, range = OCARINA_RANGE): number {
  const notes = timeline.steps.flatMap((s) => top(s.notes) ?? []);
  const fits = (shift: number) => notes.filter((m) => m + shift >= range.lo && m + shift <= range.hi).length;
  let best = 0;
  for (const shift of [12, -12, 24, -24, 36, -36, 48, -48]) if (fits(shift) > fits(best)) best = shift;
  return best;
}
