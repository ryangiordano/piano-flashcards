# M7 — Achievement system

## Goal
Reward practice over time: milestones that persist across sessions and pop up with a delightful animation (M6). Stays local-only: no accounts, no server.

## Design

### Events in, unlocks out
`useDrill` already knows when a note is correct or missed. Add one optional callback, `onEvent(event)`, emitting a small typed stream:
```ts
type DrillEvent =
  | { type: "correct"; midi: number; combo: number; ms: number; instrument: string; mode: ClefMode; accidentals: boolean }
  | { type: "miss"; target: number; played: number }
  | { type: "skip" };
```
`App.tsx` wires `drill.onEvent` to the achievements feature. Features never import each other (see FOA rule); `App` composes them.

### Feature layout
```
src/features/achievements/
  stats/            pure: Stats shape, reduce(stats, event) -> stats, versioned
  definitions/      pure: list of { id, title, blurb, icon, check(stats) -> boolean, progress?(stats) }
  store/            localStorage load/save (same guarded pattern as settings), schema version + per-field validation
  useAchievements.ts  applies events, returns { unlocked, newlyUnlocked, stats }
  AchievementToast.tsx / TrophyPanel.tsx  UI (Motion)
  index.ts
```
Definitions are data, so adding one is a new entry plus a test (open/closed).

### Stats to track (all small counters)
total correct, best combo, correct per midi note (map), correct per instrument, days practiced (ISO dates, capped list), current daily streak, fastest correct time, accidentals correct, per-clef correct.

### First set of achievements (placeholder, tune with the user)
- First note, 10 / 100 / 1000 correct
- Combo 5, combo 10 (the particle cap)
- Every natural in an octave; every accidental in an octave
- Every note on the treble staff; on the bass staff
- Leger line explorer: 10 correct notes above/below the staff
- 3-day / 7-day streak
- Ocarina: first note on the ocarina (after M8)
- Speed: 10 in a row under 2 s each

### UI
- Toast slides in from the top right when unlocked, with a small particle burst (reuses `Particles`), auto-dismisses.
- Trophy item in the sidebar opens a panel: locked (greyed, shows progress), unlocked (date).
- Combo stays session-only; achievements persist.

### Storage and safety
Key `piano-flashcards:achievements`, `{ version, stats, unlocked: { [id]: isoDate } }`. Corrupt or missing data resets only the bad field. Provide a "reset progress" button (with confirm) in the panel. Export/import as JSON is a possible later add so progress survives clearing Safari data.

## Tests
Reducer (each event type, boundaries like combo reset), each definition's `check` at threshold-1 / threshold, store round-trip and corrupt-data cases, `useAchievements` firing `newlyUnlocked` exactly once.

## Out of scope
Leaderboards, sync across devices, accounts.

## Done when
Events flow from drill, achievements unlock and persist across reload, toast and panel work on iPad, tests green.
