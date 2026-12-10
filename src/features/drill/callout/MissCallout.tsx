import { cardName, type Card } from "../deck";
import "./callout.css";

interface Props {
  target: Card;
  played: Card | null;
  visible: boolean;
}

/** Floats beside the staff after a miss: what you played, and what it should have been. */
export function MissCallout({ target, played, visible }: Props) {
  if (!played) return null;
  return (
    <div key={played.midi} className={`callout ${visible ? "in" : "out"}`} aria-live="polite">
      <div className="callout-label">you played</div>
      <div className="chip played">{cardName(played)}</div>
      <div className="callout-arrow" aria-hidden>↓</div>
      <div className="callout-label">should be</div>
      <div className="chip target">{cardName(target)}</div>
    </div>
  );
}
