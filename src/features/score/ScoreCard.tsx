import "./score.css";

export function ScoreCard({ correct, heard }: { correct: number; heard: string | null }) {
  return (
    <aside className="score">
      <div className="score-num">{correct}</div>
      <div className="score-lbl">correct</div>
      <div className="score-heard">heard {heard ?? "—"}</div>
    </aside>
  );
}
