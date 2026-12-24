# Progress

## Status
- [x] M1 steel thread (mic pitch detection, random cards, clef modes, sharps/flats)
- [x] M2 first real-piano tuning pass (high-note sensitivity, `?debug` readout)
- [x] Hints: ghost note of what was played + piano keys (blue target, purple played)
- [x] UI redesign: left rail, sticky score card, always-visible piano
- [x] Feature-module refactor with tests (`npm test`, 252 tests)
- [x] Combo counter: correct notes in a row (resets on a miss); the explosion grows until combo 10
- [x] Settings (clefs, sharps/flats, hints) persist in localStorage; combo does not
- [x] Tappable piano keys (sampled grand piano via `smplr`, synth fallback)
- [x] Correct-note flourish: rising major arpeggio of the played note (`piano/synth.ts`), deployed
- [x] M13 note memory, weighted dealing, stats panel, clear memory (built and tested, not yet deployed)
- [x] M14 arpeggio cards: popular major/minor triads played note by note, saved sidebar setting (built and tested; not yet tried on the real piano or deployed)
- [ ] M15 sheet music player: live; falling-notes view deployed (not yet tried on the iPad); ocarina play-along deployed (not yet tried on the iPad or checked against the ocarina); falling ocarina diagrams to revisit. See `docs/milestones/m15-sheet-player.md`
- [ ] M6 animation layer, M7 achievements, M8 ocarina flashcard drill (fingerings and diagram done) (see `docs/roadmap.md`)
- [ ] Test mode (timing/score)
- [ ] PWA install polish

## Current state
- Code lives in nested feature folders under `src/features/` (see `docs/plan.md`).
- Web app (Vite + React + TS) used in iPad Safari. GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check, tests and the build on PRs and pushes, and deploys `main` to GitHub Pages (Pages source is set to "GitHub Actions"). `npm run deploy` (the old `gh-pages` branch push) no longer updates the live site.
- Staff scales to its container; clef icons are rendered with VexFlow glyphs.
- `?preview` shows the miss hints without a mic; `?debug` shows live level/clarity.

## Decisions & deviations
- Arpeggios show notes in a row, not stacked: a stacked chord played one note at a time would teach the wrong habit. Simultaneous chords wait on polyphony. See `docs/milestones/m14-arpeggio-cards.md`.
- Mic is ignored for `FLOURISH_MUTE_MS` (= the advance delay) after a correct note so it cannot hear the flourish.
- M13 keeps its own recent-outcomes store; M7's lifetime counters stay separate. Both consume the drill `onEvent` stream. See `docs/milestones/m13-note-memory.md`.
- Web instead of Expo: Expo Go can't stream mic audio; a dev build needs Xcode.
- Chord / hands-together mode was built and removed: mic-only chord detection was too unreliable. Needs MIDI (not available in iOS Safari).
- Staff letter labels and row bands were built and removed as noise once the ghost note existed.

## Next steps
- Try the falling-notes view on the iPad (frame rate, screen recording).
- Sidebar cleanup.
- Try M13 on the real piano, tune `WINDOW` / `MISS_BOOST` / `UNSEEN_WEIGHT` in `features/memory/history.ts`, then deploy.
- Try M14 on the real piano: check the mic copes with the ring of the previous note between steps. Then more qualities (7ths, dim, sus) and, later, simultaneous chords once polyphony is feasible.
- M6: spike Motion, measure bundle delta, decide (see `docs/milestones/m6-animation.md`).
- M7: achievements on top of it.
- Check A4-B4 and C#5 fingerings on the ocarina with a tuner, or against its paper chart.
- Tune thresholds on the real piano with `?debug`.

## Open questions
- Octave errors on the lowest notes?
- Should ocarina playback sound in the shifted octave?

## Notes
- Tappable piano: pressing an on-screen key sounds a synthesized note (`instruments/piano/synth.ts`) and is graded instantly via `useDrill.onKey`; the mic is ignored for `MIC_MUTE_MS` after a tap so it does not grade the speaker.
