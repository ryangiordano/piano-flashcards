import { useCallback, useRef, useState } from "react";
import { Staff } from "./Staff";
import { Piano } from "./Piano";
import { nextRound, midiLabel, cardName, type ClefMode, type Round } from "./notes";
import { useMicPitch, type Heard, type ChordFrame } from "./useMicPitch";
import "./index.css";

const STABLE_FRAMES = 4;
const ADVANCE_DELAY_MS = 1500;
const CHORD_STABLE_FRAMES = 6;
const CHORD_WRONG_AFTER_MS = 1600;

export default function App() {
  const [mode, setMode] = useState<ClefMode>("treble");
  const [accidentals, setAccidentals] = useState(false);
  const [together, setTogether] = useState(false);
  const [round, setRound] = useState<Round>(() => nextRound("treble", false, false));
  const cards = round.cards;
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [got, setGot] = useState<string | null>(null);
  const gotTimer = useRef<number>(0);
  const advTimer = useRef<number>(0);
  const busy = useRef(false);
  const [hint, setHint] = useState(false);
  const [inline, setInline] = useState(true);
  const [primer, setPrimer] = useState(false);
  const primerTimer = useRef<number>(0);
  const [count, setCount] = useState(0);
  const roundRef = useRef(round);
  roundRef.current = round;
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const settings = useRef({ mode, accidentals, inline, together });
  settings.current = { mode, accidentals, inline, together };
  const chordStable = useRef(0);
  const rmsHist = useRef<number[]>([]);
  const soundStart = useRef<number | null>(null);
  const ignore = useRef<number | null>(null);
  const flagged = useRef<number | null>(null);
  const flashTimer = useRef<number>(0);

  const showMiss = () => {
    setGot(null);
    flashFor("bad");
    if (settings.current.inline) {
      setPrimer(true);
      window.clearTimeout(primerTimer.current);
      primerTimer.current = window.setTimeout(() => setPrimer(false), 3500);
    }
  };

  const succeed = (adv: () => void) => {
    setCount((c) => c + 1);
    setGot(roundRef.current.label);
    window.clearTimeout(gotTimer.current);
    gotTimer.current = window.setTimeout(() => setGot(null), 1500);
    flashFor("ok");
    busy.current = true;
    advTimer.current = window.setTimeout(adv, ADVANCE_DELAY_MS);
  };

  const flashFor = (kind: "ok" | "bad") => {
    setFlash(kind);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 300);
  };

  const advance = useCallback(() => {
    const s = settings.current;
    const next = nextRound(s.mode, s.accidentals, s.together, roundRef.current);
    window.clearTimeout(advTimer.current);
    busy.current = false;
    chordStable.current = 0;
    soundStart.current = null;
    rmsHist.current = [];
    setRound(next);
    window.clearTimeout(primerTimer.current);
    setPrimer(false);
  }, []);

  const onFrame = useCallback(
    (heard: Heard | null) => {
      if (!heard) {
        ignore.current = null;
        flagged.current = null;
        return;
      }
      if (busy.current) return;
      if (heard.stableFrames < STABLE_FRAMES) return;
      if (heard.midi === ignore.current) return;
      ignore.current = null;
      if (heard.midi === cardsRef.current[0].midi) {
        ignore.current = heard.midi;
        flagged.current = null;
        succeed(advance);
      } else if (heard.midi !== flagged.current) {
        flagged.current = heard.midi;
        showMiss();
      }
    },
    [advance],
  );

  const onChord = useCallback(
    (frame: ChordFrame | null) => {
      if (busy.current) return;
      if (!frame) {
        chordStable.current = 0;
        soundStart.current = null;
        rmsHist.current = [];
        return;
      }
      const hist = rmsHist.current;
      const recentMin = hist.length ? Math.min(...hist) : frame.rms;
      hist.push(frame.rms);
      if (hist.length > 24) hist.shift();
      if (soundStart.current === null && frame.rms > 0.006 && frame.rms > recentMin * 1.4) {
        soundStart.current = performance.now();
      }
      if (frame.present.every(Boolean)) {
        chordStable.current++;
        if (chordStable.current >= CHORD_STABLE_FRAMES) {
          chordStable.current = 0;
          soundStart.current = null;
          succeed(advance);
        }
        return;
      }
      chordStable.current = 0;
      if (soundStart.current !== null && performance.now() - soundStart.current > CHORD_WRONG_AFTER_MS) {
        soundStart.current = null;
        showMiss();
      }
    },
    [advance],
  );

  const getTargets = useCallback(
    () => (settings.current.mode === "both" && settings.current.together ? cardsRef.current.map((c) => c.midi) : null),
    [],
  );

  const { listening, error, heardMidi, chordHeard, debug, start, stop } = useMicPitch(onFrame, onChord, getTargets);

  const reset = (m: ClefMode, a: boolean, t: boolean = together) => {
    window.clearTimeout(advTimer.current);
    busy.current = false;
    chordStable.current = 0;
    soundStart.current = null;
    setMode(m);
    setAccidentals(a);
    setTogether(t);
    setRound(nextRound(m, a, t));
  };

  return (
    <div className={`app ${flash ?? ""}`}>
      {!listening ? (
        <button className="mic-enable" onClick={start}>
          <span aria-hidden>🎤</span> Enable microphone
        </button>
      ) : (
        <button className="mic-on" onClick={stop}>
          <span className="dot" /> Mic on · tap to stop
        </button>
      )}

      <header>
        <div className="seg">
          {(["treble", "bass", "both"] as ClefMode[]).map((m) => (
            <button key={m} className={m === mode ? "on" : ""} onClick={() => reset(m, accidentals)}>
              {m}
            </button>
          ))}
        </div>
        <label>
          <input type="checkbox" checked={accidentals} onChange={(e) => reset(mode, e.target.checked)} />
          sharps / flats
        </label>
        {mode === "both" && (
          <label>
            <input type="checkbox" checked={together} onChange={(e) => reset(mode, accidentals, e.target.checked)} />
            hands together
          </label>
        )}
        <label>
          <input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} />
          hint
        </label>
        <label>
          <input type="checkbox" checked={inline} onChange={(e) => setInline(e.target.checked)} />
          inline hints
        </label>
      </header>

      <Staff cards={cards} grand={mode === "both"} labels={primer} tint={flash === "ok" ? "#16a34a" : flash === "bad" ? "#dc2626" : "#111"} />

      <div className={`primer ${primer ? "show" : ""}`}>
        {!primer && got && <strong className="got">{got}</strong>}
      </div>

      {(hint || inline) && (
        <div style={{ visibility: hint || primer ? "visible" : "hidden" }}>
          <Piano highlight={cards.map((c) => c.midi)} color="#2563eb" />
        </div>
      )}

      <div className="status">
        <div>
          Heard:{" "}
          {mode === "both" && together
            ? chordHeard
              ? cards.map((c, i) => `${cardName(c)} ${chordHeard[i] ? "✓" : "✗"}`).join("  ")
              : "—"
            : heardMidi === null
              ? "—"
              : midiLabel(heardMidi)}
        </div>
        <div>Correct: {count}</div>
      </div>

      <div className="controls">
        <button onClick={advance}>Skip</button>
      </div>
      {debug && <p className="dbg">{debug}</p>}
      {error && (
        <p className="err">
          {/denied|notallowed|permission/i.test(error)
            ? "Microphone is blocked. In Safari tap the aA button → Website Settings → Microphone → Allow, then reload."
            : error}
        </p>
      )}
    </div>
  );
}
