import { useEffect } from "react";
import type { HintProps } from "../types";
import { Keyboard } from "./Keyboard";
import { keyLabels } from "./keyLabels";
import { marksFor } from "./marks";
import { playNote, preloadPiano } from "./synth";

export function PianoHint({ marks, visible, onPlay }: HintProps) {
  useEffect(preloadPiano, []);
  const press = (midi: number) => {
    playNote(midi);
    onPlay?.(midi);
  };
  return (
    <div className="piano-wrap">
      <Keyboard marks={visible ? marksFor(marks) : []} onKey={press} />
      {marks &&
        keyLabels(marks).map((l) => (
          <div key={`${l.kind}-${l.text}`} className="key-label" style={{ left: `${l.leftPct}%`, bottom: `calc(100% + ${6 + l.tier * 58}px)` }}>
            <div className={`chip ${l.kind} ${visible ? "in" : "out"}`}>{l.text}</div>
          </div>
        ))}
    </div>
  );
}
