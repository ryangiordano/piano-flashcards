import { useRef, useState } from "react";
import { burstAtNote, cardName, chordTitle, isBlackKey, midiLabel, Particles, Stage, useDrill, type ParticleHandle } from "../features/drill";
import { defaultInstrument } from "../features/instruments";
import { MicStatus, useMicPitch } from "../features/listening";
import { StatsPanel, useNoteMemory } from "../features/memory";
import { ScoreCard } from "../features/score";
import { Sidebar } from "../features/sidebar";

const preview = new URLSearchParams(location.search).has("preview");

export function Flashcards() {
  const instrument = defaultInstrument;
  const particles = useRef<ParticleHandle>(null);
  const memory = useNoteMemory();
  const [statsOpen, setStatsOpen] = useState(false);
  const drill = useDrill({
    instrument,
    preview,
    onCorrect: (combo) => burstAtNote(particles.current, combo),
    onEvent: (e) => memory.onEvent(e.type === "skip" ? e : { type: e.type, id: e.id }),
    weightOf: memory.weightOf,
  });
  const mic = useMicPitch(drill.onHeard, instrument.detector);

  const missed = drill.deal.cards[drill.missStep];
  const marks = drill.ghost
    ? { target: missed.midi, targetLabel: cardName(missed), played: drill.ghost.midi, playedLabel: cardName(drill.ghost) }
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
        arpeggios={drill.practice === "arpeggios"}
        onToggleArpeggios={drill.togglePractice}
        hints={drill.hints}
        onToggleHints={drill.toggleHints}
        onSkip={drill.skip}
        onOpenStats={() => setStatsOpen(true)}
      />

      <main>
        <div className="stage-area">
          <Stage drill={drill} onClick={preview ? drill.celebrate : undefined} />
          <ScoreCard combo={drill.combo} heard={mic.heardMidi === null ? null : midiLabel(mic.heardMidi)} />
            </div>
        <instrument.Hint marks={marks} visible={drill.hintShown} onPlay={drill.onKey} />
        <MicStatus error={mic.error} debug={mic.debug} />
      </main>

      {statsOpen && (
        <StatsPanel history={memory.history} range={instrument.range} label={midiLabel} idLabel={(id) => chordTitle(id) ?? midiLabel(Number(id))} isBlackKey={isBlackKey} onClear={memory.clear} onClose={() => setStatsOpen(false)} />
      )}

      <Particles ref={particles} />
    </div>
  );
}
