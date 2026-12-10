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

/** Counts consecutive frames that agree on the same note. */
export function createStabilizer() {
  let last: number | null = null;
  let stable = 0;
  return {
    push(midi: number | null): number {
      if (midi !== null && midi === last) stable++;
      else stable = midi === null ? 0 : 1;
      last = midi;
      return stable;
    },
  };
}
