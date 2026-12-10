import { useRef, useState } from "react";
import { burstAtNote, cardName, isBlackKey, midiLabel, Particles, Stage, useDrill, type ParticleHandle } from "./features/drill";
import { defaultInstrument } from "./features/instruments";
import { MicStatus, useMicPitch } from "./features/listening";
import { StatsPanel, useNoteMemory } from "./features/memory";
import { ScoreCard } from "./features/score";
import { Sidebar } from "./features/sidebar";
import "./styles/base.css";

const preview = new URLSearchParams(location.search).has("preview");

export default function App() {
  const instrument = defaultInstrument;
  const particles = useRef<ParticleHandle>(null);
  const memory = useNoteMemory();
  const [statsOpen, setStatsOpen] = useState(false);
  const drill = useDrill({
    instrument,
    preview,
    onCorrect: (combo) => burstAtNote(particles.current, combo),
    onEvent: (e) => memory.onEvent(e.type === "miss" ? { type: "miss", target: e.target } : e.type === "correct" ? { type: "correct", midi: e.midi } : e),
    weightOf: memory.weightOf,
  });
  const mic = useMicPitch(drill.onHeard, instrument.detector);

  const marks = drill.ghost
    ? { target: drill.card.midi, targetLabel: cardName(drill.card), played: drill.ghost.midi, playedLabel: cardName(drill.ghost) }
    : null;

  return (
    <div className="app">
      <Sidebar
        title={`${instrument.name} Flashcards`}
        listening={mic.listening}
        onToggleMic={mic.listening ? mic.stop : mic.start}
        clefsOn={drill.clefsOn}
        onToggleClef={drill.toggleClef}
        accidentals={drill.accidentals}
        onToggleAccidentals={drill.toggleAccidentals}
        hints={drill.hints}
        onToggleHints={drill.toggleHints}
        onSkip={drill.skip}
        onOpenStats={() => setStatsOpen(true)}
      />

      <main>
        <Stage drill={drill} onClick={preview ? drill.celebrate : undefined} />
        <instrument.Hint marks={marks} visible={drill.hintShown} onPlay={drill.onKey} />
        <MicStatus error={mic.error} debug={mic.debug} />
      </main>

      {statsOpen && (
        <StatsPanel history={memory.history} range={instrument.range} label={midiLabel} isBlackKey={isBlackKey} onClear={memory.clear} onClose={() => setStatsOpen(false)} />
      )}

      <Particles ref={particles} />
      <ScoreCard combo={drill.combo} heard={mic.heardMidi === null ? null : midiLabel(mic.heardMidi)} />
    </div>
  );
}
