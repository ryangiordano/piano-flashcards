# Roadmap — future iterations

Order is a suggestion; the milestones with plan files carry the detail.

| # | Milestone | Status | Notes |
|---|---|---|---|
| M6 | [Animation layer](milestones/m6-animation.md) | planned | Adopt Motion for UI; keep custom particles. Do first, achievements build on it. |
| M7 | [Achievements](milestones/m7-achievements.md) | planned | Local stats, toasts, trophy panel. |
| M8 | [Ocarina module](milestones/m8-ocarina.md) | blocked | Needs model and chart from the user. |
| M9 | Test mode | idea | Timed round, score and accuracy summary at the end; feeds achievements. |
| M10 | Interval / ear training | idea | App plays an interval, player plays it back. Reuses `synth.ts` and the matcher. |
| M11 | PWA install polish | idea | Home-screen icon, offline shell. Samples would need caching too. |
| M13 | [Note memory & stats](milestones/m13-note-memory.md) | in progress | Weighted dealing toward weak notes, stats panel, clear memory. |
| M14 | [Arpeggio cards](milestones/m14-arpeggio-cards.md) | in progress | Popular triads played one note after another; memory per chord. Simultaneous chords wait on polyphony. |
| M15 | [Sheet music player](milestones/m15-sheet-player.md) | in progress | Upload MusicXML, play with highlights, loop bars, speed. Branch `sheet-player`. |
| M12 | Interval-distance hint | idea | Draw the distance between played and target on the keyboard. |

## Cross-cutting rules
- New behavior ships with tests next to the code.
- Features are nested and colocated; share by hoisting to the lowest common ancestor.
- Settings and progress live in guarded localStorage with per-field validation.
- Do not break production: CI (`.github/workflows/ci.yml`) runs lint, type-check, tests and the build on every PR and push to `main`, and deploys `main` to Pages only if they pass. Run `npm run lint && npx tsc -b && npm test` locally first.
