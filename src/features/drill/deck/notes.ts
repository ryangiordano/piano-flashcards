export type ClefMode = "treble" | "bass" | "both";

export interface Card {
  midi: number;
  /** VexFlow key, e.g. "c#/4". */
  key: string;
  accidental: "#" | "b" | null;
  clef: "treble" | "bass";
}

const SHARP_NAMES = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];
const FLAT_NAMES = ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"];
const LABELS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const BLACK = new Set([1, 3, 6, 8, 10]);

export const MIDDLE_C = 60;

export function isBlackKey(midi: number): boolean {
  return BLACK.has(midi % 12);
}

export function midiLabel(midi: number): string {
  return `${LABELS[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Black keys are spelled sharp or flat at random. */
export function makeCard(midi: number, mode: ClefMode, random: () => number = Math.random): Card {
  const pc = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  const black = isBlackKey(midi);
  const flat = black && random() < 0.5;
  const name = (flat ? FLAT_NAMES : SHARP_NAMES)[pc];
  return {
    midi,
    key: `${name}/${octave}`,
    accidental: black ? (flat ? "b" : "#") : null,
    clef: mode === "both" ? (midi >= MIDDLE_C ? "treble" : "bass") : mode,
  };
}

export function cardName(card: Card): string {
  const [name, octave] = card.key.split("/");
  const acc = card.accidental === "#" ? "♯" : card.accidental === "b" ? "♭" : "";
  return `${name[0].toUpperCase()}${acc}${octave}`;
}
