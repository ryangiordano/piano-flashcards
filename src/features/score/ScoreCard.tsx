import { comboTier } from "./tier";
import "./score.css";

export function ScoreCard({ combo, heard }: { combo: number; heard: string | null }) {
  const tier = comboTier(combo);
  return (
    <aside className={`score ${tier}`}>
      <div key={combo} className={`score-num ${combo > 0 ? "bump" : ""}`}>
        {combo}
      </div>
      <div className="score-lbl">{tier === "max" ? "max combo" : "combo"}</div>
      <div className="score-heard">heard {heard ?? "—"}</div>
    </aside>
  );
}
