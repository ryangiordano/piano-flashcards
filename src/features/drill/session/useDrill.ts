import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Instrument } from "../../instruments";
import type { Heard } from "../../listening";
import { loadSettings, saveSettings } from "../../settings";
import { cardName, makeCard, nextCard, type Card, type ClefMode } from "../deck";
import { createMatcher, type MatchEvent, type Matcher } from "../matching/matcher";

export const ADVANCE_DELAY_MS = 1500;
export const FLASH_MS = 300;
export const GOT_MS = 1500;
export const HINT_MS = 3500;
/** After an on-screen key sounds, the mic is ignored this long so it does not grade the speaker. */
export const MIC_MUTE_MS = 1600;
/** The flourish after a correct note is audible to the mic, so it is ignored until the next card appears. */
export const FLOURISH_MUTE_MS = ADVANCE_DELAY_MS;

export type Flash = "ok" | "bad" | null;

export type DrillEvent =
  | { type: "correct"; midi: number; combo: number }
  | { type: "miss"; target: number; played: number }
  | { type: "skip" };

export interface DrillOptions {
  instrument: Instrument;
  /** Starts with the miss hints showing, for checking the visuals without a mic. */
  preview?: boolean;
  /** Called with the new combo whenever a correct note is heard, or when `celebrate` is called directly. */
  onCorrect?: (combo: number) => void;
  /** Every answer outcome, and `skip` whenever a card is abandoned without being answered. */
  onEvent?: (event: DrillEvent) => void;
  /** Relative chance of dealing each note; omit for an even deal. */
  weightOf?: (midi: number) => number;
}

export function useDrill({ instrument, preview = false, onCorrect, onEvent, weightOf }: DrillOptions) {
  const range = instrument.range;
  const [saved] = useState(loadSettings);
  const [mode, setMode] = useState<ClefMode>(saved.mode);
  const [accidentals, setAccidentals] = useState(saved.accidentals);
  const [hints, setHints] = useState(saved.hints);
  const [card, setCard] = useState<Card>(() => nextCard(saved.mode, saved.accidentals, undefined, range, Math.random, weightOf));
  const [ghost, setGhost] = useState<Card | null>(() => (preview ? makeCard(62, "both") : null));
  const [hintShown, setHintShown] = useState(preview);
  const [flash, setFlash] = useState<Flash>(null);
  const [got, setGot] = useState<string | null>(null);
  const [popped, setPopped] = useState(false);
  const [combo, setCombo] = useState(0);

  const live = useRef({ mode, accidentals, hints, card, range, onCorrect, onEvent, weightOf, combo, instrument });
  useLayoutEffect(() => {
    live.current = { mode, accidentals, hints, card, range, onCorrect, onEvent, weightOf, combo, instrument };
  });

  const [matcher] = useState<Matcher>(() => createMatcher());
  const busy = useRef(false);
  const micMutedUntil = useRef(0);
  const timers = useRef({ advance: 0, flash: 0, got: 0, hint: 0 });

  useEffect(() => saveSettings({ mode, accidentals, hints }), [mode, accidentals, hints]);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach((id) => window.clearTimeout(id));
  }, []);

  const flashFor = (kind: "ok" | "bad") => {
    setFlash(kind);
    window.clearTimeout(timers.current.flash);
    timers.current.flash = window.setTimeout(() => setFlash(null), FLASH_MS);
  };

  const celebrate = useCallback(() => {
    const next = live.current.combo + 1;
    live.current.combo = next;
    setCombo(next);
    live.current.onCorrect?.(next);
    setPopped(true);
  }, []);

  const advance = useCallback(() => {
    const { mode, accidentals, card, range, weightOf } = live.current;
    window.clearTimeout(timers.current.advance);
    window.clearTimeout(timers.current.hint);
    busy.current = false;
    setPopped(false);
    setCard(nextCard(mode, accidentals, card.midi, range, Math.random, weightOf));
    setHintShown(false);
    setGhost(null);
  }, []);

  const resolve = useCallback(
    (event: MatchEvent) => {
      const { card, hints, mode } = live.current;
      if (event.type === "correct") {
        micMutedUntil.current = performance.now() + FLOURISH_MUTE_MS;
        live.current.instrument.celebrate?.(card.midi);
        celebrate();
        live.current.onEvent?.({ type: "correct", midi: card.midi, combo: live.current.combo });
        setGot(cardName(card));
        window.clearTimeout(timers.current.got);
        timers.current.got = window.setTimeout(() => setGot(null), GOT_MS);
        flashFor("ok");
        busy.current = true;
        timers.current.advance = window.setTimeout(advance, ADVANCE_DELAY_MS);
        return;
      }

      live.current.onEvent?.({ type: "miss", target: card.midi, played: event.midi });
      live.current.combo = 0;
      setCombo(0);
      setGot(null);
      flashFor("bad");
      if (hints) {
        setGhost(makeCard(event.midi, mode));
        setHintShown(true);
        window.clearTimeout(timers.current.hint);
        timers.current.hint = window.setTimeout(() => setHintShown(false), HINT_MS);
      }
    },
    [advance, celebrate],
  );

  const onHeard = useCallback(
    (heard: Heard | null) => {
      if (performance.now() < micMutedUntil.current) return;
      const event = matcher.frame(heard, live.current.card.midi, busy.current);
      if (event) resolve(event);
    },
    [matcher, resolve],
  );

  /** A key pressed on screen is exact, so it needs no listening or settling. */
  const onKey = useCallback(
    (midi: number) => {
      micMutedUntil.current = performance.now() + MIC_MUTE_MS;
      if (busy.current) return;
      resolve(midi === live.current.card.midi ? { type: "correct" } : { type: "miss", midi });
    },
    [resolve],
  );

  const skip = useCallback(() => {
    live.current.onEvent?.({ type: "skip" });
    advance();
  }, [advance]);

  const reset = (nextMode: ClefMode, nextAccidentals: boolean) => {
    live.current.onEvent?.({ type: "skip" });
    window.clearTimeout(timers.current.advance);
    busy.current = false;
    setPopped(false);
    setMode(nextMode);
    setAccidentals(nextAccidentals);
    setCard(nextCard(nextMode, nextAccidentals, undefined, range, Math.random, live.current.weightOf));
  };

  const clefsOn = { treble: mode !== "bass", bass: mode !== "treble" };

  const toggleClef = (clef: "treble" | "bass") => {
    const next = { ...clefsOn, [clef]: !clefsOn[clef] };
    if (!next.treble && !next.bass) return;
    reset(next.treble && next.bass ? "both" : next.treble ? "treble" : "bass", accidentals);
  };

  return {
    mode,
    accidentals,
    hints,
    clefsOn,
    card,
    ghost,
    hintShown,
    flash,
    got,
    popped,
    combo,
    onHeard,
    onKey,
    celebrate,
    skip,
    toggleClef,
    toggleAccidentals: () => reset(mode, !accidentals),
    toggleHints: () => setHints((h) => !h),
  };
}

export type Drill = ReturnType<typeof useDrill>;
