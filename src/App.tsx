import { useCallback, useRef, useState } from "react";
import { Staff } from "./Staff";
import { Piano } from "./Piano";
import { nextCard, midiLabel, type ClefMode, type Card } from "./notes";
import { useMicPitch, type Heard } from "./useMicPitch";
import "./index.css";

const STABLE_FRAMES = 4;

export default function App() {
  const [mode, setMode] = useState<ClefMode>("treble");
  const [accidentals, setAccidentals] = useState(false);
  const [card, setCard] = useState<Card>(() => nextCard("treble", false));
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [misses, setMisses] = useState(0);
  const [hint, setHint] = useState(false);
  const [count, setCount] = useState(0);
  const cardRef = useRef(card);
  cardRef.current = card;
  const settings = useRef({ mode, accidentals });
  settings.current = { mode, accidentals };
  const ignore = useRef<number | null>(null);
  const flagged = useRef<number | null>(null);
  const flashTimer = useRef<number>(0);

  const flashFor = (kind: "ok" | "bad") => {
    setFlash(kind);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 300);
  };

  const advance = useCallback(() => {
    const next = nextCard(settings.current.mode, settings.current.accidentals, cardRef.current.midi);
    setCard(next);
  }, []);

  const onFrame = useCallback(
    (heard: Heard | null) => {
      if (!heard) {
        ignore.current = null;
        flagged.current = null;
        return;
      }
      if (heard.stableFrames < STABLE_FRAMES) return;
      if (heard.midi === ignore.current) return;
      ignore.current = null;
      if (heard.midi === cardRef.current.midi) {
        ignore.current = heard.midi;
        flagged.current = null;
        setCount((c) => c + 1);
        flashFor("ok");
        advance();
      } else if (heard.midi !== flagged.current) {
        flagged.current = heard.midi;
        setMisses((c) => c + 1);
        flashFor("bad");
      }
    },
    [advance],
  );

  const { listening, error, heardMidi, start, stop } = useMicPitch(onFrame);

  const reset = (m: ClefMode, a: boolean) => {
    setMode(m);
    setAccidentals(a);
    setCard(nextCard(m, a));
  };

  return (
    <div className={`app ${flash ?? ""}`}>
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
        <label>
          <input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} />
          hint
        </label>
      </header>

      <Staff card={card} grand={mode === "both"} tint={flash === "ok" ? "#16a34a" : flash === "bad" ? "#dc2626" : "#111"} />

      {hint && <Piano highlight={card.midi} color="#2563eb" />}

      <div className="status">
        <div>Heard: {heardMidi === null ? "—" : midiLabel(heardMidi)}</div>
        <div>Correct: {count}</div>
        <div>Missed: {misses}</div>
      </div>

      <div className="controls">
        <button className="primary" onClick={listening ? stop : start}>
          {listening ? "Stop listening" : "Start listening"}
        </button>
        <button onClick={advance}>Skip</button>
      </div>
      {error && <p className="err">{error}</p>}
    </div>
  );
}
