import { pickWeighted, playableRange, type Range } from "./deal";
import type { Card, ClefMode } from "./notes";
import { MIDDLE_C } from "./notes";

export type ChordQuality = "maj" | "min";

interface Shape {
  label: string;
  intervals: readonly number[];
  /** Conventional spelling of the root for each pitch class (index 0 is C). */
  roots: readonly string[];
}

const SHAPES: Record<ChordQuality, Shape> = {
  maj: { label: "major", intervals: [0, 4, 7], roots: ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] },
  min: { label: "minor", intervals: [0, 3, 7], roots: ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"] },
};

export const CHORD_QUALITIES = Object.keys(SHAPES) as ChordQuality[];

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];

export interface ChordCard {
  /** Stable across octaves, so memory learns the chord and not where it was placed. */
  id: string;
  /** e.g. "D♭ major". */
  title: string;
  quality: ChordQuality;
  /** The chord's notes in the order they are played. */
  cards: Card[];
}

export const chordId = (pc: number, quality: ChordQuality) => `c:${pc}:${quality}`;

const accidentalSymbol = (acc: number) => (acc === 1 ? "♯" : acc === -1 ? "♭" : "");

function parseId(id: string): { pc: number; quality: ChordQuality } | null {
  const m = /^c:(\d{1,2}):([a-z]+)$/.exec(id);
  if (!m) return null;
  const pc = Number(m[1]);
  const quality = m[2] as ChordQuality;
  return pc < 12 && quality in SHAPES ? { pc, quality } : null;
}

function rootSpelling(pc: number, quality: ChordQuality) {
  const spelled = SHAPES[quality].roots[pc];
  const acc = spelled.length === 1 ? 0 : spelled[1] === "#" ? 1 : -1;
  return { letter: spelled[0], acc };
}

/** "D♭ major" for a chord id, or null when the id is not a chord. */
export function chordTitle(id: string): string | null {
  const parsed = parseId(id);
  if (!parsed) return null;
  const { letter, acc } = rootSpelling(parsed.pc, parsed.quality);
  return `${letter}${accidentalSymbol(acc)} ${SHAPES[parsed.quality].label}`;
}

/** Spells each chord tone on the next third up (root letter, +2, +4), so a flat root never gets a sharp third. */
export function makeChord(rootMidi: number, quality: ChordQuality, mode: ClefMode): ChordCard {
  const pc = ((rootMidi % 12) + 12) % 12;
  const root = rootSpelling(pc, quality);
  const rootIndex = LETTERS.indexOf(root.letter);
  const cards = SHAPES[quality].intervals.map((interval, i): Card => {
    const midi = rootMidi + interval;
    const letter = LETTERS[(rootIndex + i * 2) % 7];
    const tonePc = ((midi % 12) + 12) % 12;
    const acc = ((tonePc - NATURAL_PC[LETTERS.indexOf(letter)] + 18) % 12) - 6;
    const octave = Math.floor((midi - acc) / 12) - 1;
    const mark = acc === 1 ? "#" : acc === -1 ? "b" : "";
    return {
      midi,
      key: `${letter.toLowerCase()}${mark}/${octave}`,
      accidental: acc === 1 ? "#" : acc === -1 ? "b" : null,
      clef: mode === "both" ? (midi >= MIDDLE_C ? "treble" : "bass") : mode,
    };
  });
  return { id: chordId(pc, quality), title: chordTitle(chordId(pc, quality)) as string, quality, cards };
}

interface Placement {
  id: string;
  rootMidi: number;
  quality: ChordQuality;
}

/** Every place a chord's notes all fit in `range`, skipping chords with sharps or flats when `accidentals` is off. */
export function chordPlacements(range: Range, accidentals: boolean, mode: ClefMode = "both"): Placement[] {
  const placements: Placement[] = [];
  for (const quality of CHORD_QUALITIES) {
    const top = Math.max(...SHAPES[quality].intervals);
    for (let rootMidi = range.lo; rootMidi + top <= range.hi; rootMidi++) {
      const chord = makeChord(rootMidi, quality, mode);
      if (!accidentals && chord.cards.some((c) => c.accidental)) continue;
      placements.push({ id: chord.id, rootMidi, quality });
    }
  }
  return placements;
}

/**
 * Deals a chord: first which chord (weighted, never `prevId`), then which octave it sits in.
 * Falls back to the instrument's whole range when the clef holds no chord, or null if the instrument has none.
 */
export function nextChord(
  mode: ClefMode,
  accidentals: boolean,
  prevId: string | undefined,
  instrument: Range,
  random: () => number = Math.random,
  weight?: (id: string) => number,
): ChordCard | null {
  const usable = (placements: Placement[]) => placements.filter((p) => p.id !== prevId);
  let pool = usable(chordPlacements(playableRange(mode, instrument), accidentals, mode));
  if (pool.length === 0) pool = usable(chordPlacements(instrument, accidentals, mode));
  if (pool.length === 0) pool = chordPlacements(instrument, accidentals, mode);
  if (pool.length === 0) return null;

  const ids = [...new Set(pool.map((p) => p.id))];
  const index = pickWeighted(
    ids.map((_, i) => i),
    weight ? (i) => weight(ids[i]) : undefined,
    random,
  );
  const options = pool.filter((p) => p.id === ids[index]);
  const chosen = options[Math.floor(random() * options.length)];
  return makeChord(chosen.rootMidi, chosen.quality, mode);
}
