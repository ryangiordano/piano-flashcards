# Progress

## Status
- [x] M1 steel thread (mic pitch detection, random cards, clef modes, sharps/flats)
- [x] M2 first real-piano tuning pass (high-note sensitivity, `?debug` readout)
- [x] Hints: ghost note of what was played + piano keys (blue target, purple played)
- [x] UI redesign: left rail, sticky score card, always-visible piano
- [x] Feature-module refactor with tests (`npm test`, 156 tests)
- [x] Combo counter: correct notes in a row (resets on a miss); the explosion grows until combo 10
- [x] Settings (clefs, sharps/flats, hints) persist in localStorage; combo does not
- [x] Tappable piano keys (sampled grand piano via `smplr`, synth fallback)
- [ ] M6 animation layer, M7 achievements, M8 ocarina module (see `docs/roadmap.md`)
- [ ] Test mode (timing/score)
- [ ] PWA install polish

## Current state
- Code lives in nested feature folders under `src/features/` (see `docs/plan.md`).
- Web app (Vite + React + TS) deployed to GitHub Pages (`npm run deploy`), used in iPad Safari.
- Staff scales to its container; clef icons are rendered with VexFlow glyphs.
- `?preview` shows the miss hints without a mic; `?debug` shows live level/clarity.

## Decisions & deviations
- Web instead of Expo: Expo Go can't stream mic audio; a dev build needs Xcode.
- Chord / hands-together mode was built and removed: mic-only chord detection was too unreliable. Needs MIDI (not available in iOS Safari).
- Staff letter labels and row bands were built and removed as noise once the ghost note existed.

## Next steps
- M6: spike Motion, measure bundle delta, decide (see `docs/milestones/m6-animation.md`).
- M7: achievements on top of it.
- M8 waits on the ocarina model and fingering chart from the user.
- Tune thresholds on the real piano with `?debug`.

## Open questions
- Octave errors on the lowest notes?
- Ocarina model/key and chart (blocks M8).

## Notes
- Tappable piano: pressing an on-screen key sounds a synthesized note (`instruments/piano/synth.ts`) and is graded instantly via `useDrill.onKey`; the mic is ignored for `MIC_MUTE_MS` after a tap so it does not grade the speaker.
