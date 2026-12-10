# M6 — Animation layer

## Goal
More delight in the UI (entrances, springs, achievement pop-ups, layout shifts) without a rewrite. Pick one library, use it where it beats hand-written CSS, and keep what already works.

## Research summary (Dec 2026, from web search; sizes are unverified, measure them in step 1)
| Option | Fit | Notes |
|---|---|---|
| **Motion** (`motion/react`, formerly Framer Motion) | UI components: enter/exit, springs, gestures, layout animation, `AnimatePresence` | The common default for React UI. Supports a slim `LazyMotion` + `domAnimation` build. [Motion vs GSAP](https://motion.dev/docs/gsap-vs-motion) |
| **GSAP** | Long, sequenced timelines | Imperative, not React-shaped. Check the current license terms before adopting. |
| **react-spring** | Physics-driven interaction | Smaller community; overlaps with Motion's springs. |
| **canvas-confetti / tsParticles** | One-shot confetti / ambient particles | Our burst is custom, tuned (no gravity, combo-scaled ring) and small; neither library gives that look for free. |
| **Lottie** | Designer-made illustrations | Needs asset authoring; maybe later for achievement badge art. |

## Decision (proposed)
- **Adopt Motion** for React-owned UI: achievement toasts, trophy panel, score bump, hint chips, sidebar open/close, card enter/exit.
- **Keep** the custom canvas particle system (`drill/celebration`) and the VexFlow notehead CSS animations unless Motion makes one clearly simpler. Don't migrate for its own sake.
- **Skip** GSAP / react-spring / confetti libraries. Revisit only if a concrete effect needs them.

## Steps
1. **Spike and measure.** Add `motion`, build with `LazyMotion` + `domAnimation`, record the gzipped bundle delta in `docs/progress.md`. Abort and keep CSS if it costs more than ~30 kB gz.
2. **Shared motion tokens.** `src/features/motion/` (new, a leaf feature): spring presets, durations, `prefers-reduced-motion` handling, a `MotionRoot` that wraps `LazyMotion`. Features import tokens from here, never raw numbers.
3. **Migrate small, visible pieces first:** score bump, hint chips (in/out), sidebar labels. Each migration must keep its existing test or add one.
4. **New effects built on Motion:** achievement toast (M7), streak milestone banner at combo 5/10, card enter/exit.
5. **Reduced motion.** Respect `prefers-reduced-motion`: disable particles' count scaling and replace springs with fades.

## Out of scope
Rewriting the particle system; page transitions (single page); sound design beyond piano samples.

## Done when
Motion is in, bundle delta recorded, three components migrated with tests green, reduced-motion path works, no regression to the combo burst.
