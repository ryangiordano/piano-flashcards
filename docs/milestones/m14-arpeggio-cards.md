# M14 — Arpeggio cards

## Goal
Practice popular chords by playing their notes one after another, using the existing single-note listening. True simultaneous chords stay a later step, once polyphony detection is feasible (see the chord discussion in `progress.md`).

## Decisions (from the user)
- **Sequence, not stacked.** The staff shows the chord's notes left to right in playing order. A stacked chord would teach playing them one at a time as if that passed, which is the wrong habit.
- **Name on success.** The chord's name appears in the existing green toast when the arpeggio is finished, the same as a single note's name. No setting for it.
- **A practice setting** in the sidebar: single notes or arpeggios, saved with the other settings.

## Design

### Chords are data, generated from a short curated list
`drill/deck/chords.ts`: qualities `maj` (0,4,7) and `min` (0,3,7), and a table of conventional root spellings (major: C D♭ D E♭ E F F♯ G A♭ A B♭ B; minor: C C♯ D E♭ E F F♯ G G♯ A B♭ B). Letter names are derived from the root (third = root letter + 2, fifth = +4), so every note is spelled correctly (D♭ F A♭, never D♭ E♯ A♭). More qualities (dominant 7th, diminished, sus) are new table entries.

A chord card is `{ id, title, quality, cards: Card[] }`. `id` is `c:<pitch class>:<quality>` and ignores octave, so memory learns "F♯ minor", while the octave is chosen at random from where the notes fit.

With sharps/flats off, only chords whose notes are all natural are dealt (C, F, G major; D, E, A minor).

### Deal, step, session
`useDrill` holds a `deal` (one note or one chord) and a `step`. The current target `card` is `deal.cards[step]`, so the matcher, hints, ghost note and keyboard marks work unchanged:
- A correct note before the last step advances `step` with a green flash, with no celebration.
- The last correct note celebrates, shows the title, plays the flourish and advances the deal as today.
- A wrong note is a miss: the combo resets, the hint points at the note that was missed, and the chord starts over from its first note (`missStep` keeps the hint's position after `step` resets).
- Combo counts finished chords, not single notes.

### Memory
History is keyed by string id: `"60"` for a note, `c:0:maj` for a chord. A chord is clean only if no wrong note was played anywhere in it. The stats panel keeps the note columns, and the trickiest list shows notes and chords.

### Staff
One staff row, notes spaced left to right, done notes green, the current note in the usual tint, upcoming notes grey. In grand-staff mode each note goes on its own clef, aligned with placeholder rests.

### Flourish
Minor chords get a minor-third flourish (root, minor third, fifth, octave) so it never contradicts the chord.

## Out of scope
Simultaneous chords, inversions, 7ths and other qualities, descending or broken patterns, chord progressions.

## Tests
Chord spelling and generation (every chord, accidentals off, range fit, no repeat), weighted deal, `useDrill` arpeggio flow (step, miss mid-chord, finish, switching practice), memory with chord ids and corrupt keys, settings round trip. Staff rendering is checked by eye.

## Done when
The setting persists, an arpeggio can be played through on the real piano with correct feedback at each step, missed chords come up more, tests and lint green.
