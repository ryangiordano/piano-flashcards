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

/**
 * Deals a random card in the clef's range, never repeating `prev`.
 * If the instrument cannot play anything in that clef, falls back to the instrument's own range.
 */
export function nextCard(
  mode: ClefMode,
  accidentals: boolean,
  prev: number | undefined,
  instrument: Range,
  random: () => number = Math.random,
): Card {
  let pool = candidates(playableRange(mode, instrument), accidentals, prev);
  if (pool.length === 0) pool = candidates(instrument, accidentals, prev);
  const midi = pool[Math.floor(random() * pool.length)];
  return makeCard(midi, mode, random);
}
