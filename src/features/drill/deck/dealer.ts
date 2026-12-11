import { nextChord, type ChordQuality } from "./chords";
import { nextCard, type Range } from "./deal";
import { cardName, type Card, type ClefMode } from "./notes";

export type Practice = "notes" | "arpeggios";

/** What is on the staff: one note, or the notes of a chord to be played in order. */
export interface Deal {
  /** Key for memory: the MIDI number of a single note, or a chord id. */
  id: string;
  /** Shown when the deal is finished. */
  title: string;
  /** Set for chords. */
  quality?: ChordQuality;
  cards: Card[];
}

/** Deals a note or an arpeggio depending on `practice`; arpeggios fall back to a note if the instrument fits no chord. */
export function nextDeal(
  practice: Practice,
  mode: ClefMode,
  accidentals: boolean,
  prev: Deal | undefined,
  instrument: Range,
  random: () => number = Math.random,
  weight?: (id: string) => number,
): Deal {
  if (practice === "arpeggios") {
    const chord = nextChord(mode, accidentals, prev?.id, instrument, random, weight);
    if (chord) return { id: chord.id, title: chord.title, quality: chord.quality, cards: chord.cards };
  }
  const card = nextCard(mode, accidentals, prev && prev.cards.length === 1 ? prev.cards[0].midi : undefined, instrument, random, weight && ((m) => weight(String(m))));
  return { id: String(card.midi), title: cardName(card), cards: [card] };
}
