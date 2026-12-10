import { useCallback, useRef, useState } from "react";
import { Staff } from "./Staff";
import { Piano, type KeyMark } from "./Piano";
import { ClefIcon } from "./ClefIcon";
import { Particles, type ParticleHandle } from "./Particles";
import { nextCard, makeCard, midiLabel, cardName, type ClefMode, type Card } from "./notes";
import { useMicPitch, type Heard } from "./useMicPitch";
import "./index.css";

const STABLE_FRAMES = 4;
const ADVANCE_DELAY_MS = 1500;

export default function App() {
  const [mode, setMode] = useState<ClefMode>("treble");
  const [accidentals, setAccidentals] = useState(false);
  const [card, setCard] = useState<Card>(() => nextCard("treble", false));
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [got, setGot] = useState<string | null>(null);
  const gotTimer = useRef<number>(0);
  const advTimer = useRef<number>(0);
  const busy = useRef(false);
  const [menu, setMenu] = useState(false);
  const [popped, setPopped] = useState(false);
  const particles = useRef<ParticleHandle>(null);
  const [inline, setInline] = useState(true);
  const preview = new URLSearchParams(location.search).has("preview");
  const [primer, setPrimer] = useState(preview);
  const [ghost, setGhost] = useState<Card | null>(() => (preview ? makeCard(62, "both") : null));
  const primerTimer = useRef<number>(0);
  const [count, setCount] = useState(0);
  const cardRef = useRef(card);
  cardRef.current = card;
  const settings = useRef({ mode, accidentals, inline });
  settings.current = { mode, accidentals, inline };
  const ignore = useRef<number | null>(null);
  const flagged = useRef<number | null>(null);
  const flashTimer = useRef<number>(0);

  const celebrate = () => {
    const r = document.querySelector(".note-main")?.getBoundingClientRect();
    if (r) particles.current?.burst(r.left + r.width / 2, r.top + r.height / 2);
    setPopped(true);
  };

  const flashFor = (kind: "ok" | "bad") => {
    setFlash(kind);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 300);
  };

  const advance = useCallback(() => {
    const next = nextCard(settings.current.mode, settings.current.accidentals, cardRef.current.midi);
    window.clearTimeout(advTimer.current);
    busy.current = false;
    setPopped(false);
    setCard(next);
    window.clearTimeout(primerTimer.current);
    setPrimer(false);
    setGhost(null);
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
      if (heard.midi === cardRef.current.midi) {
        ignore.current = heard.midi;
        flagged.current = null;
        setCount((c) => c + 1);
        celebrate();
        setGot(cardName(cardRef.current));
        window.clearTimeout(gotTimer.current);
        gotTimer.current = window.setTimeout(() => setGot(null), 1500);
        flashFor("ok");
        busy.current = true;
        advTimer.current = window.setTimeout(advance, ADVANCE_DELAY_MS);
      } else if (heard.midi !== flagged.current) {
        flagged.current = heard.midi;
        setGot(null);
        flashFor("bad");
        if (settings.current.inline) {
          setGhost(makeCard(heard.midi, settings.current.mode));
          setPrimer(true);
          window.clearTimeout(primerTimer.current);
          primerTimer.current = window.setTimeout(() => setPrimer(false), 3500);
        }
      }
    },
    [advance],
  );

  const { listening, error, heardMidi, debug, start, stop } = useMicPitch(onFrame);

  const reset = (m: ClefMode, a: boolean) => {
    window.clearTimeout(advTimer.current);
    busy.current = false;
    setPopped(false);
    setMode(m);
    setAccidentals(a);
    setCard(nextCard(m, a));
  };

  const clefs: { c: "treble" | "bass"; label: string }[] = [
    { c: "treble", label: "Treble clef" },
    { c: "bass", label: "Bass clef" },
  ];
  const on = { treble: mode !== "bass", bass: mode !== "treble" };
  const toggleClef = (c: "treble" | "bass") => {
    const next = { ...on, [c]: !on[c] };
    if (!next.treble && !next.bass) return;
    reset(next.treble && next.bass ? "both" : next.treble ? "treble" : "bass", accidentals);
  };
  const marks: KeyMark[] = primer ? [{ midi: card.midi, color: "#2563eb" }] : [];
  if (primer && ghost) marks.push({ midi: ghost.midi, color: "#a855f7" });

  return (
    <div className="app">
      <nav className={`rail ${menu ? "open" : ""}`}>
        <button className="item" onClick={() => setMenu(!menu)} aria-label="Toggle menu">
          <span className="ico">{menu ? "‹" : "☰"}</span>
          <span className="lbl title">Piano Flashcards</span>
        </button>

        <button className={`item mic ${listening ? "live" : ""}`} onClick={listening ? stop : start}>
          <span className="ico">🎤</span>
          <span className="lbl">{listening ? "Mic on · tap to stop" : "Enable microphone"}</span>
          {listening && <span className="dot" />}
        </button>

        <div className="divider" />

        {clefs.map(({ c, label }) => (
          <button key={c} className={`item clefitem ${on[c] ? "active" : ""}`} onClick={() => toggleClef(c)} aria-pressed={on[c]}>
            <span className="ico clef">
              <ClefIcon kind={c} size={40} color={on[c] ? "#fff" : "#111"} />
            </span>
            <span className="lbl">{label}</span>
          </button>
        ))}

        <div className="divider" />

        <button className={`item ${accidentals ? "active" : ""}`} onClick={() => reset(mode, !accidentals)}>
          <span className="ico">♯♭</span>
          <span className="lbl">Sharps &amp; flats</span>
        </button>
        <button className={`item ${inline ? "active" : ""}`} onClick={() => setInline(!inline)}>
          <span className="ico">💡</span>
          <span className="lbl">Hints</span>
        </button>

        <div className="spacer" />

        <button className="item" onClick={advance}>
          <span className="ico">⏭︎</span>
          <span className="lbl">Skip note</span>
        </button>
      </nav>

      <main>
        <div className={`stage ${flash ?? ""}`} onClick={preview ? celebrate : undefined}>
          {!listening && (
            <button className="mic-pill" onClick={start}>
              🎤 Enable microphone
            </button>
          )}
          {listening && got && <div className="toast">{got}</div>}
          <Staff card={card} ghost={ghost} popped={popped} showName={primer} grand={mode === "both"} tint={flash === "ok" ? "#16a34a" : flash === "bad" ? "#dc2626" : "#111"} />
        </div>

        <div className="piano-wrap">
          <Piano marks={marks} />
        </div>

        {debug && <p className="dbg">{debug}</p>}
        {error && (
          <p className="err">
            {/denied|notallowed|permission/i.test(error)
              ? "Microphone is blocked. In Safari tap the aA button → Website Settings → Microphone → Allow, then reload."
              : error}
          </p>
        )}
      </main>

      <Particles ref={particles} />

      <aside className="score">
        <div className="score-num">{count}</div>
        <div className="score-lbl">correct</div>
        <div className="score-heard">heard {heardMidi === null ? "—" : midiLabel(heardMidi)}</div>
      </aside>
    </div>
  );
}
