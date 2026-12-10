import { useRef } from "react";
import { burstAtNote, midiLabel, Particles, Stage, useDrill, type ParticleHandle } from "./features/drill";
import { defaultInstrument } from "./features/instruments";
import { MicStatus, useMicPitch } from "./features/listening";
import { ScoreCard } from "./features/score";
import { Sidebar } from "./features/sidebar";
import "./styles/base.css";

const preview = new URLSearchParams(location.search).has("preview");

export default function App() {
  const instrument = defaultInstrument;
  const particles = useRef<ParticleHandle>(null);
  const drill = useDrill({ instrument, preview, onCorrect: () => burstAtNote(particles.current) });
  const mic = useMicPitch(drill.onHeard, instrument.detector);

  const marks = drill.hintShown ? { target: drill.card.midi, played: drill.ghost?.midi ?? null } : null;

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
      />

      <main>
        <Stage drill={drill} listening={mic.listening} onClick={preview ? drill.celebrate : undefined} />
        <instrument.Hint marks={marks} />
        <MicStatus error={mic.error} debug={mic.debug} />
      </main>

      <Particles ref={particles} />
      <ScoreCard correct={drill.count} heard={mic.heardMidi === null ? null : midiLabel(mic.heardMidi)} />
    </div>
  );
}
