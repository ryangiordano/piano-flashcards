# Progress

## Status
- [x] M1 steel thread
- [ ] M2 real-piano tuning
- [ ] M3 flashcard mode
- [ ] M4 test mode
- [ ] M5 PWA / MIDI

## Current state
- Hands-together chord mode (Both clef): common chord library (maj, min, dim, 7, maj7, m7; LH root + RH chord), detected by harmonic presence in an 8192-pt FFT (`src/chord.ts`, `src/chords.ts`). Synthetic tests: correct chords 100% accepted; known weak spot is a missing RH root or fifth (~50% rejected). Untested on a real piano.
- Inline hints (staff letter primer + keyboard) on a miss; 1.5s delay before next card; `?debug` shows live level/clarity.
- Builds and typechecks; pitch detector verified on synthetic harmonic tones C2-C7.
- Not yet tried with a real microphone and piano.

## Decisions & deviations
- Web app instead of Expo, to avoid Xcode/App Store. See plan.md.
- Dev server uses a self-signed HTTPS cert (`@vitejs/plugin-basic-ssl`) because iOS requires a secure context for the mic.

## Next steps
- Run `npm run dev`, open the https Network URL on the iPad, accept the cert warning, tap Start listening.
- Tune `MIN_RMS`, `MIN_CLARITY`, `STABLE_FRAMES` for the room.

## Open questions
- Does YIN/MPM octave-flip on C2-C3 on the actual piano?
