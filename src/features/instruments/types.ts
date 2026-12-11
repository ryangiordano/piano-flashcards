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
  targetLabel: string;
  played: number | null;
  playedLabel: string | null;
}

export interface HintProps {
  /** The notes involved in the latest miss. Kept after the hint fades so it can animate out. */
  marks: HintMarks | null;
  /** Whether the hint is currently showing. */
  visible: boolean;
  /** Called when the player presses a key on the on-screen instrument. The instrument also makes the sound. */
  onPlay?: (midi: number) => void;
}

export interface Instrument {
  id: string;
  name: string;
  /** Playable MIDI range, inclusive. */
  range: { lo: number; hi: number };
  detector: DetectorConfig;
  Hint: ComponentType<HintProps>;
  /** A short sound played when the player gets a note right. */
  celebrate?: (midi: number, quality?: "maj" | "min") => void;
}
