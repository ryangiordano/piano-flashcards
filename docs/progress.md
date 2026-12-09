# Progress

## Status
- [x] M1 steel thread
- [ ] M2 real-piano tuning
- [ ] M3 flashcard mode
- [ ] M4 test mode
- [ ] M5 PWA / MIDI

## Current state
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
