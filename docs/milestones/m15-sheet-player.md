# M15 — Sheet music player (v0)

Goal: replace MuseScore's mouse-first UI for practice. Upload a MusicXML score, watch it play with the notes highlighted on the score and the keyboard, and loop a passage at a chosen speed until you can match it. **No mic or correctness checking** — that is a separate problem.

## Status (branch `sheet-player`)

Live on `main` / GitHub Pages and working on the iPad (sound, smooth cursor). Gestures: quick tap on the score moves the cursor to the nearest note (lights its keys; playback continues from there); long press (550 ms, filling ring) on a bar picks loop start, a second long press picks the end.

iPad audio notes: Play unlocks audio inside the tap (silent buffer + `navigator.audioSession.type = "playback"` + silent media element) so silent mode doesn't mute it; any tap on the player wakes the AudioContext; playback shows as paused if the system suspends audio. Verified in headless Chrome; the iPad fixes were confirmed by Ryan.

### Done
- **Router** (`react-router` v8, `src/router.tsx`): `#/` flashcards (old `App.tsx` moved to `src/pages/Flashcards.tsx`), `#/sheets` library, `#/sheets/:id` player (lazy-loaded so OSMD doesn't bloat the flashcards bundle). Hash routes because GitHub Pages has no rewrite to index.html. Sidebar has a "Sheet music" link.
- **Library** (`features/sheet/library/`): upload `.mxl` / `.musicxml` / `.xml`, saved in IndexedDB (`store.ts`, 10 MB cap, files and metadata in separate object stores), listed most-recently-opened first, two-tap delete. Per-score settings (speed, loop, muted staves, count-in) are saved and validated per field. Tested with `fake-indexeddb`.
- **Timeline** (`features/sheet/timeline/`): `read.ts` walks OSMD's cursor in playing order (repeats unrolled) and records notes (ties merged, grace notes and rests skipped), staff, tempo and the cursor's on-screen position per step; `timeline.ts` (pure, tested) turns that into seconds, bars, notes sounding at each step, and loop bar ranges. Also reads measure bounding boxes for tap hit-testing.
- **Playback** (`features/sheet/playback/`): `schedule.ts` (pure, tested) books steps ahead on the AudioContext clock, wraps loops keeping full bar length, count-in clicks. `usePlayback.ts` runs it (25 ms scheduler, 200 ms lookahead) and drives the highlight from `requestAnimationFrame` on the same clock. Restarts on loop/speed change, stops on pause/leave, screen wake lock while playing.
- **Player UI** (`features/sheet/player/`): OSMD render with our own highlight bar (OSMD cursor hidden), auto-scroll, tap a bar then another to loop (shaded), Clear, speed −/+ (25–150%, shows ♩ =), count-in toggle, per-staff sound toggle ("Right hand" / "Left hand" on 2-staff scores; muted staves are still lit so you can play them yourself), 88-key keyboard lighting sounding notes by staff colour; tapping keys plays them.
- **Shared synth** (`instruments/piano/synth.ts`): `playNote` now takes `at` (absolute audio time) and `duration`; added `audioContext()`, `stopAll()`, `playClick()`; re-exported from `features/instruments`.

### Layout (v0.2)
The sheet pages use the flashcards' left rail (`features/sidebar/Rail.tsx`, wrapped by `features/sheet/Shell.tsx`) instead of a top header and a control bar: Flashcards / Library links, then the player's tools (Play, Restart, Loop, Speed popover, Count-in, per-hand sound). Score sits in a white rounded card like the flashcards stage. Icons are `lucide-react`; the speed popover is `@radix-ui/react-popover` with the app's own CSS. Loop shading is anchored to the staff lines (`readMeasureBoxes`), so every bar has the same height regardless of the notes. The flashcards' `Sidebar` is now built on the same `Rail` parts with lucide icons (clef drawings kept, smaller), and its combo readout lives in the corner of the stage card instead of floating over the keyboard, which now spans the full width. There is deliberately no floating chip for the loop: the shaded bars and the active Loop item in the rail show it.

### Key guide (v0.3)
Rail toggle "Key guide" (saved per piece, off by default): each key fills from the top over one beat before its next note (`playback/guide.ts`, tested), colored by staff; full = play it now. The frame loop looks ahead with the pure scheduler (`advance` from the live cursor), so fills cross loop wraps and run during the count-in. Fill bars are sized directly in the DOM each frame (Keyboard `fills` ref). Ideas: fade the guide a little each loop pass; guide only one hand.

### Falling notes view (v0.4)
A second view of the player, toggled from the rail and saved per piece (`features/sheet/falling/`): notes fall onto an 88-key keyboard over a starfield, blue for the right hand and green for the left, black-key notes thinner and darker, bar length = hold time, with lit keys and sparks. No scoring, so it can be screen-recorded as is. It is one WebGL2 canvas laid over the score, which stays mounted because the timeline is read from its layout. It shares playback, loop, speed, count-in and hand muting; loops are still picked on the sheet view. An optional white one-line staff (`falling/staff/`, a second OSMD render) scrolls across the top third, off by default. `scene.ts`, `animation.ts` and `staff/scroll.ts` are pure and tested; the shaders are checked by eye.

### Ocarina play-along (v0.5)
An instrument dropdown in the rail (saved once for the library). On Ocarina, the keyboard is replaced by the current and next fingering for a 12-hole Alto C, ringing the holes that change. It follows the top note of the top staff, shifted by whole octaves to fit A4-F6 (`features/sheet/ocarina/`, `features/instruments/ocarina/`). Audio is not shifted. The key guide and falling notes are piano only.

## Next steps (in order)
1. Try longer real scores (repeats, voltas, multi-page). Check, and fix if wrong:
   - **Highlight position**: spots come from the OSMD cursor element's bounding rect relative to the scroll container. Confirm they line up after scrolling and after rotating the iPad (re-layout on width change).
   - **Measure tap boxes**: `readMeasureBoxes` assumes 10 px per OSMD unit × zoom plus the SVG's offset. Confirm taps land on the right bar on multi-system pages.
   - Repeats / voltas: loops pick the first pass of the tapped bars.
2. Clean up lint warnings (`npm run lint`): refs read during render in `usePlayback.ts` / `ScoreView.tsx` (move the `live`/`callbacks` ref writes into an effect or `useLayoutEffect`), `exhaustive-deps` on the restart effect in `usePlayback.ts`, and move `staffName` / `spanFor` out of `PlayerPage.tsx` into a non-component file (add a small test).
3. iPad Safari: audio unlocks on the Play tap; check samples load before first play (synth fallback otherwise); check wake lock.
4. Update `docs/progress.md` and `docs/roadmap.md`, then PR → CI → merge to `main` (CI deploys Pages).

## Ideas after v0
Upcoming-notes preview on the keyboard, drag-to-select bars, per-loop practice counter, zoom control, rename pieces, follow tempo changes in the count-in.
