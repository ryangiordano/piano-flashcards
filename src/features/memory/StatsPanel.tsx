import { useState } from "react";
import { noteStats, trickiest, type History } from "./history";
import "./stats.css";

interface Props {
  history: History;
  /** Playable MIDI range, inclusive. */
  range: { lo: number; hi: number };
  /** Name of a note on the keyboard, for the columns. */
  label: (midi: number) => string;
  /** Name for any history id, a note or a chord, for the trickiest list. */
  idLabel: (id: string) => string;
  isBlackKey: (midi: number) => boolean;
  onClear: () => void;
  onClose: () => void;
}

const describe = (misses: number, attempts: number) =>
  attempts === 0 ? "not seen yet" : `missed ${misses} of the last ${attempts}`;

export function StatsPanel({ history, range, label, idLabel, isBlackKey, onClear, onClose }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

  const notes: number[] = [];
  for (let m = range.lo; m <= range.hi; m++) if (!isBlackKey(m) || history[String(m)]) notes.push(m);
  const tricky = trickiest(history);
  const anyHistory = Object.keys(history).length > 0;
  const shown = active === null ? null : noteStats(history, String(active));

  return (
    <div className="stats-backdrop" onClick={onClose}>
      <section className="stats" role="dialog" aria-label="Note stats" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Your notes</h2>
          <button className="close" onClick={onClose} aria-label="Close stats">
            ✕
          </button>
        </header>

        {!anyHistory ? (
          <p className="empty">Play a few notes and your trickiest ones will show up here.</p>
        ) : (
          <>
            <p className="readout" aria-live="polite">
              {active === null || shown === null ? "Taller columns are notes you miss more often. Tap one for details." : `${label(active)}: ${describe(shown.misses, shown.attempts)}`}
            </p>
            <div className="columns">
              {notes.map((midi) => {
                const { missRate, misses, attempts } = noteStats(history, String(midi));
                return (
                  <button
                    key={midi}
                    className={`col ${active === midi ? "on" : ""} ${isBlackKey(midi) ? "black" : ""}`}
                    onClick={() => setActive(midi)}
                    onMouseEnter={() => setActive(midi)}
                    aria-label={`${label(midi)}, ${describe(misses, attempts)}`}
                  >
                    {missRate === null ? <span className="unseen" /> : <span className="bar" style={{ height: `${Math.max(missRate, 0.04) * 100}%` }} />}
                    {midi % 12 === 0 && <span className="tick">{label(midi)}</span>}
                  </button>
                );
              })}
            </div>

            <h3>Trickiest right now</h3>
            {tricky.length === 0 ? (
              <p className="empty">No recent misses. Nice.</p>
            ) : (
              <ol className="tricky">
                {tricky.map((n) => (
                  <li key={n.id}>
                    <strong>{idLabel(n.id)}</strong> {describe(n.misses, n.attempts)}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}

        <footer>
          {confirming ? (
            <>
              <span>Forget all of it?</span>
              <button
                className="danger"
                onClick={() => {
                  onClear();
                  setConfirming(false);
                  setActive(null);
                }}
              >
                Yes, clear
              </button>
              <button onClick={() => setConfirming(false)}>Keep</button>
            </>
          ) : (
            <button disabled={!anyHistory} onClick={() => setConfirming(true)}>
              Clear memory
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
