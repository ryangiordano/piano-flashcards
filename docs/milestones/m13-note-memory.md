# M13 — Note memory, weighted dealing, stats

## Goal
Deal the notes the player misses more often, and show which notes those are. Stays local-only (localStorage), no accounts.

## Design

### Events out of the drill
`useDrill` gets two optional options, matching the event stream M7 specifies:
- `onEvent(event)` with `correct { id, combo }`, `miss { id, played }`, `skip` (a card was abandoned: skip button, clef or practice change). `id` is the MIDI number for a note or a chord id (see M14).
- `weightOf(id) => number`, used by the dealer to bias dealing. The deck knows nothing about memory; `App` composes the two features.

### Feature layout
```
src/features/storage/   guarded localStorage access shared by settings and memory (hoisted from settings)
src/features/memory/
  history.ts            pure: per-note window of recent outcomes, record(), weightFor(), noteStats(), trickiest()
  store.ts              load/save with per-field validation, key `piano-flashcards:note-memory`, versioned
  useNoteMemory.ts      applies drill events, exposes history, weightOf, clear
  StatsPanel.tsx        per-note miss-rate columns, trickiest list, two-step clear
```

### Model
- An outcome is recorded when a card ends in a correct note: **clean** if no wrong note was played on that card first, otherwise **missed**. A card that is skipped records nothing.
- Per note we keep the last `WINDOW` (10) outcomes, so old mistakes fade as the note is relearned.
- Weight = `1 + 4 * missRate` for a seen note, `UNSEEN_WEIGHT` (2) for a note with no history so coverage still grows. A mastered note keeps weight 1 and still appears.
- History keys are card ids: a MIDI number for a note, `c:<pitch class>:<quality>` for a chord (M14).

### UI
- Sidebar "Stats" item opens a panel: one column per natural note (plus any accidental with history), height = recent miss rate, tap a column for its numbers, a "trickiest notes" list as the text view, and a "Clear memory" button that needs a second tap to confirm.
- No chart library: HTML columns, single hue, one series so no legend.

## Out of scope
Cross-device sync, export/import (possible later, see the Safari storage note in progress), chord and arpeggio cards (separate milestone), lifetime counters (M7 owns those).

## Tests
History (window cap, clean vs missed, weights, unseen, trickiest ordering), store (round trip, corrupt data, blocked storage), `nextCard` weighting with a fake random, `useDrill` events, `useNoteMemory` (first-try vs retry, skip resets, persistence, clear), `StatsPanel` (empty state, selection, two-step clear).

## Done when
Missed notes show up measurably more often, memory survives reload, Clear gives a fresh deal, the panel renders on iPad, tests and lint green.
