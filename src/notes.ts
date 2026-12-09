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

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const TOP_LINE = { treble: 5 * 7 + 3, bass: 3 * 7 + 5 };
const K_RANGE = { treble: [-11, 10], bass: [-2, 12] } as const;

export function staffLabels(clef: "treble" | "bass"): { k: number; letter: string }[] {
  const [lo, hi] = K_RANGE[clef];
  const out: { k: number; letter: string }[] = [];
  for (let k = lo; k <= hi; k++) {
    out.push({ k, letter: LETTERS[(((TOP_LINE[clef] - k) % 7) + 7) % 7] });
  }
  return out;
}

export function nextRound(mode: ClefMode, accidentals: boolean, together: boolean, prev?: Card[]): Card[] {
  if (mode !== "both" || !together) return [nextCard(mode, accidentals, prev?.[0]?.midi)];
  const pick = (lo: number, hi: number, avoid?: number) => {
    const pool: number[] = [];
    for (let m = lo; m <= hi; m++) {
      if (m === avoid) continue;
      if (!accidentals && BLACK.has(m % 12)) continue;
      pool.push(m);
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const treble = pick(60, 84, prev?.find((c) => c.clef === "treble")?.midi);
  const bass = pick(36, 59, prev?.find((c) => c.clef === "bass")?.midi);
  return [makeCard(treble, "treble"), makeCard(bass, "bass")];
}
