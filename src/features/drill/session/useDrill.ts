import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Instrument } from "../../instruments";
import type { Heard } from "../../listening";
import { loadSettings, saveSettings } from "../../settings";
import { makeCard, nextDeal, type Card, type ClefMode, type Deal, type Practice } from "../deck";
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
  | { type: "correct"; id: string; combo: number }
  | { type: "miss"; id: string; played: number }
  | { type: "skip" };

export interface DrillOptions {
  instrument: Instrument;
  /** Starts with the miss hints showing, for checking the visuals without a mic. */
  preview?: boolean;
  /** Called with the new combo whenever a correct note is heard, or when `celebrate` is called directly. */
  onCorrect?: (combo: number) => void;
  /** Every answer outcome, and `skip` whenever a card is abandoned without being answered. */
  onEvent?: (event: DrillEvent) => void;
  /** Relative chance of dealing each card (a MIDI number or a chord id); omit for an even deal. */
  weightOf?: (id: string) => number;
}

export function useDrill({ instrument, preview = false, onCorrect, onEvent, weightOf }: DrillOptions) {
  const range = instrument.range;
  const [saved] = useState(loadSettings);
  const [mode, setMode] = useState<ClefMode>(saved.mode);
  const [accidentals, setAccidentals] = useState(saved.accidentals);
  const [hints, setHints] = useState(saved.hints);
  const [practice, setPractice] = useState<Practice>(saved.practice);
  const [deal, setDeal] = useState<Deal>(() => nextDeal(saved.practice, saved.mode, saved.accidentals, undefined, range, Math.random, weightOf));
  const [step, setStep] = useState(0);
  /** Where in the deal the latest wrong note was played; the hint points here even though a miss restarts the chord. */
  const [missStep, setMissStep] = useState(0);
  const card = deal.cards[step];
  const [ghost, setGhost] = useState<Card | null>(() => (preview ? makeCard(62, "both") : null));
  const [hintShown, setHintShown] = useState(preview);
  const [flash, setFlash] = useState<Flash>(null);
  const [got, setGot] = useState<string | null>(null);
  const [popped, setPopped] = useState(false);
  const [combo, setCombo] = useState(0);

  const live = useRef({ mode, practice, accidentals, hints, deal, step, card, range, onCorrect, onEvent, weightOf, combo, instrument });
  useLayoutEffect(() => {
    live.current = { mode, practice, accidentals, hints, deal, step, card, range, onCorrect, onEvent, weightOf, combo, instrument };
  });

  const [matcher] = useState<Matcher>(() => createMatcher());
  const busy = useRef(false);
  const micMutedUntil = useRef(0);
  const timers = useRef({ advance: 0, flash: 0, got: 0, hint: 0 });

  useEffect(() => saveSettings({ mode, practice, accidentals, hints }), [mode, practice, accidentals, hints]);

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
    const { mode, practice, accidentals, deal, range, weightOf } = live.current;
    window.clearTimeout(timers.current.advance);
    window.clearTimeout(timers.current.hint);
    busy.current = false;
    setPopped(false);
    setDeal(nextDeal(practice, mode, accidentals, deal, range, Math.random, weightOf));
    setStep(0);
    setHintShown(false);
    setGhost(null);
  }, []);

  const resolve = useCallback(
    (event: MatchEvent) => {
      const { deal, step, hints, mode } = live.current;
      if (event.type === "correct") {
        if (step < deal.cards.length - 1) {
          const next = step + 1;
          live.current.step = next;
          live.current.card = deal.cards[next];
          setStep(next);
          setHintShown(false);
          setGhost(null);
          flashFor("ok");
          return;
        }
        micMutedUntil.current = performance.now() + FLOURISH_MUTE_MS;
        live.current.instrument.celebrate?.(deal.cards[0].midi, deal.quality);
        celebrate();
        live.current.onEvent?.({ type: "correct", id: deal.id, combo: live.current.combo });
        setGot(deal.title);
        window.clearTimeout(timers.current.got);
        timers.current.got = window.setTimeout(() => setGot(null), GOT_MS);
        flashFor("ok");
        busy.current = true;
        timers.current.advance = window.setTimeout(advance, ADVANCE_DELAY_MS);
        return;
      }

      live.current.onEvent?.({ type: "miss", id: deal.id, played: event.midi });
      live.current.combo = 0;
      setCombo(0);
      setGot(null);
      flashFor("bad");
      setMissStep(step);
      if (step > 0) {
        live.current.step = 0;
        live.current.card = deal.cards[0];
        setStep(0);
      }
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

  const reset = (nextMode: ClefMode, nextAccidentals: boolean, nextPractice: Practice = practice) => {
    live.current.onEvent?.({ type: "skip" });
    window.clearTimeout(timers.current.advance);
    busy.current = false;
    setPopped(false);
    setMode(nextMode);
    setAccidentals(nextAccidentals);
    setPractice(nextPractice);
    setDeal(nextDeal(nextPractice, nextMode, nextAccidentals, undefined, range, Math.random, live.current.weightOf));
    setStep(0);
    setHintShown(false);
    setGhost(null);
  };

  const clefsOn = { treble: mode !== "bass", bass: mode !== "treble" };

  const toggleClef = (clef: "treble" | "bass") => {
    const next = { ...clefsOn, [clef]: !clefsOn[clef] };
    if (!next.treble && !next.bass) return;
    reset(next.treble && next.bass ? "both" : next.treble ? "treble" : "bass", accidentals);
  };

  return {
    mode,
    practice,
    accidentals,
    hints,
    clefsOn,
    card,
    deal,
    step,
    missStep,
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
    togglePractice: () => reset(mode, accidentals, practice === "notes" ? "arpeggios" : "notes"),
    toggleHints: () => setHints((h) => !h),
  };
}

export type Drill = ReturnType<typeof useDrill>;
