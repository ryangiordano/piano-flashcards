# Piano Flashcards — plan

Goal: fast sight-reading drill. Show a note on the staff, listen via mic, advance on the correct note. No accounts; only local preferences (and, from M7, local progress) are stored.

## Architecture

Vite + React + TS web app used in iPad/desktop browsers (not Expo: Expo Go can't stream mic audio and a dev build needs Xcode).

Code is organized as nested feature folders. Each feature owns its UI, logic, CSS and tests, and exposes a small public API through its `index.ts`. Other features import only from that index, never from a feature's internals. Sub-features live inside their parent.

```
src/
  App.tsx                       composes the features below
  features/
    instruments/                what is being played
      types.ts                  Instrument = { range, detector settings, Hint component }
      piano/                    piano range, detector settings, 88-key hint keyboard
    listening/                  microphone -> pitch
      pitch.ts                  pure: Hz -> MIDI, clarity gates, stabilizer
      useMicPitch.ts            Web Audio + pitchy
    drill/                      the flashcard drill
      deck/                     card spelling and dealing
      matching/                 heard frames -> correct / miss events
      session/                  useDrill: state, timers, hint flow
      staff/                    VexFlow notation, ghost note, animations
      celebration/              particle burst
    settings/                   saved preferences (clefs, sharps/flats, hints) in localStorage
    sidebar/                    left rail (mic, clef toggles, sharps/flats, hints, skip)
    score/                      sticky score card
```

Adding an instrument: create `features/instruments/<name>/` exporting an `Instrument` (playable range, detector settings, and a `Hint` component that draws the instrument's own diagram, e.g. an ocarina fingering chart), then register it in `instruments/index.ts`. Nothing outside `instruments/` needs to change except choosing which instrument is active.

## Tests

`npm test` (Vitest + jsdom + Testing Library). Pure logic (deck, matcher, pitch, keyboard layout) and the `useDrill` session hook are covered. Rendering (VexFlow SVG) and real microphone input are checked by hand.

## Milestones
- [x] M1 steel thread: clef toggles, accidentals, mic detection, random next card
- [x] M2 tuning on a real piano (high-note sensitivity, `?debug`)
- [x] M3 hints: ghost note + labels + piano keys on a miss
- [x] M4 UI: rail, score card, animations
- [x] M5 feature-module refactor + tests
- [x] Tappable piano keys with sampled sound
- [ ] M6 [animation layer](milestones/m6-animation.md)
- [ ] M7 [achievements](milestones/m7-achievements.md)
- [ ] M8 [ocarina module](milestones/m8-ocarina.md) (blocked on model + chart)
- [x] M13 [note memory & stats](milestones/m13-note-memory.md)
- [ ] M14 [arpeggio cards](milestones/m14-arpeggio-cards.md)
- [ ] M9+ see [roadmap](roadmap.md)
