import { useState } from "react";
import { Link } from "react-router";
import { ClefIcon } from "./ClefIcon";
import "./sidebar.css";

interface Props {
  title: string;
  listening: boolean;
  onToggleMic: () => void;
  clefsOn: { treble: boolean; bass: boolean };
  onToggleClef: (clef: "treble" | "bass") => void;
  accidentals: boolean;
  onToggleAccidentals: () => void;
  arpeggios: boolean;
  onToggleArpeggios: () => void;
  hints: boolean;
  onToggleHints: () => void;
  onSkip: () => void;
  onOpenStats: () => void;
}

const CLEFS = [
  { clef: "treble", label: "Treble clef" },
  { clef: "bass", label: "Bass clef" },
] as const;

export function Sidebar(p: Props) {
  const [open, setOpen] = useState(false);
  return (
    <nav className={`rail ${open ? "open" : ""}`}>
      <button className="item" onClick={() => setOpen(!open)} aria-label="Toggle menu">
        <span className="ico">{open ? "‹" : "☰"}</span>
        <span className="lbl title">{p.title}</span>
      </button>

      <button className={`item mic ${p.listening ? "live" : ""}`} onClick={p.onToggleMic}>
        <span className="ico">🎤</span>
        <span className="lbl">{p.listening ? "Mic on · tap to stop" : "Enable microphone"}</span>
        {p.listening && <span className="dot" />}
      </button>

      <div className="divider" />

      {CLEFS.map(({ clef, label }) => (
        <button key={clef} className={`item clefitem ${p.clefsOn[clef] ? "active" : ""}`} onClick={() => p.onToggleClef(clef)} aria-pressed={p.clefsOn[clef]}>
          <span className="ico clef">
            <ClefIcon kind={clef} size={40} color={p.clefsOn[clef] ? "#fff" : "#111"} />
          </span>
          <span className="lbl">{label}</span>
        </button>
      ))}

      <div className="divider" />

      <button className={`item ${p.accidentals ? "active" : ""}`} onClick={p.onToggleAccidentals} aria-pressed={p.accidentals}>
        <span className="ico">♯♭</span>
        <span className="lbl">Sharps &amp; flats</span>
      </button>
      <button className={`item ${p.arpeggios ? "active" : ""}`} onClick={p.onToggleArpeggios} aria-pressed={p.arpeggios}>
        <span className="ico">🎼</span>
        <span className="lbl">Arpeggios</span>
      </button>
      <button className={`item ${p.hints ? "active" : ""}`} onClick={p.onToggleHints} aria-pressed={p.hints}>
        <span className="ico">💡</span>
        <span className="lbl">Hints</span>
      </button>

      <button className="item" onClick={p.onOpenStats}>
        <span className="ico">📊</span>
        <span className="lbl">Stats</span>
      </button>

      <div className="divider" />

      <Link className="item" to="/sheets">
        <span className="ico">🎹</span>
        <span className="lbl">Sheet music</span>
      </Link>

      <div className="spacer" />

      <button className="item" onClick={p.onSkip}>
        <span className="ico">⏭︎</span>
        <span className="lbl">Skip note</span>
      </button>
    </nav>
  );
}
