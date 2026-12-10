import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Instrument } from "../../instruments";
import type { Heard } from "../../listening";
import { cardName, makeCard, nextCard, type Card, type ClefMode } from "../deck";
import { createMatcher, type Matcher } from "../matching/matcher";

export const ADVANCE_DELAY_MS = 1500;
export const FLASH_MS = 300;
export const GOT_MS = 1500;
export const HINT_MS = 3500;

export type Flash = "ok" | "bad" | null;

export interface DrillOptions {
  instrument: Instrument;
  /** Starts with the miss hints showing, for checking the visuals without a mic. */
  preview?: boolean;
  /** Called when a correct note is heard, or when `celebrate` is called directly. */
  onCorrect?: () => void;
}

export function useDrill({ instrument, preview = false, onCorrect }: DrillOptions) {
  const range = instrument.range;
  const [mode, setMode] = useState<ClefMode>("treble");
  const [accidentals, setAccidentals] = useState(false);
  const [hints, setHints] = useState(true);
  const [card, setCard] = useState<Card>(() => nextCard("treble", false, undefined, range));
  const [ghost, setGhost] = useState<Card | null>(() => (preview ? makeCard(62, "both") : null));
  const [hintShown, setHintShown] = useState(preview);
  const [flash, setFlash] = useState<Flash>(null);
  const [got, setGot] = useState<string | null>(null);
  const [popped, setPopped] = useState(false);
  const [count, setCount] = useState(0);

  const live = useRef({ mode, accidentals, hints, card, range, onCorrect });
  useLayoutEffect(() => {
    live.current = { mode, accidentals, hints, card, range, onCorrect };
  });

  const [matcher] = useState<Matcher>(() => createMatcher());
  const busy = useRef(false);
  const timers = useRef({ advance: 0, flash: 0, got: 0, hint: 0 });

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
    live.current.onCorrect?.();
    setPopped(true);
  }, []);

  const advance = useCallback(() => {
    const { mode, accidentals, card, range } = live.current;
    window.clearTimeout(timers.current.advance);
    window.clearTimeout(timers.current.hint);
    busy.current = false;
    setPopped(false);
    setCard(nextCard(mode, accidentals, card.midi, range));
    setHintShown(false);
    setGhost(null);
  }, []);

  const onHeard = useCallback(
    (heard: Heard | null) => {
      const { card, hints, mode } = live.current;
      const event = matcher.frame(heard, card.midi, busy.current);
      if (!event) return;

      if (event.type === "correct") {
        setCount((c) => c + 1);
        celebrate();
        setGot(cardName(card));
        window.clearTimeout(timers.current.got);
        timers.current.got = window.setTimeout(() => setGot(null), GOT_MS);
        flashFor("ok");
        busy.current = true;
        timers.current.advance = window.setTimeout(advance, ADVANCE_DELAY_MS);
        return;
      }

      setGot(null);
      flashFor("bad");
      if (hints) {
        setGhost(makeCard(event.midi, mode));
        setHintShown(true);
        window.clearTimeout(timers.current.hint);
        timers.current.hint = window.setTimeout(() => setHintShown(false), HINT_MS);
      }
    },
    [advance, celebrate, matcher],
  );

  const reset = (nextMode: ClefMode, nextAccidentals: boolean) => {
    window.clearTimeout(timers.current.advance);
    busy.current = false;
    setPopped(false);
    setMode(nextMode);
    setAccidentals(nextAccidentals);
    setCard(nextCard(nextMode, nextAccidentals, undefined, range));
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
    count,
    onHeard,
    celebrate,
    skip: advance,
    toggleClef,
    toggleAccidentals: () => reset(mode, !accidentals),
    toggleHints: () => setHints((h) => !h),
  };
}

export type Drill = ReturnType<typeof useDrill>;
