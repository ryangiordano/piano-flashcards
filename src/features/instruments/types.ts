import type { ComponentType } from "react";

export interface DetectorConfig {
  /** Window RMS below this is treated as silence. */
  minRms: number;
  /** Pitch-clarity needed at or below `highHz`. */
  clarityLow: number;
  /** Relaxed clarity for notes above `highHz`, where overtones are less clean. */
  clarityHigh: number;
  highHz: number;
  minHz: number;
  maxHz: number;
}

export interface HintMarks {
  target: number;
  played: number | null;
}

export interface HintProps {
  /** `null` means nothing is highlighted. */
  marks: HintMarks | null;
}

export interface Instrument {
  id: string;
  name: string;
  /** Playable MIDI range, inclusive. */
  range: { lo: number; hi: number };
  detector: DetectorConfig;
  Hint: ComponentType<HintProps>;
}
