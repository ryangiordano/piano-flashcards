import type { PointerEvent, RefObject } from "react";
import { BLACK_H, BLACK_W, KEY_H, KEY_W, layoutKeys } from "./layout";
import "./keyboard.css";

export interface KeyMark {
  midi: number;
  color: string;
}

const LAYOUT = layoutKeys();

interface Props {
  marks: KeyMark[];
  onKey?: (midi: number) => void;
  /**
   * When given, each key gets a fill bar that grows down from its top; the map is filled with those bars by
   * MIDI number so a caller can size them every frame without re-rendering.
   */
  fills?: RefObject<Map<number, SVGRectElement>>;
}

export function Keyboard({ marks, onKey, fills }: Props) {
  const colorOf = (midi: number) => marks.find((m) => m.midi === midi)?.color;
  const press = (midi: number) => (e: PointerEvent<SVGRectElement>) => {
    e.preventDefault();
    onKey?.(midi);
  };
  return (
    <svg className={`piano ${marks.length ? "marked" : ""}`} viewBox={`0 0 ${LAYOUT.width} ${KEY_H}`}>
      {LAYOUT.whites.map((k) => (
        <rect key={k.midi} className="key" onPointerDown={press(k.midi)} x={k.x} y={0} width={KEY_W} height={KEY_H} fill={colorOf(k.midi) ?? "#fff"} stroke="#444" strokeWidth={0.8} />
      ))}
      {fills && LAYOUT.whites.map((k) => <rect key={`f${k.midi}`} className="key-fill" ref={fillRef(fills, k.midi)} x={k.x + 1} y={0} width={KEY_W - 2} height={0} />)}
      {LAYOUT.blacks.map((k) => (
        <rect key={k.midi} className="key" onPointerDown={press(k.midi)} x={k.x} y={0} width={BLACK_W} height={BLACK_H} rx={1.5} fill={colorOf(k.midi) ?? "#111"} stroke="#000" strokeWidth={0.5} />
      ))}
      {fills && LAYOUT.blacks.map((k) => <rect key={`f${k.midi}`} className="key-fill" ref={fillRef(fills, k.midi)} x={k.x + 1} y={0} width={BLACK_W - 2} height={0} rx={1} />)}
    </svg>
  );
}

function fillRef(fills: RefObject<Map<number, SVGRectElement>>, midi: number) {
  return (el: SVGRectElement | null) => {
    if (!fills.current) return;
    if (el) fills.current.set(midi, el);
    else fills.current.delete(midi);
  };
}
