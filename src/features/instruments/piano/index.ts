import type { Instrument } from "../types";
import { PianoHint } from "./PianoHint";
import { playFlourish } from "./synth";

export const piano: Instrument = {
  id: "piano",
  name: "Piano",
  range: { lo: 36, hi: 96 },
  detector: {
    minRms: 0.004,
    clarityLow: 0.9,
    clarityHigh: 0.8,
    highHz: 800,
    minHz: 50,
    maxHz: 2300,
  },
  Hint: PianoHint,
  celebrate: playFlourish,
};

export { Keyboard, type KeyMark } from "./Keyboard";
export { audioContext, playClick, playNote, preloadPiano, onAudioInterrupted, allowRecording, releaseRecording, stopAll, unlockAudio, wakeAudio } from "./synth";
export { BLACK_H, BLACK_W, KEY_H, KEY_W, layoutKeys } from "./layout";
