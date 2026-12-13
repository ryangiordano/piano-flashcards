import type { Timeline } from "../timeline";

/** Which bars play, inclusive, and whether they repeat. */
export interface Span {
  fromBar: number;
  toBar: number;
  loop: boolean;
}

/** The next step to play and when, on the audio clock. `step` past the span's last step means the span's end is at `time`. */
export interface Cursor {
  step: number;
  time: number;
}

export interface Due {
  step: number;
  time: number;
}

export interface Advance {
  cursor: Cursor;
  due: Due[];
  /** When the span finished without looping, the audio time it ends. */
  endsAt: number | null;
}

export const wholeScore = (t: Timeline, loop: boolean): Span => ({ fromBar: 0, toBar: Math.max(0, t.bars.length - 1), loop });

function bounds(t: Timeline, span: Span) {
  const from = t.bars[span.fromBar];
  const to = t.bars[span.toBar];
  return { first: from.firstStep, last: to.lastStep, start: from.start, end: to.end };
}

/** Clamps a step into the span; playback always starts inside it. */
export function startCursor(t: Timeline, span: Span, step: number, time: number): Cursor {
  const b = bounds(t, span);
  const s = step < b.first || step > b.last ? b.first : step;
  return { step: s, time };
}

/**
 * Collects every step due before `horizon`, moving the cursor past them.
 * At the span's end it wraps to the start when looping, keeping the bar's full length (rests included) so the pulse holds.
 */
export function advance(t: Timeline, span: Span, rate: number, cursor: Cursor, horizon: number): Advance {
  const b = bounds(t, span);
  const due: Due[] = [];
  let { step, time } = cursor;
  // Bounded so a zero-length span can never spin forever.
  for (let guard = 0; time < horizon && guard < 10_000; guard++) {
    if (step > b.last) {
      if (!span.loop) return { cursor: { step, time }, due, endsAt: time };
      step = b.first;
      time += (t.steps[b.first].at - b.start) / rate;
      continue;
    }
    due.push({ step, time });
    const next = step < b.last ? t.steps[step + 1].at : b.end;
    time += Math.max(0, next - t.steps[step].at) / rate;
    step++;
  }
  const endsAt = step > b.last && !span.loop ? time : null;
  return { cursor: { step, time }, due, endsAt };
}

/** Audio times of a one-bar count-in of quarter-note clicks, and when the music starts after it. */
export function countIn(t: Timeline, rate: number, now: number, beats = 4): { clicks: number[]; start: number } {
  const beat = 60 / (t.bpm || 100) / rate;
  const clicks = Array.from({ length: beats }, (_, i) => now + i * beat);
  return { clicks, start: now + beats * beat };
}

/** The step showing at audio time `now`: the latest one already due. */
export function currentStep(played: Due[], now: number): number | null {
  let cur: number | null = null;
  for (const d of played) {
    if (d.time > now) break;
    cur = d.step;
  }
  return cur;
}
