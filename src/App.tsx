import { useCallback, useRef, useState } from "react";
import { Staff } from "./Staff";
import { nextCard, midiLabel, type ClefMode, type Card } from "./notes";
import { useMicPitch, type Heard } from "./useMicPitch";
import "./index.css";

const STABLE_FRAMES = 4;

export default function App() {
  const [mode, setMode] = useState<ClefMode>("treble");
  const [accidentals, setAccidentals] = useState(false);
  const [card, setCard] = useState<Card>(() => nextCard("treble", false));
  const [flash, setFlash] = useState(false);
  const [count, setCount] = useState(0);
  const cardRef = useRef(card);
  cardRef.current = card;
  const settings = useRef({ mode, accidentals });
  settings.current = { mode, accidentals };
  const lock = useRef(false);

  const advance = useCallback(() => {
    const next = nextCard(settings.current.mode, settings.current.accidentals, cardRef.current.midi);
    setCard(next);
  }, []);

  const onFrame = useCallback(
    (heard: Heard | null) => {
      if (!heard) {
        lock.current = false;
        return;
      }
      if (lock.current) return;
      if (heard.midi === cardRef.current.midi && heard.stableFrames >= STABLE_FRAMES) {
        lock.current = true;
        setCount((c) => c + 1);
        setFlash(true);
        setTimeout(() => setFlash(false), 250);
        advance();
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
    <div className={`app ${flash ? "flash" : ""}`}>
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
      </header>

      <Staff card={card} grand={mode === "both"} tint={flash ? "#16a34a" : "#111"} />

      <div className="status">
        <div>Heard: {heardMidi === null ? "—" : midiLabel(heardMidi)}</div>
        <div>Correct: {count}</div>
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
