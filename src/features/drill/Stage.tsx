import { MissCallout } from "./callout";
import { Staff } from "./staff";
import type { Drill } from "./session/useDrill";
import "./stage.css";

const TINTS = { ok: "#16a34a", bad: "#dc2626", idle: "#111" } as const;

interface Props {
  drill: Pick<Drill, "mode" | "card" | "ghost" | "hintShown" | "flash" | "got" | "popped">;
  /** The "got it" toast only shows while the mic is on. */
  listening: boolean;
  onClick?: () => void;
}

export function Stage({ drill, listening, onClick }: Props) {
  const { mode, card, ghost, hintShown, flash, got, popped } = drill;
  return (
    <div className={`stage ${flash ?? ""}`} onClick={onClick}>
      {listening && got && <div className="toast">{got}</div>}
      <MissCallout target={card} played={ghost} visible={hintShown} />
      <Staff card={card} ghost={ghost} popped={popped} hintShown={hintShown} grand={mode === "both"} tint={TINTS[flash ?? "idle"]} />
    </div>
  );
}
