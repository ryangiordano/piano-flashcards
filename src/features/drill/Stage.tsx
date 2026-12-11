import { Staff } from "./staff";
import type { Drill } from "./session/useDrill";
import "./stage.css";

const TINTS = { ok: "#16a34a", bad: "#dc2626", idle: "#111" } as const;

interface Props {
  drill: Pick<Drill, "mode" | "deal" | "step" | "missStep" | "ghost" | "hintShown" | "flash" | "got" | "popped">;
  onClick?: () => void;
}

export function Stage({ drill, onClick }: Props) {
  const { mode, deal, step, missStep, ghost, hintShown, flash, got, popped } = drill;
  return (
    <div className={`stage ${flash ?? ""}`} onClick={onClick}>
      {got && <div className="toast">{got}</div>}
      <Staff cards={deal.cards} step={step} ghostStep={missStep} ghost={ghost} popped={popped} hintShown={hintShown} grand={mode === "both"} tint={TINTS[flash ?? "idle"]} />
    </div>
  );
}
