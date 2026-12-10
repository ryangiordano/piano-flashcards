import { BLACK_H, BLACK_W, KEY_H, KEY_W, layoutKeys } from "./layout";
import "./keyboard.css";

export interface KeyMark {
  midi: number;
  color: string;
}

const LAYOUT = layoutKeys();

export function Keyboard({ marks }: { marks: KeyMark[] }) {
  const colorOf = (midi: number) => marks.find((m) => m.midi === midi)?.color;
  return (
    <svg className={`piano ${marks.length ? "marked" : ""}`} viewBox={`0 0 ${LAYOUT.width} ${KEY_H}`}>
      {LAYOUT.whites.map((k) => (
        <rect key={k.midi} x={k.x} y={0} width={KEY_W} height={KEY_H} fill={colorOf(k.midi) ?? "#fff"} stroke="#444" strokeWidth={0.8} />
      ))}
      {LAYOUT.blacks.map((k) => (
        <rect key={k.midi} x={k.x} y={0} width={BLACK_W} height={BLACK_H} rx={1.5} fill={colorOf(k.midi) ?? "#111"} stroke="#000" strokeWidth={0.5} />
      ))}
    </svg>
  );
}
