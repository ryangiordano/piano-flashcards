import { piano } from "./piano";

export type { DetectorConfig, HintMarks, HintProps, Instrument } from "./types";

export const instruments = [piano];
export const defaultInstrument = piano;
export { audioContext, Keyboard, playClick, playNote, preloadPiano, onAudioInterrupted, allowRecording, releaseRecording, stopAll, unlockAudio, wakeAudio, type KeyMark } from "./piano";
export { BLACK_H, KEY_H } from "./piano";
