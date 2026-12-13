import type { Timeline } from "../timeline";
import type { Due } from "./schedule";

export interface Fill {
  /** 0 when the note enters the look-ahead window, 1 at the moment it should be played. */
  frac: number;
  staff: number;
}

/** How far ahead keys start filling, in beats of the written tempo. */
export const GUIDE_BEATS = 1;
/** Never shorter than this, so very fast passages still show a visible fill. */
const MIN_LEAD_S = 0.35;

/** Seconds of look-ahead at a playback rate. */
export function guideLead(timeline: Timeline, rate: number): number {
  return Math.max(MIN_LEAD_S, (GUIDE_BEATS * 60) / (timeline.bpm || 100) / rate);
}

/**
 * How full each key should be at `now`: for every key with a note coming within `lead` seconds,
 * the fill for its nearest one. `upcoming` is every step due after `now`, in any order.
 */
export function guideFills(timeline: Timeline, upcoming: Due[], now: number, lead: number): Map<number, Fill> {
  const fills = new Map<number, Fill>();
  for (const d of upcoming) {
    const until = d.time - now;
    if (until < 0 || until > lead) continue;
    const frac = 1 - until / lead;
    for (const n of timeline.steps[d.step]?.notes ?? []) {
      const prev = fills.get(n.midi);
      if (!prev || frac > prev.frac) fills.set(n.midi, { frac, staff: n.staff });
    }
  }
  return fills;
}
