import { piano } from "./piano";

export type { DetectorConfig, HintMarks, HintProps, Instrument } from "./types";

export const instruments = [piano];
export const defaultInstrument = piano;
export { audioContext, Keyboard, playClick, playNote, preloadPiano, stopAll, type KeyMark } from "./piano";
