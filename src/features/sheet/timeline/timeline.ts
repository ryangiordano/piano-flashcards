import type { Bar, RawStep, Spot, Timeline, TimedNote } from "./types";

const EPS = 1e-6;

/**
 * Works out seconds for every step and groups steps into bars.
 * Tempo changes are honoured: each gap is timed at the tempo in force where it starts.
 */
export function buildTimeline(raw: RawStep[], staffCount: number): Timeline {
  const steps: Timeline["steps"] = [];
  const bars: Bar[] = [];
  let at = 0;

  raw.forEach((r, i) => {
    if (i > 0) {
      const prev = raw[i - 1];
      at += Math.max(0, r.quarter - prev.quarter) * secondsPerQuarter(prev.bpm);
    }
    const spq = secondsPerQuarter(r.bpm);
    const measureStart = r.quarter - r.inMeasure;
    const last = bars[bars.length - 1];
    const newBar = !last || last.measure !== r.measure || measureStart > barQuarter(raw, last) + EPS;
    if (newBar) {
      bars.push({
        measure: r.measure,
        number: r.measureNumber,
        start: at - r.inMeasure * spq,
        end: at + (r.measureQuarters - r.inMeasure) * spq,
        firstStep: i,
        lastStep: i,
      });
    } else {
      last.lastStep = i;
    }
    const notes: TimedNote[] = r.notes.map((n) => ({ midi: n.midi, duration: n.quarters * spq, staff: n.staff }));
    steps.push({ at, notes, bar: bars.length - 1, spot: r.spot });
  });

  // A bar ends where the next one starts, so a tempo change inside a bar cannot leave a gap or overlap.
  for (let b = 0; b < bars.length - 1; b++) bars[b].end = bars[b + 1].start;

  const duration = bars.length ? bars[bars.length - 1].end : 0;
  return { steps, bars, duration, bpm: raw[0]?.bpm ?? 100, staffCount };
}

function barQuarter(raw: RawStep[], bar: Bar): number {
  const first = raw[bar.firstStep];
  return first.quarter - first.inMeasure;
}

export const secondsPerQuarter = (bpm: number) => 60 / (bpm > 0 ? bpm : 100);

/** Notes sounding at the moment `steps[i]` starts: its own, plus longer ones from earlier steps still held. */
export function soundingAt(timeline: Timeline, i: number): TimedNote[] {
  const step = timeline.steps[i];
  if (!step) return [];
  const out = [...step.notes];
  for (let j = i - 1; j >= 0; j--) {
    const prev = timeline.steps[j];
    // Steps more than a bar back almost never hold over; stop scanning once the earliest note there has long ended.
    if (step.at - prev.at > 16) break;
    for (const n of prev.notes) if (prev.at + n.duration > step.at + EPS) out.push(n);
  }
  return out;
}

/** Every note sounding at the moment `steps[i]` starts, as [step, index into that step's notes], oldest first. */
export function soundingNotes(timeline: Timeline, i: number): [number, number][] {
  const step = timeline.steps[i];
  if (!step) return [];
  const out: [number, number][] = [];
  for (let j = i - 1; j >= 0; j--) {
    const prev = timeline.steps[j];
    if (step.at - prev.at > 16) break;
    prev.notes.forEach((n, k) => {
      if (prev.at + n.duration > step.at + EPS) out.unshift([j, k]);
    });
  }
  step.notes.forEach((_, k) => out.push([i, k]));
  return out;
}

/** The first pass of the bars that play written measures `a` to `b` (either order), or null if none. */
export function barRange(timeline: Timeline, a: number, b: number): { from: number; to: number } | null {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const from = timeline.bars.findIndex((bar) => bar.measure === lo);
  if (from < 0) return null;
  let to = from;
  // Only forward through the written measures: a repeat that jumps back ends the range.
  while (to + 1 < timeline.bars.length && timeline.bars[to + 1].measure > timeline.bars[to].measure && timeline.bars[to + 1].measure <= hi) to++;
  return { from, to };
}

/**
 * The step drawn nearest a tapped point: among steps on the tapped line (the point is within their height,
 * with some slack), the one closest across; anywhere on the page if no line was hit.
 */
export function stepNear(spots: Spot[], x: number, y: number, slack = 24): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  spots.forEach((s, i) => {
    if (y < s.y - slack || y > s.y + s.height + slack) return;
    const d = Math.abs(s.x - x);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  if (best !== null) return best;
  spots.forEach((s, i) => {
    const d = Math.hypot(s.x - x, s.y + s.height / 2 - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}
