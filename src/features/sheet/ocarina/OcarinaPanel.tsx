import { useMemo } from "react";
import { changedHoles, fingering, OcarinaDiagram } from "../../instruments/ocarina";
import type { Span } from "../playback";
import type { Timeline } from "../timeline";
import { melodyAt, nextMelody, octaveShift } from "./melody";
import "./panel.css";

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const noteName = (midi: number) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

interface Props {
  timeline: Timeline | null;
  span: Span | null;
  step: number | null;
}

/** The fingering to hold now and the one coming, in place of the keyboard. */
export function OcarinaPanel({ timeline, span, step }: Props) {
  const shift = useMemo(() => (timeline ? octaveShift(timeline) : 0), [timeline]);
  const ready = timeline && span && step !== null;
  const now = ready ? melodyAt(timeline, step) : null;
  const next = ready ? nextMelody(timeline, span, step) : null;
  const nowFingering = now === null ? null : fingering(now + shift);
  const nextFingering = next === null ? null : fingering(next + shift);
  const octaves = Math.abs(shift / 12);

  return (
    <div className="ocarina-panel">
      <figure className="ocarina-now">
        <figcaption>
          <b>{title(now, shift, "Rest")}</b>
          {shift !== 0 && <small>{`Shifted ${shift > 0 ? "up" : "down"} ${octaves} octave${octaves > 1 ? "s" : ""}`}</small>}
        </figcaption>
        <OcarinaDiagram fingering={nowFingering} label={`Now: ${title(now, shift, "rest")}`} />
      </figure>
      <figure className="ocarina-next">
        <figcaption>Next: {title(next, shift, "—")}</figcaption>
        <OcarinaDiagram fingering={nextFingering} moving={nowFingering && nextFingering ? changedHoles(nowFingering, nextFingering) : []} label={`Next: ${title(next, shift, "nothing")}`} />
      </figure>
    </div>
  );
}

function title(midi: number | null, shift: number, none: string): string {
  if (midi === null) return none;
  const shown = midi + shift;
  return fingering(shown) ? noteName(shown) : `${noteName(shown)} is out of range`;
}
