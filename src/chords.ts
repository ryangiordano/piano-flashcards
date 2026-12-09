import type { Card } from "./notes";

const LETTERS = "cdefgab";
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ACC: Record<number, Card["accidental"]> = { [-2]: "bb", [-1]: "b", 0: null, 1: "#", 2: "##" };

interface Quality {
  sym: string;
  weight: number;
  tones: [number, number][];
}

const MAJ: [number, number][] = [[0, 0], [4, 2], [7, 4]];
const MIN: [number, number][] = [[0, 0], [3, 2], [7, 4]];

export const QUALITIES: Quality[] = [
  { sym: "", weight: 4, tones: MAJ },
  { sym: "m", weight: 4, tones: MIN },
  { sym: "dim", weight: 1, tones: [[0, 0], [3, 2], [6, 4]] },
  { sym: "7", weight: 2, tones: [...MAJ, [10, 6]] },
  { sym: "maj7", weight: 1, tones: [...MAJ, [11, 6]] },
  { sym: "m7", weight: 1, tones: [...MIN, [10, 6]] },
];

const NATURAL_ROOTS = [
  { letter: 0, alt: 0, name: "C" },
  { letter: 1, alt: 0, name: "D" },
  { letter: 2, alt: 0, name: "E" },
  { letter: 3, alt: 0, name: "F" },
  { letter: 4, alt: 0, name: "G" },
  { letter: 5, alt: 0, name: "A" },
  { letter: 6, alt: 0, name: "B" },
];
const BLACK_ROOTS = [
  { letter: 1, alt: -1, name: "D\u266D" },
  { letter: 2, alt: -1, name: "E\u266D" },
  { letter: 3, alt: 1, name: "F\u266F" },
  { letter: 5, alt: -1, name: "A\u266D" },
  { letter: 6, alt: -1, name: "B\u266D" },
];

function spell(letterAbs: number, midi: number, clef: Card["clef"]): Card {
  const letter = letterAbs % 7;
  const octave = Math.floor(letterAbs / 7);
  const alt = midi - (12 * (octave + 1) + NATURAL[letter]);
  return { midi, key: `${LETTERS[letter]}/${octave}`, accidental: ACC[alt] ?? null, clef };
}

function pick<T>(items: T[], weight: (t: T) => number): T {
  const total = items.reduce((n, i) => n + weight(i), 0);
  let r = Math.random() * total;
  for (const i of items) {
    r -= weight(i);
    if (r <= 0) return i;
  }
  return items[items.length - 1];
}

export function buildChord(root: (typeof NATURAL_ROOTS)[number], q: Quality, bassOctave: 2 | 3): Card[] {
  const rhRoot = 12 * 5 + NATURAL[root.letter] + root.alt;
  const rhAbs = 4 * 7 + root.letter;
  const rh = q.tones.map(([semi, steps]) => spell(rhAbs + steps, rhRoot + semi, "treble"));
  const lhRoot = 12 * (bassOctave + 1) + NATURAL[root.letter] + root.alt;
  const lh = spell(bassOctave * 7 + root.letter, lhRoot, "bass");
  return [lh, ...rh];
}

export function nextChord(accidentals: boolean, prevLabel?: string): { cards: Card[]; label: string } {
  const roots = accidentals ? [...NATURAL_ROOTS, ...BLACK_ROOTS] : NATURAL_ROOTS;
  for (;;) {
    const root = roots[Math.floor(Math.random() * roots.length)];
    const q = pick(QUALITIES, (x) => x.weight);
    const label = root.name + q.sym;
    if (label === prevLabel) continue;
    const bassOctave = Math.random() < 0.5 ? 2 : 3;
    return { cards: buildChord(root, q, bassOctave), label };
  }
}
