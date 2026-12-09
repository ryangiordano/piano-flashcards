export type ClefMode = "treble" | "bass" | "both";

export interface Card {
  midi: number;
  key: string;
  accidental: "#" | "b" | null;
  clef: "treble" | "bass";
}

const SHARP_NAMES = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];
const FLAT_NAMES = ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"];
const BLACK = new Set([1, 3, 6, 8, 10]);

const RANGES: Record<ClefMode, [number, number]> = {
  treble: [60, 96],
  bass: [36, 60],
  both: [36, 96],
};

export const NOTE_LABELS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiLabel(midi: number): string {
  return `${NOTE_LABELS[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function makeCard(midi: number, mode: ClefMode): Card {
  const pc = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  const black = BLACK.has(pc);
  const flat = black && Math.random() < 0.5;
  const name = (flat ? FLAT_NAMES : SHARP_NAMES)[pc];
  return {
    midi,
    key: `${name}/${octave}`,
    accidental: black ? (flat ? "b" : "#") : null,
    clef: mode === "both" ? (midi >= 60 ? "treble" : "bass") : mode,
  };
}

export function nextCard(mode: ClefMode, useAccidentals: boolean, prev?: number): Card {
  const [lo, hi] = RANGES[mode];
  const pool: number[] = [];
  for (let m = lo; m <= hi; m++) {
    if (m === prev) continue;
    if (!useAccidentals && BLACK.has(m % 12)) continue;
    pool.push(m);
  }
  const midi = pool[Math.floor(Math.random() * pool.length)];
  return makeCard(midi, mode);
}

export function cardName(card: Card): string {
  const [name, octave] = card.key.split("/");
  const letter = name[0].toUpperCase();
  const acc = card.accidental === "#" ? "\u266F" : card.accidental === "b" ? "\u266D" : "";
  return `${letter}${acc}${octave}`;
}

export const PRIMER = {
  treble: { lines: ["F", "D", "B", "G", "E"], spaces: ["E", "C", "A", "F"], text: "Lines: Every Good Boy Does Fine \u00B7 Spaces: F A C E" },
  bass: { lines: ["A", "F", "D", "B", "G"], spaces: ["G", "E", "C", "A"], text: "Lines: Good Boys Do Fine Always \u00B7 Spaces: All Cows Eat Grass" },
};
