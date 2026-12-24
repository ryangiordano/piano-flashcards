import type { Frame } from "../scene";
import type { Spot } from "../../timeline";

/** Where along the single-line staff the music is, in pixels; null before the staff is laid out. */
export function staffPosition(spots: Spot[], { now, current, upcoming }: Frame): number | null {
  // Before the first step is due (the count-in) the staff waits on it.
  const at = current ?? upcoming[0];
  const from = at && spots[at.step];
  if (!from) return null;
  const next = upcoming.find((d) => d.time > now);
  const to = next && spots[next.step];
  // A repeat or loop sends the music backwards: hold, then jump, rather than sweep through bars that aren't playing.
  if (!current || !next || !to || to.x < from.x || next.time <= current.time) return from.x;
  const frac = Math.min(1, Math.max(0, (now - current.time) / (next.time - current.time)));
  return from.x + (to.x - from.x) * frac;
}
