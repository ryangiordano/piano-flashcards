import type { DetectorConfig } from "../instruments";

export function hzToMidi(hz: number): number {
  return Math.round(69 + 12 * Math.log2(hz / 440));
}

export function clarityNeeded(hz: number, cfg: DetectorConfig): number {
  return hz > cfg.highHz ? cfg.clarityHigh : cfg.clarityLow;
}

export function isLoudEnough(rms: number, cfg: DetectorConfig): boolean {
  return rms > cfg.minRms;
}

/** Returns the MIDI note for a pitch reading, or null if the reading is not trustworthy. */
export function acceptPitch(hz: number, clarity: number, cfg: DetectorConfig): number | null {
  if (clarity <= clarityNeeded(hz, cfg)) return null;
  if (hz <= cfg.minHz || hz >= cfg.maxHz) return null;
  return hzToMidi(hz);
}

export function rmsOf(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/** A note counts as heard, and as an answer, once it has held this many frames in a row. */
export const STABLE_FRAMES = 4;

/** Brief dropouts (a frame or two of unclear pitch) do not break a held note. */
export const MAX_GAP_FRAMES = 2;

export interface Stabilized {
  /** The note currently held, bridging short dropouts; null once it has really stopped. */
  note: number | null;
  /** Consecutive frames the note has held. */
  stable: number;
}

export function createStabilizer(maxGap = MAX_GAP_FRAMES) {
  let note: number | null = null;
  let stable = 0;
  let gap = 0;
  return {
    push(midi: number | null): Stabilized {
      if (midi === null) {
        if (note !== null && gap < maxGap) gap++;
        else {
          note = null;
          stable = 0;
          gap = 0;
        }
      } else if (midi === note) {
        stable++;
        gap = 0;
      } else {
        note = midi;
        stable = 1;
        gap = 0;
      }
      return { note, stable };
    },
  };
}
