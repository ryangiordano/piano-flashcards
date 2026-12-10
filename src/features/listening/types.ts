export interface Heard {
  midi: number;
  /** Consecutive frames that agreed on this note. */
  stableFrames: number;
}
