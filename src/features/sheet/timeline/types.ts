/** One sounding note, in seconds at the score's written tempo (100%). */
export interface TimedNote {
  midi: number;
  /** Seconds the note is held, ties included. */
  duration: number;
  /** Which staff it is written on: 0 is the top staff (right hand on a piano score). */
  staff: number;
}

/** Where the playback highlight sits for a step, in pixels inside the rendered score. */
export interface Spot {
  x: number;
  y: number;
  height: number;
}

/** A cursor position in playing order: every note that starts at one moment. */
export interface Step {
  /** Seconds from the start of the score at 100% tempo. */
  at: number;
  notes: TimedNote[];
  /** Index into `Timeline.bars`. */
  bar: number;
  spot: Spot;
}

/** One measure as it is played; with repeats unrolled a written measure can occur more than once. */
export interface Bar {
  /** Index of the written measure (0-based). */
  measure: number;
  /** Measure number as printed. */
  number: number;
  start: number;
  end: number;
  firstStep: number;
  lastStep: number;
}

export interface Timeline {
  steps: Step[];
  bars: Bar[];
  /** Seconds at 100% tempo. */
  duration: number;
  /** Quarter-note tempo at the start of the score. */
  bpm: number;
  staffCount: number;
}

/** What the score reader reports at each cursor position, before times are worked out. */
export interface RawStep {
  /** Quarter notes from the start, in playing order (repeats unrolled). */
  quarter: number;
  /** Quarter notes from the start of this step's measure. */
  inMeasure: number;
  measureQuarters: number;
  measure: number;
  measureNumber: number;
  /** Quarter-note tempo in force here. */
  bpm: number;
  notes: { midi: number; quarters: number; staff: number }[];
  spot: Spot;
}
