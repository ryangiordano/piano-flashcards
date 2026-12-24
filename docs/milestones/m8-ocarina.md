# M8 — Ocarina instrument module

## Status
Instrument identified: Awef 12-hole Alto C, one subhole per middle finger, A4-F6. Fingering table and diagram are built (`features/instruments/ocarina/`) and used by the sheet player (M15). C5 up follows the Pure Ocarinas Alto C chart; A4-B4 and C#5 still need checking on the instrument. The flashcard drill (mic detection, treble-only, picker) is not started.

## Goal
Play the same flashcard drill on a 12-hole ocarina. The fingering diagram replaces the piano strip as the hint. Gated on knowing the exact instrument.

## Blocked on (need from the user)
1. Exact model and key (e.g. 12-hole alto C or alto G, with or without subholes).
2. The fingering chart that came with the instrument, or a photo of it. Charts differ by maker and key, so we use theirs as the source of truth, not a web chart.

## What research says (verify against the user's own chart)
- Alto C 12-hole: roughly C5 to F6, plus A5/B5-style extension notes via the subholes on some models. Alto G: roughly G4 to C6. Sources disagree on written vs sounding octave. See [Pure Ocarinas: keys and ranges](https://pureocarinas.com/ocarina-keys-and-pitch-ranges) and [fingering system](https://pureocarinas.com/ocarina-fingering-system).
- Fingerings are not shared between keys, so the chart is per-model data.

## Design
```
src/features/instruments/ocarina/
  index.ts          Instrument: range, detector, Hint
  fingerings.ts     data: midi -> holes (12 booleans or half-covered), per model
  OcarinaHint.tsx   draws the ocarina, covered holes filled; target vs played overlay like the piano marks
  ocarina.css
  fingerings.test.ts
```
- **Data first.** `fingerings.ts` is a typed table. Tests assert: every note in `range` has a fingering, no two notes share one, and chromatic neighbours differ by at least one hole.
- **Hint:** show the target fingering (blue holes) and, on a miss, the played note's fingering (purple) side by side; labels float like the piano chips. Reuses `HintProps`.
- **Detector:** ocarina tone is near-sinusoidal, so clarity should be high. Start with `minHz` below the lowest note and `maxHz` above the highest, retune with `?debug`.
- **Clefs:** ocarina music is written in treble. Extend `Instrument` with `clefs: ClefMode[]` (piano: all, ocarina: treble only). The sidebar disables the bass toggle when not offered; the deal already clamps to `range`.
- **Instrument picker:** add `instrument` to settings (validated against known ids) and a small selector in the sidebar. `useDrill` already receives the instrument; this swaps it.
- **Tap-to-play:** ocarina has no keys to tap. Offer a "play the target" speaker button that uses the shared sampler/synth, so the player can hear the note.

## Steps
1. Get model and chart from the user; transcribe `fingerings.ts` and have the user eyeball a rendering against the printed chart.
2. Build `OcarinaHint` with static fingering rendering; wire `instruments/index.ts`.
3. Add `clefs` to `Instrument`, instrument selector, and per-instrument settings.
4. Tune the detector on the real ocarina with `?debug`.
5. Add ocarina achievements (M7).

## Done when
Selecting Ocarina deals notes in its range, the fingering hint matches the user's chart for every note, mic detection recognizes the notes reliably, and piano still works unchanged.
