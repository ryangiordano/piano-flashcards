import { BarChart3, Lightbulb, Library, Mic, Music2, SkipForward } from "lucide-react";
import { ClefIcon } from "./ClefIcon";
import { Rail, RailButton, RailDivider, RailLink, RailSpacer } from "./Rail";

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
  return (
    <Rail title={p.title}>
      <RailButton
        className={`mic ${p.listening ? "live" : ""}`}
        icon={<Mic size={22} />}
        label={p.listening ? "Mic on · tap to stop" : "Enable microphone"}
        onClick={p.onToggleMic}
        badge={p.listening && <span className="dot" />}
      />

      <RailDivider />

      {CLEFS.map(({ clef, label }) => (
        <RailButton
          key={clef}
          icon={<ClefIcon kind={clef} size={30} color={p.clefsOn[clef] ? "#fff" : "#111"} />}
          iconClassName="clef"
          label={label}
          active={p.clefsOn[clef]}
          aria-pressed={p.clefsOn[clef]}
          onClick={() => p.onToggleClef(clef)}
        />
      ))}

      <RailDivider />

      <RailButton icon={<span className="glyph">♯♭</span>} label="Sharps & flats" active={p.accidentals} aria-pressed={p.accidentals} onClick={p.onToggleAccidentals} />
      <RailButton icon={<Music2 size={22} />} label="Arpeggios" active={p.arpeggios} aria-pressed={p.arpeggios} onClick={p.onToggleArpeggios} />
      <RailButton icon={<Lightbulb size={22} />} label="Hints" active={p.hints} aria-pressed={p.hints} onClick={p.onToggleHints} />
      <RailButton icon={<BarChart3 size={22} />} label="Stats" onClick={p.onOpenStats} />

      <RailDivider />

      <RailLink to="/sheets" icon={<Library size={22} />} label="Sheet music" />

      <RailSpacer />

      <RailButton icon={<SkipForward size={22} />} label="Skip note" onClick={p.onSkip} />
    </Rail>
  );
}
