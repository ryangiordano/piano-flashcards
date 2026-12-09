# Piano Flashcards — plan

Goal: fast sight-reading drill. Show a note on the staff, listen via mic, advance on the correct note. No accounts, no persistence.

## Architecture
- Web app (Vite + React + TS), used on iPad/iPhone Safari (optionally "Add to Home Screen"). Chosen over Expo because Expo Go cannot stream mic PCM and a dev build needs Xcode; Safari's `getUserMedia` needs neither.
- Pitch: Web Audio `AnalyserNode` (4096 window) -> `pitchy` (McLeod) -> MIDI number. A note counts after 4 stable frames above an RMS and clarity threshold.
- Notation: `vexflow` SVG. Treble or bass staff, or grand staff for "both".
- Range: C2-C7 (MIDI 36-96). Treble = C4-C7, bass = C2-C4, both = full range.
- Sharps/flats: black keys, randomly spelled sharp or flat; matching is by MIDI number so enharmonics are equal.

## Milestones
- [x] M1 steel thread: clef modes, accidentals toggle, mic detection, random next card
- [ ] M2 tuning on a real piano (thresholds, low-octave errors, latency)
- [ ] M3 flashcard mode: per-card correct/miss, shuffled deck without repeats
- [ ] M4 test mode: timing and score
- [ ] M5 PWA install polish; optional MIDI input
