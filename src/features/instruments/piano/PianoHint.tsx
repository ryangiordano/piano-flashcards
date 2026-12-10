import type { HintProps } from "../types";
import { Keyboard } from "./Keyboard";
import { marksFor } from "./marks";

export function PianoHint({ marks }: HintProps) {
  return (
    <div className="piano-wrap">
      <Keyboard marks={marksFor(marks)} />
    </div>
  );
}
