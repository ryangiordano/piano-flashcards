import { isBlackKey, makeCard, MIDDLE_C, type Card, type ClefMode } from "./notes";

export interface Range {
  lo: number;
  hi: number;
}

/** Where each clef's notes live, before limiting to what an instrument can play. */
const CLEF_RANGES: Record<ClefMode, Range> = {
  treble: { lo: MIDDLE_C, hi: 96 },
  bass: { lo: 36, hi: MIDDLE_C },
  both: { lo: 36, hi: 96 },
};

export function playableRange(mode: ClefMode, instrument: Range): Range {
  const r = CLEF_RANGES[mode];
  return { lo: Math.max(r.lo, instrument.lo), hi: Math.min(r.hi, instrument.hi) };
}

export function candidates(range: Range, accidentals: boolean, prev?: number): number[] {
  const pool: number[] = [];
  for (let m = range.lo; m <= range.hi; m++) {
    if (m === prev) continue;
    if (!accidentals && isBlackKey(m)) continue;
    pool.push(m);
  }
  return pool;
}

/** Picks from `pool` with chance proportional to each note's weight; equal weights behave like a plain random pick. */
export function pickWeighted(pool: number[], weight: ((midi: number) => number) | undefined, random: () => number): number {
  if (!weight) return pool[Math.floor(random() * pool.length)];
  const weights = pool.map((m) => Math.max(0, weight(m)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pool[Math.floor(random() * pool.length)];
  let roll = random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Deals a random card in the clef's range, never repeating `prev`; `weight` makes some notes likelier.
 * If the instrument cannot play anything in that clef, falls back to the instrument's own range.
 */
export function nextCard(
  mode: ClefMode,
  accidentals: boolean,
  prev: number | undefined,
  instrument: Range,
  random: () => number = Math.random,
  weight?: (midi: number) => number,
): Card {
  let pool = candidates(playableRange(mode, instrument), accidentals, prev);
  if (pool.length === 0) pool = candidates(instrument, accidentals, prev);
  const midi = pickWeighted(pool, weight, random);
  return makeCard(midi, mode, random);
}
