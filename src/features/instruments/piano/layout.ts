export const FIRST_MIDI = 21;
export const LAST_MIDI = 108;
export const KEY_W = 20;
export const KEY_H = 100;
export const BLACK_W = 12;
export const BLACK_H = 62;

const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);

export interface KeyRect {
  midi: number;
  x: number;
}

export interface KeyboardLayout {
  whites: KeyRect[];
  blacks: KeyRect[];
  width: number;
}

export function layoutKeys(): KeyboardLayout {
  const whites: KeyRect[] = [];
  const blacks: KeyRect[] = [];
  let whiteCount = 0;
  for (let midi = FIRST_MIDI; midi <= LAST_MIDI; midi++) {
    if (WHITE_PCS.has(midi % 12)) {
      whites.push({ midi, x: whiteCount * KEY_W });
      whiteCount++;
    } else {
      blacks.push({ midi, x: whiteCount * KEY_W - BLACK_W / 2 });
    }
  }
  return { whites, blacks, width: whiteCount * KEY_W };
}

/** Horizontal center of a key, in the keyboard's own units. */
export function keyCenter(layout: KeyboardLayout, midi: number): number | null {
  const white = layout.whites.find((k) => k.midi === midi);
  if (white) return white.x + KEY_W / 2;
  const black = layout.blacks.find((k) => k.midi === midi);
  return black ? black.x + BLACK_W / 2 : null;
}
