const FIRST = 21;
const LAST = 108;
const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const KW = 20;
const KH = 100;
const BW = 12;
const BH = 62;

export interface KeyMark {
  midi: number;
  color: string;
}

interface Props {
  marks: KeyMark[];
}

export function Piano({ marks }: Props) {
  const colorOf = (midi: number) => marks.find((m) => m.midi === midi)?.color;
  const whites: { midi: number; x: number }[] = [];
  const blacks: { midi: number; x: number }[] = [];
  let w = 0;
  for (let m = FIRST; m <= LAST; m++) {
    if (WHITE_PCS.has(m % 12)) {
      whites.push({ midi: m, x: w * KW });
      w++;
    } else {
      blacks.push({ midi: m, x: w * KW - BW / 2 });
    }
  }
  return (
    <svg className={`piano ${marks.length ? "marked" : ""}`} viewBox={`0 0 ${w * KW} ${KH}`}>
      {whites.map((k) => (
        <rect key={k.midi} x={k.x} y={0} width={KW} height={KH} fill={colorOf(k.midi) ?? "#fff"} stroke="#444" strokeWidth={0.8} />
      ))}
      {blacks.map((k) => (
        <rect key={k.midi} x={k.x} y={0} width={BW} height={BH} rx={1.5} fill={colorOf(k.midi) ?? "#111"} stroke="#000" strokeWidth={0.5} />
      ))}
    </svg>
  );
}
